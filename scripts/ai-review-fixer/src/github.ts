export interface GitHubApi {
    token: string;
    apiUrl: string;
    graphqlUrl?: string;
    fetchFn?: typeof fetch;
}

export interface PrDetails {
    number: number;
    title: string;
    body: string;
    state: string;
    isDraft: boolean;
    author: string;
    authorIsBot: boolean;
    headRef: string;
    headSha: string;
    headRepoFullName: string | null;
    baseRef: string;
    baseSha: string;
    labels: string[];
}

export interface PrCommit {
    sha: string;
    message: string;
}

export interface CheckRunSummary {
    name: string;
    status: string;
    conclusion: string | null;
}

export interface RawReviewThread {
    id: string;
    isResolved: boolean;
    path?: string;
    line?: number | null;
    originalLine?: number | null;
    author: string | null;
    authorIsBot?: boolean;
    body: string;
}

export interface RawReview {
    author: string | null;
    authorIsBot?: boolean;
    body: string;
}

export interface RawIssueComment {
    author: string | null;
    authorIsBot?: boolean;
    body: string;
}

interface RawGitHubUser {
    login: string;
    type?: string;
}

interface RawGitHubLabel {
    name: string;
}

interface RawGitHubPr {
    number: number;
    title: string;
    body?: string | null;
    state?: string;
    draft?: boolean;
    user: RawGitHubUser | null;
    labels?: RawGitHubLabel[];
    head: {
        ref: string;
        sha: string;
        repo?: { full_name: string } | null;
    };
    base: {
        ref: string;
        sha: string;
    };
}

interface RawGitHubPrCommit {
    sha?: string;
    commit?: {
        message?: string;
    };
}

interface RawGitHubCheckRun {
    id: number;
    name: string;
    status: string;
    conclusion: string | null;
}

interface RawGitHubCheckRunsPage {
    check_runs?: RawGitHubCheckRun[];
}

interface GraphQlPage<T> {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    nodes: T[];
}

interface RawGraphQlAuthor {
    login: string;
    __typename?: string;
}

interface RawPrReviewStateGraphQlData {
    repository: {
        pullRequest: {
            reviewThreads?: GraphQlPage<{
                id: string;
                isResolved: boolean;
                path: string;
                line: number | null;
                originalLine: number | null;
                comments: { nodes: Array<{ author: RawGraphQlAuthor | null; body: string }> };
            }>;
            reviews?: GraphQlPage<{
                author: RawGraphQlAuthor | null;
                body: string;
            }>;
            comments?: GraphQlPage<{
                author: RawGraphQlAuthor | null;
                body: string;
            }>;
        } | null;
    } | null;
}

export function createGitHubApi(
    token: string,
    apiUrl = process.env.GITHUB_API_URL || 'https://api.github.com',
    fetchFn?: typeof fetch,
    graphqlUrl = process.env.GITHUB_GRAPHQL_URL,
): GitHubApi {
    return {
        token,
        apiUrl: apiUrl.replace(/\/+$/, ''),
        ...(graphqlUrl ? { graphqlUrl: graphqlUrl.replace(/\/+$/, '') } : {}),
        ...(fetchFn ? { fetchFn } : {}),
    };
}

function resolveGraphqlUrl(api: GitHubApi): string {
    if (api.graphqlUrl) return api.graphqlUrl;
    return `${api.apiUrl}/graphql`;
}

function getFetch(api: GitHubApi): typeof fetch {
    return api.fetchFn ?? fetch;
}

function buildHeaders(
    token: string,
    accept = 'application/vnd.github+json',
    hasBody = false,
): Record<string, string> {
    return {
        accept,
        authorization: `Bearer ${token}`,
        'x-github-api-version': '2022-11-28',
        ...(hasBody ? { 'content-type': 'application/json' } : {}),
    };
}

async function request(
    url: string,
    api: GitHubApi,
    init: { method?: string; accept?: string; body?: unknown } = {},
): Promise<Response> {
    const hasBody = init.body !== undefined;
    return getFetch(api)(url, {
        method: init.method ?? 'GET',
        headers: buildHeaders(api.token, init.accept, hasBody),
        ...(hasBody ? { body: JSON.stringify(init.body) } : {}),
    });
}

function parseNextLink(linkHeader: string | null): string | null {
    if (!linkHeader) return null;
    const match = /<([^>]+)>;\s*rel="next"/i.exec(linkHeader);
    return match ? match[1] : null;
}

