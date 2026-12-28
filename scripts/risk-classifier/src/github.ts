import {
    type AiReviewFinding,
    type AiReviewResolution,
    type CheckRunSummary,
    type CommitStatusPayload,
    type ReviewEntry,
    type ReviewState,
} from './gate';
import {
    type ChangedFile,
    RISK_LABELS,
    RISK_LABEL_SPECS,
    type RiskLabel,
    type RiskTier,
    isBotActor,
} from './rules';

export type { AiReviewResolution };

export interface GitHubApi {
    token: string;
    apiUrl: string;
    graphqlUrl?: string;
    fetchFn?: typeof fetch;
}

export interface PrInfo {
    number: number;
    title: string;
    state?: string;
    author: string;
    authorIsBot: boolean;
    headSha: string;
    baseSha: string;
    baseRef: string;
    isDraft: boolean;
    labels: string[];
    headRepoFullName: string | null;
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
    state?: string;
    draft?: boolean;
    user: RawGitHubUser | null;
    labels?: RawGitHubLabel[];
    head: {
        sha: string;
        repo?: { full_name: string } | null;
    };
    base: {
        sha: string;
        ref: string;
    };
}

interface RawGitHubPrCommit {
    sha?: string;
}

interface RawGitHubPrFile {
    filename: string;
    previous_filename?: string;
}

interface RawGitHubReview {
    user: RawGitHubUser | null;
    author_association?: string | null;
    state: string;
    commit_id?: string | null;
    submitted_at?: string | null;
}

interface RawGitHubContents {
    type?: string;
    encoding?: string;
    content?: string;
}

