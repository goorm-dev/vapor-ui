import { describe, expect, it, vi } from 'vitest';

import {
    createGitHubApi,
    dispatchRiskPolicyRecheck,
    fetchCheckRuns,
    fetchPrCommits,
    fetchPrDetails,
    fetchPrDiff,
    fetchPrReviewState,
    findOpenPrByHead,
    postIssueComment,
    postReview,
    replyToReviewThread,
    resolveReviewThread,
} from '../src/github';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json', ...headers },
    });
}

describe('GitHub REST API client', () => {
    it('fetches PR details including body, state, headRef, baseRef, and labels', async () => {
        const fetchFn = vi.fn<typeof fetch>().mockResolvedValueOnce(
            jsonResponse({
                number: 42,
                title: 'fix: button focus',
                body: 'Some description\n<!-- ai-review-fix-disable -->',
                state: 'open',
                draft: false,
                user: { login: 'dev-user', type: 'User' },
                labels: [{ name: 'risk: tier-0' }, { name: 'no-ai-fix' }],
                head: {
                    ref: 'feat/button-focus',
                    sha: 'a'.repeat(40),
                    repo: { full_name: 'goorm-dev/vapor-ui' },
                },
                base: {
                    ref: 'main',
                    sha: 'b'.repeat(40),
                },
            }),
        );
        const api = createGitHubApi('tok', 'https://api.github.com/', fetchFn);

        const pr = await fetchPrDetails('goorm-dev/vapor-ui', 42, api);
        expect(pr).toEqual({
            number: 42,
            title: 'fix: button focus',
            body: 'Some description\n<!-- ai-review-fix-disable -->',
            state: 'open',
            isDraft: false,
            author: 'dev-user',
            authorIsBot: false,
            headRef: 'feat/button-focus',
            headSha: 'a'.repeat(40),
            headRepoFullName: 'goorm-dev/vapor-ui',
            baseRef: 'main',
            baseSha: 'b'.repeat(40),
            labels: ['risk: tier-0', 'no-ai-fix'],
        });
        expect(fetchFn.mock.calls[0][0]).toBe(
            'https://api.github.com/repos/goorm-dev/vapor-ui/pulls/42',
        );
    });

    it('finds open PR by head branch matching headSha or single open PR fallback', async () => {
        const shaA = 'a'.repeat(40);
        const shaB = 'b'.repeat(40);
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse([
                    {
                        number: 10,
                        title: 'pr 10',
                        user: { login: 'dev' },
                        head: { ref: 'feat/x', sha: shaA },
                        base: { ref: 'main', sha: '0'.repeat(40) },
                    },
                    {
                        number: 11,
                        title: 'pr 11',
                        user: { login: 'dev' },
                        head: { ref: 'feat/x', sha: shaB },
                        base: { ref: 'release', sha: '0'.repeat(40) },
                    },
                ]),
            )
            .mockResolvedValueOnce(
                jsonResponse([
                    {
                        number: 12,
                        title: 'single open pr',
                        user: { login: 'dev' },
                        head: { ref: 'feat/y', sha: shaB },
                        base: { ref: 'main', sha: '0'.repeat(40) },
                    },
                ]),
            )
            .mockResolvedValueOnce(jsonResponse([]));

        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        expect(await findOpenPrByHead('goorm-dev/vapor-ui', 'feat/x', shaB, api)).toBe(11);
        expect(fetchFn.mock.calls[0][0]).toBe(
            'https://api.github.com/repos/goorm-dev/vapor-ui/pulls?state=open&head=goorm-dev:feat%2Fx&per_page=100',
        );
        expect(await findOpenPrByHead('goorm-dev/vapor-ui', 'feat/y', shaA, api)).toBe(12);
        expect(await findOpenPrByHead('goorm-dev/vapor-ui', 'feat/z', shaA, api)).toBeNull();
    });

    it('paginates PR commits via Link header and preserves commit messages', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse([{ sha: '1'.repeat(40), commit: { message: 'feat: initial' } }], 200, {
                    link: '<https://api.github.com/repos/org/repo/pulls/5/commits?page=2>; rel="next"',
                }),
            )
            .mockResolvedValueOnce(
                jsonResponse([
                    {
                        sha: '2'.repeat(40),
                        commit: { message: 'fix: review\n\nAI-Review-Fix-Round: 1' },
                    },
                ]),
            );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const commits = await fetchPrCommits('org/repo', 5, api);
        expect(commits).toEqual([
            { sha: '1'.repeat(40), message: 'feat: initial' },
            { sha: '2'.repeat(40), message: 'fix: review\n\nAI-Review-Fix-Round: 1' },
        ]);
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('fetches PR unified diff with v3.diff accept header', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(new Response('diff --git a/a.ts b/a.ts\n'));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const diff = await fetchPrDiff('org/repo', 8, api);
        expect(diff).toBe('diff --git a/a.ts b/a.ts\n');
        const [, init] = fetchFn.mock.calls[0];
        expect((init?.headers as Record<string, string>).accept).toBe(
            'application/vnd.github.v3.diff',
        );
    });

    it('paginates check runs and keeps the latest run ID per check name', async () => {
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
                            {
                                id: 11,
                                name: 'AI Security Review',
                                status: 'in_progress',
                                conclusion: null,
                            },
                        ],
                    },
                    200,
                    {
                        link: '<https://api.github.com/repos/org/repo/commits/abc/check-runs?page=2>; rel="next"',
                    },
                ),
            )
            .mockResolvedValueOnce(
                jsonResponse({
                    check_runs: [
                        {
                            id: 20,
                            name: 'AI Code Review',
                            status: 'completed',
                            conclusion: 'success',
                        },
                        {
                            id: 5,
                            name: 'AI Security Review',
                            status: 'completed',
                            conclusion: 'success',
                        },
                    ],
                }),
            );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        const runs = await fetchCheckRuns('org/repo', 'abc', api);
        expect(runs).toEqual([
            { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
            { name: 'AI Security Review', status: 'in_progress', conclusion: null },
        ]);
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('posts issue comments and dispatches risk-policy.yml recheck', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(jsonResponse({ id: 99 }, 201))
            .mockResolvedValueOnce(new Response(null, { status: 204 }));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        await postIssueComment('goorm-dev/vapor-ui', 77, 'Hello world', api);
        expect(fetchFn.mock.calls[0][0]).toBe(
            'https://api.github.com/repos/goorm-dev/vapor-ui/issues/77/comments',
        );
        expect(JSON.parse(fetchFn.mock.calls[0][1]?.body as string)).toEqual({
            body: 'Hello world',
        });

        await dispatchRiskPolicyRecheck('goorm-dev/vapor-ui', 'main', 77, api);
        expect(fetchFn.mock.calls[1][0]).toBe(
            'https://api.github.com/repos/goorm-dev/vapor-ui/actions/workflows/risk-policy.yml/dispatches',
        );
        expect(JSON.parse(fetchFn.mock.calls[1][1]?.body as string)).toEqual({
            ref: 'main',
            inputs: { pr: '77' },
        });
    });

    it('falls back to body-only review when postReview receives 422 on inline comments', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(jsonResponse({ message: 'Unprocessable Entity' }, 422))
            .mockResolvedValueOnce(jsonResponse({ id: 123 }, 200));
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        await postReview(
            'goorm-dev/vapor-ui',
            55,
            'a'.repeat(40),
            {
                body: '',
                comments: [
                    {
                        path: 'packages/core/src/button.tsx',
                        line: 42,
                        side: 'RIGHT',
                        body: '🔴 **Important · 검증실패**\n<!-- ai-verification-failure:v1 {"sha":"..."} -->',
                    },
                ],
            },
            api,
        );

        expect(fetchFn).toHaveBeenCalledTimes(2);
        const firstPayload = JSON.parse(fetchFn.mock.calls[0][1]?.body as string);
        expect(firstPayload.comments).toHaveLength(1);
        const retryPayload = JSON.parse(fetchFn.mock.calls[1][1]?.body as string);
        expect(retryPayload.comments).toBeUndefined();
        expect(retryPayload.body).toContain('🔴 **Important · 검증실패**');
    });
});