async function fetchPaginated<T>(initialUrl: string, api: GitHubApi): Promise<T[]> {
    const items: T[] = [];
    let url: string | null = initialUrl;

    while (url !== null) {
        const response = await request(url, api);
        if (!response.ok) {
            throw new Error(
                `GitHub API GET ${url} failed (${response.status}): ${await response.text()}`,
            );
        }
        const page = (await response.json()) as unknown;
        if (!Array.isArray(page)) {
            throw new Error(`GitHub API GET ${url} returned non-array payload`);
        }
        items.push(...(page as T[]));
        url = parseNextLink(response.headers.get('link'));
    }

    return items;
}

async function graphqlRequest<TData>(
    operationName: string,
    query: string,
    variables: Record<string, unknown>,
    api: GitHubApi,
): Promise<TData> {
    const response = await request(resolveGraphqlUrl(api), api, {
        method: 'POST',
        body: { query, variables },
    });
    if (!response.ok) {
        throw new Error(
            `GitHub GraphQL ${operationName} failed (${response.status}): ${await response.text()}`,
        );
    }
    const payload = (await response.json()) as { data?: TData; errors?: unknown[] };
    if (payload.errors?.length || payload.data === undefined) {
        throw new Error(
            `GitHub GraphQL ${operationName} failed: ${JSON.stringify(payload.errors ?? payload.data)}`,
        );
    }
    return payload.data;
}

function mapPrDetails(raw: RawGitHubPr): PrDetails {
    return {
        number: raw.number,
        title: raw.title,
        body: raw.body ?? '',
        state: raw.state ?? 'open',
        isDraft: Boolean(raw.draft),
        author: raw.user?.login ?? '',
        authorIsBot: raw.user?.type === 'Bot',
        headRef: raw.head.ref,
        headSha: raw.head.sha,
        headRepoFullName: raw.head.repo?.full_name ?? null,
        baseRef: raw.base.ref,
        baseSha: raw.base.sha,
        labels: (raw.labels ?? []).map((label) => label.name),
    };
}

export async function fetchPrDetails(repo: string, pr: number, api: GitHubApi): Promise<PrDetails> {
    const url = `${api.apiUrl}/repos/${repo}/pulls/${pr}`;
    const response = await request(url, api);
    if (!response.ok) {
        throw new Error(
            `GitHub fetchPrDetails(${repo}#${pr}) failed (${response.status}): ${await response.text()}`,
        );
    }
    const raw = (await response.json()) as RawGitHubPr;
    return mapPrDetails(raw);
}

export async function findOpenPrByHead(
    repo: string,
    headBranch: string,
    headSha: string,
    api: GitHubApi,
): Promise<number | null> {
    const [owner] = repo.split('/');
    if (!owner || !headBranch.trim()) return null;

    const url = `${api.apiUrl}/repos/${repo}/pulls?state=open&head=${encodeURIComponent(owner)}:${encodeURIComponent(headBranch)}&per_page=100`;
    const prs = await fetchPaginated<RawGitHubPr>(url, api);
    if (prs.length === 0) return null;

    const normalizedSha = headSha.trim().toLowerCase();
    if (normalizedSha) {
        const matched = prs.find((pr) => pr.head.sha.toLowerCase() === normalizedSha);
        if (matched) return matched.number;
    }

    return prs.length === 1 ? prs[0].number : null;
}

export async function fetchPrCommits(
    repo: string,
    pr: number,
    api: GitHubApi,
): Promise<PrCommit[]> {
    const url = `${api.apiUrl}/repos/${repo}/pulls/${pr}/commits?per_page=100`;
    const rawCommits = await fetchPaginated<RawGitHubPrCommit>(url, api);
    const commits: PrCommit[] = [];

    for (const commit of rawCommits) {
        if (typeof commit.sha !== 'string' || !commit.sha) continue;
        commits.push({
            sha: commit.sha,
            message: commit.commit?.message ?? '',
        });
    }

    return commits;
}

export async function fetchPrDiff(repo: string, pr: number, api: GitHubApi): Promise<string> {
    const url = `${api.apiUrl}/repos/${repo}/pulls/${pr}`;
    const response = await request(url, api, { accept: 'application/vnd.github.v3.diff' });
    if (!response.ok) {
        throw new Error(
            `GitHub fetchPrDiff(${repo}#${pr}) failed (${response.status}): ${await response.text()}`,
        );
    }
    return response.text();
}

