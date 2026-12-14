import { type ReviewEntry, type ReviewState } from './gate';
import {
    type ChangedFile,
    RISK_LABELS,
    RISK_LABEL_SPECS,
    type RiskLabel,
    type RiskTier,
} from './rules';

export interface GitHubApi {
    token: string;
    apiUrl: string;
    fetchFn?: typeof fetch;
}

export interface PrInfo {
    number: number;
    title: string;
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

const WRITE_PERMISSIONS = new Set(['admin', 'maintain', 'write']);

export function createGitHubApi(
    token: string,
    apiUrl = process.env.GITHUB_API_URL || 'https://api.github.com',
    fetchFn?: typeof fetch,
): GitHubApi {
    return {
        token,
        apiUrl: apiUrl.replace(/\/+$/, ''),
        ...(fetchFn ? { fetchFn } : {}),
    };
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
    return rawFiles.map((file) =>
        file.previous_filename
            ? { filename: file.filename, previousFilename: file.previous_filename }
            : { filename: file.filename },
    );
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
