import { describe, expect, it, vi } from 'vitest';

import {
    createGitHubApi,
    ensureRiskLabels,
    fetchCodeownersAtRef,
    fetchFileAtRef,
    fetchPr,
    fetchPrDiff,
    fetchPrFiles,
    fetchPrReviews,
    hasWritePermission,
    listOpenPrs,
    parseNextLink,
    syncRiskLabel,
} from '../src/github';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', ...headers },
    });
}

describe('parseNextLink', () => {
    it('extracts rel="next" URL from Link headers', () => {
        const header =
            '<https://api.github.com/repos/org/repo/pulls/1/files?page=2>; rel="next", <https://api.github.com/repos/org/repo/pulls/1/files?page=5>; rel="last"';
        expect(parseNextLink(header)).toBe(
            'https://api.github.com/repos/org/repo/pulls/1/files?page=2',
        );
        expect(parseNextLink('<https://api.github.com/x>; rel="prev"')).toBeNull();
        expect(parseNextLink(null)).toBeNull();
    });
});

describe('GitHub API client', () => {
    it('fetches PR metadata cleanly', async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(
            jsonResponse({
                number: 42,
                title: 'docs: update guide',
                draft: false,
                user: { login: 'ZeroChoi2781', type: 'User' },
                labels: [{ name: 'risk: tier-0' }],
                head: { sha: 'headsha', repo: { full_name: 'goorm-dev/vapor-ui' } },
                base: { sha: 'basesha', ref: 'main' },
            }),
        );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const pr = await fetchPr('goorm-dev/vapor-ui', 42, api);
        expect(pr).toEqual({
            number: 42,
            title: 'docs: update guide',
            author: 'ZeroChoi2781',
            authorIsBot: false,
            headSha: 'headsha',
            baseSha: 'basesha',
            baseRef: 'main',
            isDraft: false,
            labels: ['risk: tier-0'],
            headRepoFullName: 'goorm-dev/vapor-ui',
        });
    });

    it('paginates PR files and preserves previous_filename', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse([{ filename: 'docs/a.md', previous_filename: 'docs/old.md' }], 200, {
                    link: '<https://api.github.com/repos/org/repo/pulls/1/files?page=2>; rel="next"',
                }),
            )
            .mockResolvedValueOnce(jsonResponse([{ filename: 'docs/b.md' }]));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const files = await fetchPrFiles('org/repo', 1, api);
        expect(files).toEqual([
            { filename: 'docs/a.md', previousFilename: 'docs/old.md' },
            { filename: 'docs/b.md' },
        ]);
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('fetches unified diff with v3.diff accept header', async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('diff --git ...'));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const diff = await fetchPrDiff('org/repo', 7, api);
        expect(diff).toBe('diff --git ...');
        const [, init] = fetchFn.mock.calls[0];
        expect((init?.headers as Record<string, string>).accept).toBe(
            'application/vnd.github.v3.diff',
        );
    });

    it('fetches PR reviews and skips entries with null user', async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(
            jsonResponse([
                {
                    user: { login: 'MaxLee-dev', type: 'User' },
                    author_association: 'COLLABORATOR',
                    state: 'APPROVED',
                    commit_id: 'abc',
                    submitted_at: '2026-01-01T00:00:00Z',
                },
                {
                    user: null,
                    state: 'COMMENTED',
                    commit_id: 'abc',
                    submitted_at: '2026-01-02T00:00:00Z',
                },
            ]),
        );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const reviews = await fetchPrReviews('org/repo', 9, api);
        expect(reviews).toEqual([
            {
                author: 'MaxLee-dev',
                isBot: false,
                authorAssociation: 'COLLABORATOR',
                state: 'APPROVED',
                commitId: 'abc',
                submittedAt: '2026-01-01T00:00:00Z',
            },
        ]);
    });

    it('fetches and decodes base64 CODEOWNERS at baseSha', async () => {
        const raw = '* @ZeroChoi2781 @MaxLee-dev\n';
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(
            jsonResponse({
                type: 'file',
                encoding: 'base64',
                content: Buffer.from(raw, 'utf8').toString('base64'),
            }),
        );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const content = await fetchCodeownersAtRef('org/repo', 'basesha123', api);
        expect(content).toBe(raw);
        expect(fetchFn.mock.calls[0][0]).toContain('/contents/.github/CODEOWNERS?ref=basesha123');
    });

    it('returns null from fetchFileAtRef on 404', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(new Response('Not Found', { status: 404 }));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        expect(await fetchFileAtRef('org/repo', 'RISK_POLICY.md', 'basesha123', api)).toBeNull();
    });

    it('checks write+ collaborator permission accurately', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(jsonResponse({ permission: 'write' }))
            .mockResolvedValueOnce(jsonResponse({ permission: 'maintain' }))
            .mockResolvedValueOnce(jsonResponse({ permission: 'admin' }))
            .mockResolvedValueOnce(jsonResponse({ permission: 'triage' }))
            .mockResolvedValueOnce(new Response('Not Found', { status: 404 }))
            .mockResolvedValueOnce(new Response('Forbidden', { status: 403 }));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        expect(await hasWritePermission('org/repo', 'u1', api)).toBe(true);
        expect(await hasWritePermission('org/repo', 'u2', api)).toBe(true);
        expect(await hasWritePermission('org/repo', 'u3', api)).toBe(true);
        expect(await hasWritePermission('org/repo', 'u4', api)).toBe(false);
        expect(await hasWritePermission('org/repo', 'u5', api)).toBe(false);
        expect(await hasWritePermission('org/repo', 'u6', api)).toBeNull();
    });

    it('ensures risk labels idempotently and ignores 422 already_exists', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(jsonResponse({ errors: [{ code: 'already_exists' }] }, 422))
            .mockResolvedValueOnce(jsonResponse({ name: 'risk: tier-1' }, 201));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        await expect(ensureRiskLabels('org/repo', api)).resolves.toBeUndefined();
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('reconciles risk labels by adding target before removing opposite', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(jsonResponse([{ name: 'risk: tier-1' }], 200))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const result = await syncRiskLabel('org/repo', 15, 1, ['risk: tier-0', 'bug'], api);
        expect(result).toEqual({ added: 'risk: tier-1', removed: ['risk: tier-0'] });
        expect(fetchFn.mock.calls[0][1]?.method).toBe('POST');
        expect(fetchFn.mock.calls[1][1]?.method).toBe('DELETE');
    });

    it('does nothing in syncRiskLabel when label is already reconciled', async () => {
        const fetchFn = vi.fn<typeof fetch>();
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const result = await syncRiskLabel('org/repo', 15, 0, ['risk: tier-0'], api);
        expect(result).toEqual({ added: null, removed: [] });
        expect(fetchFn).not.toHaveBeenCalled();
    });

    it('lists open PRs across pages', async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(
            jsonResponse([
                {
                    number: 100,
                    title: 'feat: button',
                    draft: true,
                    user: { login: 'dev', type: 'User' },
                    labels: [],
                    head: { sha: 'h1', repo: { full_name: 'org/repo' } },
                    base: { sha: 'b1', ref: 'main' },
                },
            ]),
        );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const prs = await listOpenPrs('org/repo', api);
        expect(prs).toHaveLength(1);
        expect(prs[0].number).toBe(100);
        expect(prs[0].isDraft).toBe(true);
    });
});