describe('GitHub GraphQL client', () => {
    it('paginates reviewThreads, reviews, and comments independently in fetchPrReviewState', async () => {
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
                                            id: 'PRRT_1',
                                            isResolved: false,
                                            path: 'src/a.ts',
                                            line: 10,
                                            originalLine: 10,
                                            comments: {
                                                nodes: [
                                                    {
                                                        author: {
                                                            login: 'vapor-ui',
                                                            __typename: 'User',
                                                        },
                                                        body: 'thread 1',
                                                    },
                                                ],
                                            },
                                        },
                                    ],
                                },
                                reviews: {
                                    pageInfo: { hasNextPage: false, endCursor: null },
                                    nodes: [
                                        {
                                            author: { login: 'vapor-ui', __typename: 'User' },
                                            body: 'review 1',
                                        },
                                    ],
                                },
                                comments: {
                                    pageInfo: { hasNextPage: true, endCursor: 'c1' },
                                    nodes: [
                                        {
                                            author: {
                                                login: 'github-actions[bot]',
                                                __typename: 'Bot',
                                            },
                                            body: 'comment 1',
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
                                reviewThreads: {
                                    pageInfo: { hasNextPage: false, endCursor: null },
                                    nodes: [
                                        {
                                            id: 'PRRT_2',
                                            isResolved: true,
                                            path: 'src/b.ts',
                                            line: null,
                                            originalLine: 20,
                                            comments: {
                                                nodes: [
                                                    {
                                                        author: {
                                                            login: 'vapor-ui',
                                                            __typename: 'User',
                                                        },
                                                        body: 'thread 2',
                                                    },
                                                ],
                                            },
                                        },
                                    ],
                                },
                                comments: {
                                    pageInfo: { hasNextPage: false, endCursor: null },
                                    nodes: [
                                        {
                                            author: { login: 'dev', __typename: 'User' },
                                            body: 'comment 2',
                                        },
                                    ],
                                },
                            },
                        },
                    },
                }),
            );

        const api = createGitHubApi(
            'tok',
            'https://api.github.com',
            fetchFn,
            'https://api.github.com/graphql',
        );
        const state = await fetchPrReviewState('goorm-dev/vapor-ui', 99, api);

        expect(fetchFn).toHaveBeenCalledTimes(2);
        const secondVars = JSON.parse(fetchFn.mock.calls[1][1]?.body as string).variables;
        expect(secondVars).toMatchObject({
            threads: 't1',
            comments: 'c1',
            withThreads: true,
            withReviews: false,
            withComments: true,
        });
        expect(state).toEqual({
            threads: [
                {
                    id: 'PRRT_1',
                    isResolved: false,
                    path: 'src/a.ts',
                    line: 10,
                    originalLine: 10,
                    author: 'vapor-ui',
                    authorIsBot: false,
                    body: 'thread 1',
                },
                {
                    id: 'PRRT_2',
                    isResolved: true,
                    path: 'src/b.ts',
                    line: null,
                    originalLine: 20,
                    author: 'vapor-ui',
                    authorIsBot: false,
                    body: 'thread 2',
                },
            ],
            reviews: [{ author: 'vapor-ui', authorIsBot: false, body: 'review 1' }],
            comments: [
                { author: 'github-actions[bot]', authorIsBot: true, body: 'comment 1' },
                { author: 'dev', authorIsBot: false, body: 'comment 2' },
            ],
        });
    });

    it('sends GraphQL mutations for replyToReviewThread and resolveReviewThread', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse({
                    data: { addPullRequestReviewThreadReply: { comment: { id: 'PRRC_1' } } },
                }),
            )
            .mockResolvedValueOnce(
                jsonResponse({
                    data: { resolveReviewThread: { thread: { id: 'PRRT_1', isResolved: true } } },
                }),
            );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        await replyToReviewThread('PRRT_1', '수정 완료', api);
        await resolveReviewThread('PRRT_1', api);

        expect(fetchFn).toHaveBeenCalledTimes(2);
        const replyBody = JSON.parse(fetchFn.mock.calls[0][1]?.body as string);
        expect(replyBody.query).toContain('addPullRequestReviewThreadReply');
        expect(replyBody.variables).toEqual({ threadId: 'PRRT_1', body: '수정 완료' });

        const resolveBody = JSON.parse(fetchFn.mock.calls[1][1]?.body as string);
        expect(resolveBody.query).toContain('resolveReviewThread');
        expect(resolveBody.variables).toEqual({ threadId: 'PRRT_1' });
    });

    it('throws descriptive error when GraphQL mutation returns errors', async () => {
        const fetchFn = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(
                jsonResponse({ errors: [{ message: 'Resource not accessible by integration' }] }),
            );
        const api = createGitHubApi('tok', 'https://api.github.com', fetchFn);

        await expect(resolveReviewThread('PRRT_1', api)).rejects.toThrow(
            /resolveReviewThread\(PRRT_1\) failed/,
        );
    });
});
