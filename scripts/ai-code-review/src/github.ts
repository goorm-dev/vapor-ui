import {
    DEFAULT_FORMAT,
    type Existing,
    PARTIAL_NOTE,
    type ReviewFormat,
    type ReviewPayload,
    type ReviewResult,
    emptyExisting,
    normalizeActorLogin,
    parseHead,
    parseMarkers,
    parseNotesHash,
    planReview,
} from './review';

export interface Target {
    repo: string;
    pr: number;
    sha: string;
}

export interface Api {
    token: string;
    apiUrl: string;
    graphqlUrl: string;
}

interface Page<T> {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: T[];
}

type Author = { login: string } | null;

interface ExistingData {
    viewer: { login: string };
    repository: {
        pullRequest: {
            reviewThreads?: Page<{
                path: string;
                line: number | null;
                originalLine: number | null;
                isResolved: boolean;
                isOutdated: boolean;
                comments: { nodes: { author: Author; body: string }[] };
            }>;
            reviews?: Page<{ author: Author; body: string }>;
        } | null;
    };
}

// Both connections page in one query; a connection drops out (@include) once it has no next page.
const EXISTING_QUERY = `
query ($owner: String!, $name: String!, $pr: Int!, $threads: String, $reviews: String, $withThreads: Boolean!, $withReviews: Boolean!) {
  viewer { login }
  repository(owner: $owner, name: $name) {
    pullRequest(number: $pr) {
      reviewThreads(first: 100, after: $threads) @include(if: $withThreads) {
        pageInfo { hasNextPage endCursor }
        nodes { path line originalLine isResolved isOutdated comments(first: 1) { nodes { author { login } body } } }
      }
      reviews(first: 100, after: $reviews) @include(if: $withReviews) {
        pageInfo { hasNextPage endCursor }
        nodes { author { login } body }
      }
    }
  }
}`;

const send = (url: string, token: string, body: unknown) =>
    fetch(url, {
        method: 'POST',
        headers: {
            accept: 'application/vnd.github+json',
            authorization: `Bearer ${token}`,
            'content-type': 'application/json',
            'x-github-api-version': '2022-11-28',
        },
        body: JSON.stringify(body),
    });

const belongsToProfile = (body: string, format: ReviewFormat) => body.startsWith(format.header);

/** Review threads (minus resolved ones whose code changed) and bot review bodies, read back through their markers. */
export async function fetchExisting(
    { repo, pr }: Target,
    api: Api,
    format: ReviewFormat = DEFAULT_FORMAT,
): Promise<Existing> {
    const [owner, name] = repo.split('/');
    const existing = emptyExisting();
    const cursor = { threads: null as string | null, reviews: null as string | null };
    let withThreads = true;
    let withReviews = true;
    while (withThreads || withReviews) {
        const response = await send(api.graphqlUrl, api.token, {
            query: EXISTING_QUERY,
            variables: { owner, name, pr, ...cursor, withThreads, withReviews },
        });
        if (!response.ok) {
            throw new Error(`GitHub GraphQL failed (${response.status}): ${await response.text()}`);
        }
        const { data, errors } = (await response.json()) as {
            data?: ExistingData;
            errors?: unknown[];
        };
        const pullRequest = data?.repository.pullRequest;
        if (errors?.length || !data || !pullRequest) {
            throw new Error(`GitHub GraphQL failed: ${JSON.stringify(errors ?? data)}`);
        }
        existing.viewer = normalizeActorLogin(data.viewer.login);

        const { reviewThreads, reviews } = pullRequest;
        if (withThreads && reviewThreads) {
            for (const thread of reviewThreads.nodes) {
                const { path, line, originalLine, isResolved, isOutdated, comments } = thread;
                // Resolved and the code changed since: the same finding now is a recurrence, so it gets a new thread.
                // Resolved with the code unchanged is an accepted finding and stays quiet.
                if (isResolved && isOutdated) continue;
                const [first] = comments.nodes;
                const at = line ?? originalLine;
                if (!first?.author || at === null) continue;
                for (const { category, side } of parseMarkers(first.body, format.marker)) {
                    existing.threads.push({
                        path,
                        line: at,
                        category,
                        side,
                        author: normalizeActorLogin(first.author.login),
                    });
                }
            }
            withThreads = reviewThreads.pageInfo.hasNextPage;
            cursor.threads = reviewThreads.pageInfo.endCursor;
        } else withThreads = false;
        if (withReviews && reviews) {
            for (const { author, body } of reviews.nodes) {
                if (!author || normalizeActorLogin(author.login) !== existing.viewer) continue;
                for (const { path, line, category, side } of parseMarkers(body, format.marker)) {
                    existing.bodyItems.push({ path, line, category, side });
                }
                if (belongsToProfile(body, format)) {
                    existing.lastNotesHash = parseNotesHash(body, format.notesMarker);
                    existing.reviewedHead = parseHead(body);
                    existing.partial = body.includes(`> ${PARTIAL_NOTE}`);
                }
            }
            withReviews = reviews.pageInfo.hasNextPage;
            cursor.reviews = reviews.pageInfo.endCursor;
        } else withReviews = false;
    }
    return existing;
}

const createReview = ({ repo, pr, sha }: Target, api: Api, { body, comments }: ReviewPayload) =>
    send(`${api.apiUrl}/repos/${repo}/pulls/${pr}/reviews`, api.token, {
        commit_id: sha,
        event: 'COMMENT',
        body,
        comments,
    });

/**
 * Posts the findings not yet on the PR as one review, a thread per inline finding. When GitHub
 * rejects an inline position (422), posts once more with every finding in the review body.
 */
export async function post(
    result: ReviewResult,
    target: Target,
    api: Api,
    format: ReviewFormat = DEFAULT_FORMAT,
): Promise<void> {
    const existing = await fetchExisting(target, api, format);
    const payload = planReview(result, existing, target, format);
    if (!payload) {
        console.error(`Nothing new to post (${result.findings.length} findings not posted).`);
        return;
    }
    let response = await createReview(target, api, payload);
    let threads = payload.comments.length;
    if (response.status === 422) {
        const { errors } = (await response.json().catch(() => ({}))) as { errors?: unknown };
        console.error('GitHub rejected the review (422):', JSON.stringify(errors));
        const demoted = result.findings.map((finding) =>
            finding.tier === 'inline' ? { ...finding, tier: 'file' as const } : finding,
        );
        const retry = planReview({ ...result, findings: demoted }, existing, target, format);
        // Same fresh findings as `payload`, so never null here.
        response = await createReview(target, api, retry ?? payload);
        threads = 0;
    }
    if (!response.ok) {
        throw new Error(`GitHub review POST failed (${response.status}): ${await response.text()}`);
    }
    console.error(`Posted a review with ${threads} threads.`);
}