interface RawGitHubPermission {
    permission?: string;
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

interface RawAiReviewGraphQlData {
    repository: {
        pullRequest: {
            reviewThreads?: GraphQlPage<{
                isResolved: boolean;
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

export interface RawAiThread {
    isResolved: boolean;
    author: string | null;
    authorIsBot?: boolean;
    body: string;
}

export interface RawAiReview {
    author: string | null;
    authorIsBot?: boolean;
    body: string;
}

export interface RawIssueComment {
    author: string | null;
    authorIsBot?: boolean;
    body: string;
}

const WRITE_PERMISSIONS = new Set(['admin', 'maintain', 'write']);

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

export function parseNextLink(linkHeader: string | null): string | null {
    if (!linkHeader) return null;
    const match = /<([^>]+)>;\s*rel="next"/i.exec(linkHeader);
    return match ? match[1] : null;
}

export async function fetchPaginated<T>(initialUrl: string, api: GitHubApi): Promise<T[]> {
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

function mapPr(raw: RawGitHubPr): PrInfo {
    return {
        number: raw.number,
        title: raw.title,
        ...(raw.state !== undefined ? { state: raw.state } : {}),
        author: raw.user?.login ?? '',
        authorIsBot: raw.user?.type === 'Bot',
        headSha: raw.head.sha,
        baseSha: raw.base.sha,
        baseRef: raw.base.ref,
        isDraft: Boolean(raw.draft),
        labels: (raw.labels ?? []).map((label) => label.name),
        headRepoFullName: raw.head.repo?.full_name ?? null,
    };
}

export async function fetchPr(repo: string, pr: number, api: GitHubApi): Promise<PrInfo> {
    const url = `${api.apiUrl}/repos/${repo}/pulls/${pr}`;
    const response = await request(url, api);
    if (!response.ok) {
        throw new Error(
            `GitHub fetchPr(${repo}#${pr}) failed (${response.status}): ${await response.text()}`,
        );
    }
    const raw = (await response.json()) as RawGitHubPr;
    return mapPr(raw);
}

export async function fetchPrFiles(
    repo: string,
    pr: number,
    api: GitHubApi,
): Promise<ChangedFile[]> {
    const url = `${api.apiUrl}/repos/${repo}/pulls/${pr}/files?per_page=100`;
    const rawFiles = await fetchPaginated<RawGitHubPrFile>(url, api);
    // The API stops at 3000 files without an error, which could hide a Tier 1 path.
    if (rawFiles.length >= 3000) {
        throw new Error(`GitHub fetchPrFiles(${repo}#${pr}) hit the 3000-file API limit`);
    }
    return rawFiles.map((file) =>
        file.previous_filename
            ? { filename: file.filename, previousFilename: file.previous_filename }
            : { filename: file.filename },
    );
}

export async function fetchPrCommitShas(
    repo: string,
    pr: number,
    api: GitHubApi,
): Promise<Set<string>> {
    const url = `${api.apiUrl}/repos/${repo}/pulls/${pr}/commits?per_page=100`;
    const rawCommits = await fetchPaginated<RawGitHubPrCommit>(url, api);
    const shas = new Set<string>();
    for (const commit of rawCommits) {
        if (typeof commit.sha === 'string' && COMMIT_SHA_RE.test(commit.sha)) {
            shas.add(commit.sha.toLowerCase());
        }
    }
    return shas;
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

export async function fetchPrReviews(
    repo: string,
    pr: number,
    api: GitHubApi,
): Promise<ReviewEntry[]> {
    const url = `${api.apiUrl}/repos/${repo}/pulls/${pr}/reviews?per_page=100`;
    const rawReviews = await fetchPaginated<RawGitHubReview>(url, api);
    const reviews: ReviewEntry[] = [];

    for (const review of rawReviews) {
        if (!review.user?.login) continue;
        reviews.push({
            author: review.user.login,
            isBot: review.user.type === 'Bot',
            ...(review.author_association ? { authorAssociation: review.author_association } : {}),
            state: review.state as ReviewState,
            commitId: review.commit_id ?? '',
            submittedAt: review.submitted_at ?? '',
        });
    }

    return reviews;
}

export async function fetchFileAtRef(
    repo: string,
    filePath: string,
    ref: string,
    api: GitHubApi,
): Promise<string | null> {
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/');
    const url = `${api.apiUrl}/repos/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`;
    const response = await request(url, api);
    if (response.status === 404) {
        return null;
    }
    if (!response.ok) {
        throw new Error(
            `GitHub fetchFileAtRef(${repo}:${filePath}@${ref}) failed (${response.status}): ${await response.text()}`,
        );
    }
    const data = (await response.json()) as RawGitHubContents;
    if (data.type !== 'file' || typeof data.content !== 'string') {
        throw new Error(`Unexpected contents response for ${repo}:${filePath}@${ref}`);
    }
    if (data.encoding === 'base64') {
        return Buffer.from(data.content.replace(/\s+/g, ''), 'base64').toString('utf8');
    }
    return data.content;
}

export async function fetchCodeownersAtRef(
    repo: string,
    ref: string,
    api: GitHubApi,
): Promise<string> {
    const content = await fetchFileAtRef(repo, '.github/CODEOWNERS', ref, api);
    if (content === null) {
        throw new Error(`GitHub fetchCodeownersAtRef(${repo}@${ref}) failed (404): not found`);
    }
    return content;
}

export async function hasWritePermission(
    repo: string,
    username: string,
    api: GitHubApi,
): Promise<boolean | null> {
    const url = `${api.apiUrl}/repos/${repo}/collaborators/${encodeURIComponent(username)}/permission`;
    const response = await request(url, api);
    if (response.status === 404) {
        return false;
    }
    if (response.status === 403) {
        return null;
    }
    if (!response.ok) {
        throw new Error(
            `GitHub hasWritePermission(${repo}, ${username}) failed (${response.status}): ${await response.text()}`,
        );
    }
    const data = (await response.json()) as RawGitHubPermission;
    return WRITE_PERMISSIONS.has(data.permission ?? '');
}

export async function ensureRiskLabels(repo: string, api: GitHubApi): Promise<void> {
    const url = `${api.apiUrl}/repos/${repo}/labels`;
    for (const spec of Object.values(RISK_LABEL_SPECS)) {
        const response = await request(url, api, {
            method: 'POST',
            body: {
                name: spec.name,
                color: spec.color,
                description: spec.description,
            },
        });
        if (response.ok) continue;
        if (response.status === 422) {
            const payload = (await response.json().catch(() => ({}))) as {
                errors?: Array<{ code?: string }>;
            };
            const alreadyExists = payload.errors?.some((err) => err.code === 'already_exists');
            if (alreadyExists) continue;
            throw new Error(
                `GitHub ensureRiskLabels(${spec.name}) failed (422): ${JSON.stringify(payload)}`,
            );
        }
        throw new Error(
            `GitHub ensureRiskLabels(${spec.name}) failed (${response.status}): ${await response.text()}`,
        );
    }
}

export interface SyncLabelResult {
    added: RiskLabel | null;
    removed: RiskLabel[];
}

export async function syncRiskLabel(
    repo: string,
    pr: number,
    tier: RiskTier,
    currentLabels: readonly string[],
    api: GitHubApi,
): Promise<SyncLabelResult> {
    const target = RISK_LABELS[tier];
    const opposite = RISK_LABELS[tier === 0 ? 1 : 0];
    const normalized = new Set(currentLabels.map((label) => label.trim().toLowerCase()));

    let added: RiskLabel | null = null;
    const removed: RiskLabel[] = [];

    if (!normalized.has(target)) {
        const addUrl = `${api.apiUrl}/repos/${repo}/issues/${pr}/labels`;
        const response = await request(addUrl, api, {
            method: 'POST',
            body: { labels: [target] },
        });
        if (!response.ok) {
            throw new Error(
                `GitHub syncRiskLabel add(${target}) failed (${response.status}): ${await response.text()}`,
            );
        }
        added = target;
    }

    if (normalized.has(opposite)) {
        const deleteUrl = `${api.apiUrl}/repos/${repo}/issues/${pr}/labels/${encodeURIComponent(opposite)}`;
        const response = await request(deleteUrl, api, { method: 'DELETE' });
        if (response.ok) {
            removed.push(opposite);
        } else if (response.status !== 404) {
            throw new Error(
                `GitHub syncRiskLabel remove(${opposite}) failed (${response.status}): ${await response.text()}`,
            );
        }
    }

    return { added, removed };
}

export async function listOpenPrs(repo: string, api: GitHubApi): Promise<PrInfo[]> {
    const url = `${api.apiUrl}/repos/${repo}/pulls?state=open&per_page=100`;
    const rawPrs = await fetchPaginated<RawGitHubPr>(url, api);
    return rawPrs.map(mapPr);
}

export const MAX_COMMIT_STATUS_DESCRIPTION_LENGTH = 140;

export function truncateCommitStatusDescription(description: string): string {
    const normalized = description.replace(/\s+/g, ' ').trim();
    const chars = Array.from(normalized);
    if (chars.length <= MAX_COMMIT_STATUS_DESCRIPTION_LENGTH) {
        return normalized;
    }
    return `${chars.slice(0, MAX_COMMIT_STATUS_DESCRIPTION_LENGTH - 3).join('')}...`;
}

export async function postCommitStatus(
    repo: string,
    sha: string,
    status: CommitStatusPayload,
    api: GitHubApi,
): Promise<void> {
    const url = `${api.apiUrl}/repos/${repo}/statuses/${encodeURIComponent(sha)}`;
    const response = await request(url, api, {
        method: 'POST',
        body: {
            state: status.state,
            context: status.context,
            description: truncateCommitStatusDescription(status.description),
            ...(status.targetUrl ? { target_url: status.targetUrl } : {}),
        },
    });
    if (!response.ok) {
        throw new Error(
            `GitHub postCommitStatus(${repo}@${sha}, ${status.context}=${status.state}) failed (${response.status}): ${await response.text()}`,
        );
    }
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

const SECURITY_REVIEW_MARKER = 'ai-security-review:v1';
const COMMIT_SHA_RE = /^[0-9a-f]{40}$/i;
const MARKER_LINE_RE = /^\s*<!-- (ai-code-review:v2|ai-security-review:v1) (\{.*\}) -->\s*$/;
const RESOLUTION_MARKER_LINE_RE = /^\s*<!-- ai-review-resolution:v1 (\{.*\}) -->\s*$/;
const VERIFICATION_FAILURE_MARKER_LINE_RE = /^\s*<!-- ai-verification-failure:v1 (\{.*\}) -->\s*$/;
const HEADING_SEVERITY_RE = /(?:^|-\s+)(?:🔴|🟠|🟡|⚪)\s+\*\*([A-Za-z]+)\s+·/;

function inferSeverityFromHeading(
    headingSeverity: string | undefined,
    profile: 'code' | 'security',
): string {
    if (headingSeverity) return headingSeverity.toLowerCase();
    // Fail-closed when a legacy marker lacks severity and no heading was parsed above it.
    return profile === 'code' ? 'important' : 'high';
}

function parseBlockingMarkersFromText(
    text: string,
    source: 'thread' | 'body',
    headSha?: string,
): AiReviewFinding[] {
    const findings: AiReviewFinding[] = [];
    const normalizedHeadSha = headSha?.trim().toLowerCase() || '';
    let currentHeadingSeverity: string | undefined;

    for (const rawLine of text.split(/\r?\n/)) {
        const headingMatch = HEADING_SEVERITY_RE.exec(rawLine.trim());
        if (headingMatch) {
            currentHeadingSeverity = headingMatch[1];
            continue;
        }

        const verificationMatch = VERIFICATION_FAILURE_MARKER_LINE_RE.exec(rawLine);
        if (verificationMatch) {
            if (!normalizedHeadSha) continue;
            try {
                const parsed = JSON.parse(verificationMatch[1]) as {
                    sha?: unknown;
                    check?: unknown;
                    severity?: unknown;
                    path?: unknown;
                    line?: unknown;
                };
                if (
                    typeof parsed.sha !== 'string' ||
                    !COMMIT_SHA_RE.test(parsed.sha) ||
                    parsed.sha.toLowerCase() !== normalizedHeadSha ||
                    typeof parsed.check !== 'string' ||
                    !parsed.check.trim()
                ) {
                    continue;
                }
                findings.push({
                    profile: 'verification',
                    severity: 'important',
                    path: typeof parsed.path === 'string' ? parsed.path : '',
                    line:
                        typeof parsed.line === 'number' &&
                        Number.isInteger(parsed.line) &&
                        parsed.line >= 0
                            ? parsed.line
                            : 0,
                    category: parsed.check.trim(),
                    source,
                });
            } catch {
                continue;
            }
            continue;
        }

        const markerMatch = MARKER_LINE_RE.exec(rawLine);
        if (!markerMatch) continue;

        const [, markerName, json] = markerMatch;
        try {
            const parsed = JSON.parse(json) as {
                fp?: unknown;
                path?: unknown;
                line?: unknown;
                category?: unknown;
                severity?: unknown;
            };
            if (
                typeof parsed.fp !== 'string' ||
                typeof parsed.path !== 'string' ||
                !Number.isInteger(parsed.line) ||
                typeof parsed.category !== 'string'
            ) {
                continue;
            }
            const profile: 'code' | 'security' =
                markerName === SECURITY_REVIEW_MARKER ? 'security' : 'code';
            const severity =
                typeof parsed.severity === 'string' && parsed.severity.trim()
                    ? parsed.severity.trim().toLowerCase()
                    : inferSeverityFromHeading(currentHeadingSeverity, profile);
            currentHeadingSeverity = undefined;

            // Code review: only non-nit (important / unknown) findings block Tier 0 auto-merge.
            // Security review: every finding (critical, high, medium) blocks until resolved.
            if (profile === 'code' && severity === 'nit') continue;

            findings.push({
                profile,
                severity,
                path: parsed.path,
                line: parsed.line as number,
                category: parsed.category,
                source,
                fp: parsed.fp,
            });
        } catch {
            // Ignore malformed marker lines.
        }
    }

    return findings;
}

export function parseResolutionMarkersFromComments(
    comments: readonly RawIssueComment[],
): AiReviewResolution[] {
    const resolutions: AiReviewResolution[] = [];

    for (const comment of comments) {
        if (!comment.author || !isBotActor(comment.author, comment.authorIsBot)) continue;
        for (const rawLine of comment.body.split(/\r?\n/)) {
            const match = RESOLUTION_MARKER_LINE_RE.exec(rawLine);
            if (!match) continue;

            try {
                const parsed = JSON.parse(match[1]) as {
                    fp?: unknown;
                    profile?: unknown;
                    status?: unknown;
                    sha?: unknown;
                };
                if (
                    typeof parsed.fp !== 'string' ||
                    !parsed.fp.trim() ||
                    (parsed.profile !== 'code' && parsed.profile !== 'security') ||
                    (parsed.status !== 'fixed' && parsed.status !== 'dismissed')
                ) {
                    continue;
                }
                if (parsed.status === 'fixed') {
                    if (typeof parsed.sha !== 'string' || !COMMIT_SHA_RE.test(parsed.sha)) {
                        continue;
                    }
                    resolutions.push({
                        fp: parsed.fp,
                        profile: parsed.profile,
                        status: 'fixed',
                        sha: parsed.sha.toLowerCase(),
                    });
                } else {
                    resolutions.push({
                        fp: parsed.fp,
                        profile: parsed.profile,
                        status: 'dismissed',
                    });
                }
            } catch {
                continue;
            }
        }
    }

    return resolutions;
}

function isBodyFindingResolved(
    finding: AiReviewFinding,
    resolutions: readonly AiReviewResolution[],
    validCommitShas: ReadonlySet<string>,
): boolean {
    if (finding.source !== 'body' || !finding.fp) return false;
    if (finding.profile !== 'code' && finding.profile !== 'security') return false;

    for (const resolution of resolutions) {
        if (resolution.fp !== finding.fp || resolution.profile !== finding.profile) {
            continue;
        }
        if (
            resolution.status === 'fixed' &&
            resolution.sha !== undefined &&
            validCommitShas.has(resolution.sha.toLowerCase())
        ) {
            return true;
        }
        if (finding.profile === 'code' && resolution.status === 'dismissed') {
            return true;
        }
    }

    return false;
}

export interface ExtractBlockingAiFindingsOptions {
    comments?: readonly RawIssueComment[];
    validCommitShas?: ReadonlySet<string>;
    headSha?: string;
}

export function extractBlockingAiFindings(
    threads: readonly RawAiThread[],
    reviews: readonly RawAiReview[],
    options?: ExtractBlockingAiFindingsOptions,
): AiReviewFinding[] {
    const findings: AiReviewFinding[] = [];
    const resolutions = options?.comments
        ? parseResolutionMarkersFromComments(options.comments)
        : [];
    const validCommitShas = new Set<string>();
    if (options?.validCommitShas) {
        for (const sha of options.validCommitShas) {
            if (COMMIT_SHA_RE.test(sha.trim())) {
                validCommitShas.add(sha.trim().toLowerCase());
            }
        }
    }

    for (const thread of threads) {
        if (thread.isResolved) continue;
        if (!thread.author || !isBotActor(thread.author, thread.authorIsBot)) continue;
        findings.push(...parseBlockingMarkersFromText(thread.body, 'thread', options?.headSha));
    }

    for (const review of reviews) {
        if (!review.author || !isBotActor(review.author, review.authorIsBot)) continue;
        const bodyFindings = parseBlockingMarkersFromText(review.body, 'body', options?.headSha);
        for (const finding of bodyFindings) {
            if (!isBodyFindingResolved(finding, resolutions, validCommitShas)) {
                findings.push(finding);
            }
        }
    }

    return findings;
}

const AI_REVIEW_FINDINGS_QUERY = `
query ($owner: String!, $name: String!, $pr: Int!, $threads: String, $reviews: String, $comments: String, $withThreads: Boolean!, $withReviews: Boolean!, $withComments: Boolean!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $pr) {
      reviewThreads(first: 100, after: $threads) @include(if: $withThreads) {
        pageInfo { hasNextPage endCursor }
        nodes {
          isResolved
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

export async function fetchAiReviewFindings(
    repo: string,
    pr: number,
    api: GitHubApi,
    options?: { headSha?: string },
): Promise<AiReviewFinding[]> {
    const [owner, name] = repo.split('/');
    const threads: RawAiThread[] = [];
    const reviews: RawAiReview[] = [];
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
        const response = await request(resolveGraphqlUrl(api), api, {
            method: 'POST',
            body: {
                query: AI_REVIEW_FINDINGS_QUERY,
                variables: {
                    owner,
                    name,
                    pr,
                    ...cursor,
                    withThreads,
                    withReviews,
                    withComments,
                },
            },
        });
        if (!response.ok) {
            throw new Error(
                `GitHub GraphQL fetchAiReviewFindings(${repo}#${pr}) failed (${response.status}): ${await response.text()}`,
            );
        }
        const payload = (await response.json()) as {
            data?: RawAiReviewGraphQlData;
            errors?: unknown[];
        };
        const pullRequest = payload.data?.repository?.pullRequest;
        if (payload.errors?.length || !pullRequest) {
            throw new Error(
                `GitHub GraphQL fetchAiReviewFindings(${repo}#${pr}) failed: ${JSON.stringify(payload.errors ?? payload.data)}`,
            );
        }

        if (withThreads && pullRequest.reviewThreads) {
            for (const thread of pullRequest.reviewThreads.nodes) {
                const [first] = thread.comments.nodes;
                if (!first) continue;
                threads.push({
                    isResolved: thread.isResolved,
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

    const hasFixedResolution = parseResolutionMarkersFromComments(comments).some(
        (resolution) => resolution.status === 'fixed',
    );
    const hasBodyFinding = reviews.some(
        (review) =>
            Boolean(review.author && isBotActor(review.author, review.authorIsBot)) &&
            parseBlockingMarkersFromText(review.body, 'body').length > 0,
    );
    const validCommitShas =
        hasBodyFinding && hasFixedResolution ? await fetchPrCommitShas(repo, pr, api) : undefined;

    return extractBlockingAiFindings(threads, reviews, {
        comments,
        ...(validCommitShas ? { validCommitShas } : {}),
        ...(options?.headSha ? { headSha: options.headSha } : {}),
    });
}