export async function fetchCheckRuns(
    repo: string,
    ref: string,
    api: GitHubApi,
): Promise<CheckRunSummary[]> {
    const latestByName = new Map<string, RawGitHubCheckRun>();
    let url: string | null =
        `${api.apiUrl}/repos/${repo}/commits/${encodeURIComponent(ref)}/check-runs?per_page=100`;

    while (url !== null) {
        const response = await request(url, api);
        if (!response.ok) {
            throw new Error(
                `GitHub fetchCheckRuns(${repo}@${ref}) failed (${response.status}): ${await response.text()}`,
            );
        }
        const page = (await response.json()) as RawGitHubCheckRunsPage;
        if (!Array.isArray(page.check_runs)) {
            throw new Error(`GitHub fetchCheckRuns(${repo}@${ref}) returned non-array check_runs`);
        }
        for (const run of page.check_runs) {
            const existing = latestByName.get(run.name);
            if (!existing || run.id >= existing.id) {
                latestByName.set(run.name, run);
            }
        }
        url = parseNextLink(response.headers.get('link'));
    }

    return [...latestByName.values()].map(({ name, status, conclusion }) => ({
        name,
        status,
        conclusion,
    }));
}

const PR_REVIEW_STATE_QUERY = `
query ($owner: String!, $name: String!, $pr: Int!, $threads: String, $reviews: String, $comments: String, $withThreads: Boolean!, $withReviews: Boolean!, $withComments: Boolean!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $pr) {
      reviewThreads(first: 100, after: $threads) @include(if: $withThreads) {
        pageInfo { hasNextPage endCursor }
        nodes {
          id
          isResolved
          path
          line
          originalLine
          comments(first: 1) {
            nodes {
              author { login __typename }
              body
            }
          }
        }
      }
      reviews(first: 100, after: $reviews) @include(if: $withReviews) {
        pageInfo { hasNextPage endCursor }
        nodes {
          author { login __typename }
          body
        }
      }
      comments(first: 100, after: $comments) @include(if: $withComments) {
        pageInfo { hasNextPage endCursor }
        nodes {
          author { login __typename }
          body
        }
      }
    }
  }
}`;

export async function fetchPrReviewState(
    repo: string,
    pr: number,
    api: GitHubApi,
): Promise<{
    threads: RawReviewThread[];
    reviews: RawReview[];
    comments: RawIssueComment[];
}> {
    const [owner, name] = repo.split('/');
    const threads: RawReviewThread[] = [];
    const reviews: RawReview[] = [];
    const comments: RawIssueComment[] = [];
    const cursor = {
        threads: null as string | null,
        reviews: null as string | null,
        comments: null as string | null,
    };
    let withThreads = true;
    let withReviews = true;
    let withComments = true;

    while (withThreads || withReviews || withComments) {
        const data: RawPrReviewStateGraphQlData = await graphqlRequest<RawPrReviewStateGraphQlData>(
            `fetchPrReviewState(${repo}#${pr})`,
            PR_REVIEW_STATE_QUERY,
            {
                owner,
                name,
                pr,
                ...cursor,
                withThreads,
                withReviews,
                withComments,
            },
            api,
        );
        const pullRequest = data.repository?.pullRequest;
        if (!pullRequest) {
            throw new Error(
                `GitHub GraphQL fetchPrReviewState(${repo}#${pr}) failed: pullRequest not found`,
            );
        }

        if (withThreads && pullRequest.reviewThreads) {
            for (const thread of pullRequest.reviewThreads.nodes) {
                const [first] = thread.comments.nodes;
                if (!first) continue;
                threads.push({
                    id: thread.id,
                    isResolved: thread.isResolved,
                    path: thread.path,
                    line: thread.line,
                    originalLine: thread.originalLine,
                    author: first.author?.login ?? null,
                    authorIsBot: first.author?.__typename === 'Bot',
                    body: first.body,
                });
            }
            withThreads = pullRequest.reviewThreads.pageInfo.hasNextPage;
            cursor.threads = pullRequest.reviewThreads.pageInfo.endCursor;
        } else {
            withThreads = false;
        }

        if (withReviews && pullRequest.reviews) {
            for (const review of pullRequest.reviews.nodes) {
                reviews.push({
                    author: review.author?.login ?? null,
                    authorIsBot: review.author?.__typename === 'Bot',
                    body: review.body,
                });
            }
            withReviews = pullRequest.reviews.pageInfo.hasNextPage;
            cursor.reviews = pullRequest.reviews.pageInfo.endCursor;
        } else {
            withReviews = false;
        }

        if (withComments && pullRequest.comments) {
            for (const comment of pullRequest.comments.nodes) {
                comments.push({
                    author: comment.author?.login ?? null,
                    authorIsBot: comment.author?.__typename === 'Bot',
                    body: comment.body,
                });
            }
            withComments = pullRequest.comments.pageInfo.hasNextPage;
            cursor.comments = pullRequest.comments.pageInfo.endCursor;
        } else {
            withComments = false;
        }
    }

    return { threads, reviews, comments };
}

