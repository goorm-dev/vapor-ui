import { describe, expect, it, vi } from 'vitest';

import {
    MAX_COMMIT_STATUS_DESCRIPTION_LENGTH,
    createGitHubApi,
    ensureRiskLabels,
    extractBlockingAiFindings,
    fetchAiReviewFindings,
    fetchCheckRuns,
    fetchCodeownersAtRef,
    fetchFileAtRef,
    fetchPr,
    fetchPrCommitShas,
    fetchPrDiff,
    fetchPrFiles,
    fetchPrReviews,
    hasWritePermission,
    listOpenPrs,
    parseNextLink,
    postCommitStatus,
    syncRiskLabel,
    truncateCommitStatusDescription,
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

    it('preserves PR state when returned by GitHub API', async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(
            jsonResponse({
                number: 43,
                title: 'docs: closed pr',
                state: 'closed',
                draft: false,
                user: { login: 'dev', type: 'User' },
                labels: [],
                head: { sha: 'headsha', repo: { full_name: 'goorm-dev/vapor-ui' } },
                base: { sha: 'basesha', ref: 'main' },
            }),
        );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const pr = await fetchPr('goorm-dev/vapor-ui', 43, api);
        expect(pr.state).toBe('closed');
    });

    it('fetches and normalizes PR commit SHAs across pages', async () => {
        const sha1 = 'A'.repeat(40);
        const sha2 = 'b'.repeat(40);
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse([{ sha: sha1 }, { sha: 'not-a-sha' }], 200, {
                    link: '<https://api.github.com/repos/org/repo/pulls/1/commits?page=2>; rel="next"',
                }),
            )
            .mockResolvedValueOnce(jsonResponse([{ sha: sha2 }]));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const shas = await fetchPrCommitShas('org/repo', 1, api);
        expect(shas).toEqual(new Set([sha1.toLowerCase(), sha2]));
        expect(fetchFn).toHaveBeenCalledTimes(2);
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

    it('throws when the PR files list reaches the GitHub API limit and may be truncated', async () => {
        const page = Array.from({ length: 3000 }, (_, i) => ({ filename: `docs/${i}.md` }));
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse(page));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        await expect(fetchPrFiles('org/repo', 1, api)).rejects.toThrow('3000');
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

    it('fetches check runs across pages and keeps the latest run per name by id', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse(
                    {
                        check_runs: [
                            {
                                id: 10,
                                name: 'AI Code Review',
                                status: 'completed',
                                conclusion: 'failure',
                            },
                        ],
                    },
                    200,
                    {
                        link: '<https://api.github.com/repos/org/repo/commits/sha/check-runs?page=2>; rel="next"',
                    },
                ),
            )
            .mockResolvedValueOnce(
                jsonResponse({
                    check_runs: [
                        {
                            id: 25,
                            name: 'AI Code Review',
                            status: 'completed',
                            conclusion: 'success',
                        },
                        {
                            id: 12,
                            name: 'AI Security Review',
                            status: 'in_progress',
                            conclusion: null,
                        },
                    ],
                }),
            );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const checks = await fetchCheckRuns('org/repo', 'sha', api);
        expect(checks).toEqual([
            { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
            { name: 'AI Security Review', status: 'in_progress', conclusion: null },
        ]);
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('extracts unresolved blocking AI code and security findings while ignoring nits, resolved threads, and non-bots', () => {
        const findings = extractBlockingAiFindings(
            [
                {
                    isResolved: false,
                    author: 'vapor-ui',
                    body: [
                        '🔴 **Important · 버그**',
                        '문제 설명',
                        '<!-- ai-code-review:v2 {"fp":"a","path":"src/a.ts","line":10,"category":"버그","severity":"important"} -->',
                    ].join('\n\n'),
                },
                {
                    isResolved: false,
                    author: 'vapor-ui',
                    body: [
                        '🟡 **Nit · 컨벤션**',
                        '사소한 제안',
                        '<!-- ai-code-review:v2 {"fp":"b","path":"src/b.ts","line":5,"category":"컨벤션","severity":"nit"} -->',
                    ].join('\n\n'),
                },
                {
                    isResolved: true,
                    author: 'vapor-ui',
                    body: '<!-- ai-code-review:v2 {"fp":"c","path":"src/c.ts","line":3,"category":"버그","severity":"important"} -->',
                },
                {
                    isResolved: false,
                    author: 'vapor-ui',
                    body: [
                        '🟡 **Medium · 입력검증/경계**',
                        'ReDoS 가능',
                        '<!-- ai-security-review:v1 {"fp":"d","path":"src/d.ts","line":7,"category":"입력검증/경계","severity":"medium"} -->',
                    ].join('\n\n'),
                },
                {
                    isResolved: false,
                    author: 'vapor-ui',
                    body: [
                        '🔴 **Important · 버그**',
                        '레거시 마커(severity 없음)',
                        '<!-- ai-code-review:v2 {"fp":"e","path":"src/e.ts","line":9,"category":"버그"} -->',
                    ].join('\n\n'),
                },
                {
                    isResolved: false,
                    author: 'vapor-ui',
                    body: [
                        '🟡 **Nit · 컨벤션**',
                        '레거시 Nit 마커(severity 없음)',
                        '<!-- ai-code-review:v2 {"fp":"f","path":"src/f.ts","line":2,"category":"컨벤션"} -->',
                    ].join('\n\n'),
                },
                {
                    isResolved: false,
                    author: 'random-user',
                    body: '<!-- ai-code-review:v2 {"fp":"g","path":"src/g.ts","line":1,"category":"버그","severity":"important"} -->',
                },
            ],
            [
                {
                    author: 'vapor-ui',
                    body: [
                        '## AI 코드 리뷰',
                        '- 🔴 **Important · 버그** [`src/h.ts:4`](https://example.com) out-of-diff bug',
                        '  <!-- ai-code-review:v2 {"fp":"h","path":"src/h.ts","line":4,"category":"버그","severity":"important"} -->',
                        '- 🟡 **Nit · 컨벤션** [`src/i.ts:8`](https://example.com) out-of-diff nit',
                        '  <!-- ai-code-review:v2 {"fp":"i","path":"src/i.ts","line":8,"category":"컨벤션","severity":"nit"} -->',
                    ].join('\n'),
                },
                {
                    author: 'vapor-ui',
                    body: [
                        '## AI 보안 리뷰',
                        '- 🟠 **High · XSS/주입** [`src/j.tsx:2`](https://example.com) xss',
                        '  <!-- ai-security-review:v1 {"fp":"j","path":"src/j.tsx","line":2,"category":"XSS/주입","severity":"high"} -->',
                    ].join('\n'),
                },
            ],
        );

        expect(findings).toEqual([
            {
                profile: 'code',
                severity: 'important',
                path: 'src/a.ts',
                line: 10,
                category: '버그',
                source: 'thread',
                fp: 'a',
            },
            {
                profile: 'security',
                severity: 'medium',
                path: 'src/d.ts',
                line: 7,
                category: '입력검증/경계',
                source: 'thread',
                fp: 'd',
            },
            {
                profile: 'code',
                severity: 'important',
                path: 'src/e.ts',
                line: 9,
                category: '버그',
                source: 'thread',
                fp: 'e',
            },
            {
                profile: 'code',
                severity: 'important',
                path: 'src/h.ts',
                line: 4,
                category: '버그',
                source: 'body',
                fp: 'h',
            },
            {
                profile: 'security',
                severity: 'high',
                path: 'src/j.tsx',
                line: 2,
                category: 'XSS/주입',
                source: 'body',
                fp: 'j',
            },
        ]);
    });

    it('does not carry a heading severity over to the next marker', () => {
        const body = [
            '- 🟡 **Nit · 스타일**',
            '<!-- ai-code-review:v2 {"fp":"a","path":"a.ts","line":1,"category":"스타일"} -->',
            '<!-- ai-code-review:v2 {"fp":"b","path":"b.ts","line":2,"category":"버그"} -->',
        ].join('\n');

        const findings = extractBlockingAiFindings(
            [],
            [{ author: 'vapor-ui', authorIsBot: false, body }],
        );
        expect(findings.map(({ path, severity }) => [path, severity])).toEqual([
            ['b.ts', 'important'],
        ]);
    });

    it('clears body findings via ai-review-resolution:v1 markers according to profile, bot author, and PR commit SHA rules', () => {
        const validSha = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';
        const unknownSha = '9999999999999999999999999999999999999999';
        const validCommitShas = new Set([validSha]);

        const reviews = [
            {
                author: 'vapor-ui',
                body: [
                    '<!-- ai-code-review:v2 {"fp":"code-fixed-valid","path":"src/a.ts","line":1,"category":"버그","severity":"important"} -->',
                    '<!-- ai-code-review:v2 {"fp":"code-fixed-unknown","path":"src/b.ts","line":2,"category":"버그","severity":"important"} -->',
                    '<!-- ai-code-review:v2 {"fp":"code-dismissed","path":"src/c.ts","line":3,"category":"버그","severity":"important"} -->',
                    '<!-- ai-security-review:v1 {"fp":"sec-fixed-valid","path":"src/d.ts","line":4,"category":"XSS/주입","severity":"high"} -->',
                    '<!-- ai-security-review:v1 {"fp":"sec-dismissed","path":"src/e.ts","line":5,"category":"XSS/주입","severity":"high"} -->',
                    '<!-- ai-security-review:v1 {"fp":"sec-nonbot","path":"src/f.ts","line":6,"category":"XSS/주입","severity":"high"} -->',
                ].join('\n'),
            },
        ];

        const threads = [
            {
                isResolved: false,
                author: 'vapor-ui',
                body: '<!-- ai-code-review:v2 {"fp":"thread-finding","path":"src/t.ts","line":1,"category":"버그","severity":"important"} -->',
            },
        ];

        const comments = [
            {
                author: 'vapor-ui',
                body: [
                    'Fixed findings in follow-up commit.',
                    `<!-- ai-review-resolution:v1 {"fp":"code-fixed-valid","profile":"code","status":"fixed","sha":"${validSha.toUpperCase()}"} -->`,
                    `<!-- ai-review-resolution:v1 {"fp":"code-fixed-unknown","profile":"code","status":"fixed","sha":"${unknownSha}"} -->`,
                    '<!-- ai-review-resolution:v1 {"fp":"code-dismissed","profile":"code","status":"dismissed"} -->',
                    `<!-- ai-review-resolution:v1 {"fp":"sec-fixed-valid","profile":"security","status":"fixed","sha":"${validSha}"} -->`,
                    '<!-- ai-review-resolution:v1 {"fp":"sec-dismissed","profile":"security","status":"dismissed"} -->',
                    `<!-- ai-review-resolution:v1 {"fp":"thread-finding","profile":"code","status":"fixed","sha":"${validSha}"} -->`,
                ].join('\n'),
            },
            {
                author: 'human-user',
                body: `<!-- ai-review-resolution:v1 {"fp":"sec-nonbot","profile":"security","status":"fixed","sha":"${validSha}"} -->`,
            },
        ];

        const findings = extractBlockingAiFindings(threads, reviews, {
            comments,
            validCommitShas,
        });

        expect(findings.map((f) => f.fp)).toEqual([
            'thread-finding',
            'code-fixed-unknown',
            'sec-dismissed',
            'sec-nonbot',
        ]);

        const withoutShas = extractBlockingAiFindings([], reviews, { comments });
        expect(withoutShas.map((f) => f.fp)).toEqual([
            'code-fixed-valid',
            'code-fixed-unknown',
            'sec-fixed-valid',
            'sec-dismissed',
            'sec-nonbot',
        ]);
    });

    it('parses headSha-scoped ai-verification-failure:v1 markers from unresolved bot threads and review bodies', () => {
        const headSha = '1111111111111111111111111111111111111111';
        const nextSha = '2222222222222222222222222222222222222222';

        const threads = [
            {
                isResolved: false,
                author: 'vapor-ui',
                body: `<!-- ai-verification-failure:v1 {"sha":"${headSha.toUpperCase()}","check":"vitest","severity":"important","path":"src/a.ts","line":12} -->`,
            },
            {
                isResolved: true,
                author: 'vapor-ui',
                body: `<!-- ai-verification-failure:v1 {"sha":"${headSha}","check":"lint","severity":"important"} -->`,
            },
            {
                isResolved: false,
                author: 'random-user',
                body: `<!-- ai-verification-failure:v1 {"sha":"${headSha}","check":"spoofed","severity":"important"} -->`,
            },
        ];
        const reviews = [
            {
                author: 'vapor-ui',
                body: `<!-- ai-verification-failure:v1 {"sha":"${headSha}","check":"typecheck","severity":"important"} -->`,
            },
        ];

        const atHead = extractBlockingAiFindings(threads, reviews, { headSha });
        expect(atHead).toEqual([
            {
                profile: 'verification',
                severity: 'important',
                path: 'src/a.ts',
                line: 12,
                category: 'vitest',
                source: 'thread',
            },
            {
                profile: 'verification',
                severity: 'important',
                path: '',
                line: 0,
                category: 'typecheck',
                source: 'body',
            },
        ]);

        expect(extractBlockingAiFindings(threads, reviews, { headSha: nextSha })).toEqual([]);
        expect(extractBlockingAiFindings(threads, reviews)).toEqual([]);
    });

    it('fetches AI review findings across GraphQL pages', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse({
                    data: {
                        repository: {
                            pullRequest: {
                                reviewThreads: {
                                    pageInfo: { hasNextPage: true, endCursor: 't1' },
                                    nodes: [
                                        {
                                            isResolved: true,
                                            comments: {
                                                nodes: [
                                                    {
                                                        author: {
                                                            login: 'vapor-ui',
                                                            __typename: 'User',
                                                        },
                                                        body: '<!-- ai-code-review:v2 {"fp":"1","path":"a.ts","line":1,"category":"버그","severity":"important"} -->',
                                                    },
                                                ],
                                            },
                                        },
                                    ],
                                },
                                reviews: {
                                    pageInfo: { hasNextPage: false, endCursor: null },
                                    nodes: [],
                                },
                            },
                        },
                    },
                }),
            )
            .mockResolvedValueOnce(
                jsonResponse({
                    data: {
                        repository: {
                            pullRequest: {
                                reviewThreads: {
                                    pageInfo: { hasNextPage: false, endCursor: null },
                                    nodes: [
                                        {
                                            isResolved: false,
                                            comments: {
                                                nodes: [
                                                    {
                                                        author: {
                                                            login: 'vapor-ui',
                                                            __typename: 'User',
                                                        },
                                                        body: '<!-- ai-security-review:v1 {"fp":"2","path":"b.ts","line":5,"category":"CI/공급망","severity":"critical"} -->',
                                                    },
                                                ],
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    },
                }),
            );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const findings = await fetchAiReviewFindings('org/repo', 42, api);
        expect(findings).toEqual([
            {
                profile: 'security',
                severity: 'critical',
                path: 'b.ts',
                line: 5,
                category: 'CI/공급망',
                source: 'thread',
                fp: '2',
            },
        ]);
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('paginates PR issue comments and validates fixed resolution SHAs against PR commits in fetchAiReviewFindings', async () => {
        const validSha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
        const headSha = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
        const invalidSha = 'cccccccccccccccccccccccccccccccccccccccc';

        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse({
                    data: {
                        repository: {
                            pullRequest: {
                                reviewThreads: {
                                    pageInfo: { hasNextPage: false, endCursor: null },
                                    nodes: [],
                                },
                                reviews: {
                                    pageInfo: { hasNextPage: false, endCursor: null },
                                    nodes: [
                                        {
                                            author: { login: 'vapor-ui', __typename: 'User' },
                                            body: [
                                                '<!-- ai-code-review:v2 {"fp":"body-1","path":"src/a.ts","line":4,"category":"버그","severity":"important"} -->',
                                                '<!-- ai-security-review:v1 {"fp":"body-2","path":"src/b.ts","line":8,"category":"XSS/주입","severity":"high"} -->',
                                                `<!-- ai-verification-failure:v1 {"sha":"${headSha}","check":"typecheck","severity":"important"} -->`,
                                            ].join('\n'),
                                        },
                                    ],
                                },
                                comments: {
                                    pageInfo: { hasNextPage: true, endCursor: 'c1' },
                                    nodes: [
                                        {
                                            author: { login: 'vapor-ui', __typename: 'User' },
                                            body: `<!-- ai-review-resolution:v1 {"fp":"body-1","profile":"code","status":"fixed","sha":"${validSha}"} -->`,
                                        },
                                    ],
                                },
                            },
                        },
                    },
                }),
            )
            .mockResolvedValueOnce(
                jsonResponse({
                    data: {
                        repository: {
                            pullRequest: {
                                comments: {
                                    pageInfo: { hasNextPage: false, endCursor: null },
                                    nodes: [
                                        {
                                            author: { login: 'vapor-ui', __typename: 'User' },
                                            body: `<!-- ai-review-resolution:v1 {"fp":"body-2","profile":"security","status":"fixed","sha":"${invalidSha}"} -->`,
                                        },
                                    ],
                                },
                            },
                        },
                    },
                }),
            )
            .mockResolvedValueOnce(jsonResponse([{ sha: validSha }, { sha: headSha }]));

        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const findings = await fetchAiReviewFindings('org/repo', 42, api, { headSha });
        expect(findings).toEqual([
            {
                profile: 'security',
                severity: 'high',
                path: 'src/b.ts',
                line: 8,
                category: 'XSS/주입',
                source: 'body',
                fp: 'body-2',
            },
            {
                profile: 'verification',
                severity: 'important',
                path: '',
                line: 0,
                category: 'typecheck',
                source: 'body',
            },
        ]);
        expect(fetchFn).toHaveBeenCalledTimes(3);
        expect(fetchFn.mock.calls[2][0]).toBe(
            'https://api.github.com/repos/org/repo/pulls/42/commits?per_page=100',
        );
    });

    it('truncates commit status descriptions cleanly across boundary lengths, whitespace, and non-ASCII characters', () => {
        expect(truncateCommitStatusDescription('')).toBe('');
        expect(truncateCommitStatusDescription('   \n\t  ')).toBe('');
        expect(truncateCommitStatusDescription('Line 1\n\tLine   2')).toBe('Line 1 Line 2');

        const exact = 'a'.repeat(MAX_COMMIT_STATUS_DESCRIPTION_LENGTH);
        expect(truncateCommitStatusDescription(exact)).toBe(exact);

        const overflow = 'a'.repeat(MAX_COMMIT_STATUS_DESCRIPTION_LENGTH + 1);
        const truncated = truncateCommitStatusDescription(overflow);
        expect(truncated).toBe(`${'a'.repeat(MAX_COMMIT_STATUS_DESCRIPTION_LENGTH - 3)}...`);
        expect(Array.from(truncated)).toHaveLength(MAX_COMMIT_STATUS_DESCRIPTION_LENGTH);

        const nonAscii = `${'가'.repeat(136)}🔴🟠🟡🟢🔵`;
        const truncatedNonAscii = truncateCommitStatusDescription(nonAscii);
        expect(truncatedNonAscii).toBe(`${'가'.repeat(136)}🔴...`);
        expect(Array.from(truncatedNonAscii)).toHaveLength(MAX_COMMIT_STATUS_DESCRIPTION_LENGTH);
    });

    it('posts commit status with truncated description and optional target_url, and throws on failure', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(jsonResponse({ state: 'pending' }, 201))
            .mockResolvedValueOnce(jsonResponse({ state: 'success' }, 201))
            .mockResolvedValueOnce(new Response('Forbidden', { status: 403 }));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const longDescription = `Tier 1 PR\n${'x'.repeat(200)}`;
        await postCommitStatus(
            'org/repo',
            'abc1234',
            {
                state: 'pending',
                context: 'Approval Policy Gate',
                description: longDescription,
                targetUrl: 'https://github.com/org/repo/actions/runs/99',
            },
            api,
        );

        expect(fetchFn.mock.calls[0][0]).toBe(
            'https://api.github.com/repos/org/repo/statuses/abc1234',
        );
        expect(fetchFn.mock.calls[0][1]?.method).toBe('POST');
        const firstBody = JSON.parse(String(fetchFn.mock.calls[0][1]?.body)) as Record<
            string,
            unknown
        >;
        expect(firstBody).toEqual({
            state: 'pending',
            context: 'Approval Policy Gate',
            description: truncateCommitStatusDescription(longDescription),
            target_url: 'https://github.com/org/repo/actions/runs/99',
        });

        await postCommitStatus(
            'org/repo',
            'abc1234',
            {
                state: 'success',
                context: 'Approval Policy Gate',
                description: 'Approved',
            },
            api,
        );
        const secondBody = JSON.parse(String(fetchFn.mock.calls[1][1]?.body)) as Record<
            string,
            unknown
        >;
        expect(secondBody).toEqual({
            state: 'success',
            context: 'Approval Policy Gate',
            description: 'Approved',
        });
        expect('target_url' in secondBody).toBe(false);

        await expect(
            postCommitStatus(
                'org/repo',
                'abc1234',
                {
                    state: 'error',
                    context: 'Approval Policy Gate',
                    description: 'Failed',
                },
                api,
            ),
        ).rejects.toThrow('403');
    });
});