const REPLY_THREAD_MUTATION = `
mutation ($threadId: ID!, $body: String!) {
  addPullRequestReviewThreadReply(input: { pullRequestReviewThreadId: $threadId, body: $body }) {
    comment { id }
  }
}`;

export async function replyToReviewThread(
    threadId: string,
    body: string,
    api: GitHubApi,
): Promise<void> {
    await graphqlRequest(
        `replyToReviewThread(${threadId})`,
        REPLY_THREAD_MUTATION,
        { threadId, body },
        api,
    );
}

const RESOLVE_THREAD_MUTATION = `
mutation ($threadId: ID!) {
  resolveReviewThread(input: { threadId: $threadId }) {
    thread { id isResolved }
  }
}`;

export async function resolveReviewThread(threadId: string, api: GitHubApi): Promise<void> {
    await graphqlRequest(
        `resolveReviewThread(${threadId})`,
        RESOLVE_THREAD_MUTATION,
        { threadId },
        api,
    );
}

export async function postIssueComment(
    repo: string,
    pr: number,
    body: string,
    api: GitHubApi,
): Promise<void> {
    const url = `${api.apiUrl}/repos/${repo}/issues/${pr}/comments`;
    const response = await request(url, api, {
        method: 'POST',
        body: { body },
    });
    if (!response.ok) {
        throw new Error(
            `GitHub postIssueComment(${repo}#${pr}) failed (${response.status}): ${await response.text()}`,
        );
    }
}

function buildBodyOnlyFallback(body: string, comments: ReadonlyArray<{ body: string }>): string {
    const parts: string[] = [];
    const trimmedBody = body.trim();
    if (trimmedBody) {
        parts.push(body);
    }
    for (const comment of comments) {
        if (!trimmedBody || !body.includes(comment.body)) {
            parts.push(comment.body);
        }
    }
    return parts.join('\n\n');
}

export async function postReview(
    repo: string,
    pr: number,
    sha: string,
    payload: {
        body: string;
        comments?: Array<{ path: string; line: number; side: 'RIGHT'; body: string }>;
    },
    api: GitHubApi,
): Promise<void> {
    const url = `${api.apiUrl}/repos/${repo}/pulls/${pr}/reviews`;
    const hasInlineComments = Boolean(payload.comments && payload.comments.length > 0);
    let response = await request(url, api, {
        method: 'POST',
        body: {
            commit_id: sha,
            event: 'COMMENT',
            body: payload.body,
            ...(hasInlineComments ? { comments: payload.comments } : {}),
        },
    });

    if (response.status === 422 && hasInlineComments && payload.comments) {
        const fallbackBody = buildBodyOnlyFallback(payload.body, payload.comments);
        response = await request(url, api, {
            method: 'POST',
            body: {
                commit_id: sha,
                event: 'COMMENT',
                body: fallbackBody,
            },
        });
    }

    if (!response.ok) {
        throw new Error(
            `GitHub postReview(${repo}#${pr}) failed (${response.status}): ${await response.text()}`,
        );
    }
}

export async function dispatchRiskPolicyRecheck(
    repo: string,
    baseRef: string,
    pr: number,
    api: GitHubApi,
): Promise<void> {
    const url = `${api.apiUrl}/repos/${repo}/actions/workflows/risk-policy.yml/dispatches`;
    const response = await request(url, api, {
        method: 'POST',
        body: {
            ref: baseRef,
            inputs: { pr: String(pr) },
        },
    });
    if (!response.ok) {
        throw new Error(
            `GitHub dispatchRiskPolicyRecheck(${repo}#${pr}@${baseRef}) failed (${response.status}): ${await response.text()}`,
        );
    }
}
