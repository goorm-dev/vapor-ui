import { type Server, createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

import { post } from '../src/github';
import { CODE_PROFILE, SECURITY_PROFILE } from '../src/profiles';
import type { Located, ReviewResult } from '../src/review';

const located = (overrides: Partial<Located>): Located => ({
    category: '버그',
    severity: 'nit',
    file: 'a.ts',
    line: 10,
    failure_scenario: 's',
    message: 'm',
    tier: 'inline',
    ...overrides,
});

const markerOf = (path: string, line: number, category = '버그') =>
    `<!-- ai-code-review:v2 ${JSON.stringify({ fp: 'x', path, line, category })} -->`;

interface Thread {
    path: string;
    line: number | null;
    originalLine: number;
    isResolved: boolean;
    isOutdated: boolean;
    author: string;
    body: string;
}

interface Request {
    url: string;
    authorization?: string;
    body: Record<string, any>;
}

/** GitHub stand-in: GraphQL pages of review threads and reviews, then the reviews REST endpoint. */
async function mockGitHub({
    viewer = 'vapor-ui',
    threadPages = [[]],
    reviews = [],
    statuses = [],
}: {
    viewer?: string;
    threadPages?: Thread[][];
    reviews?: { author: string; body: string }[];
    statuses?: number[];
}) {
    const requests: Request[] = [];
    const server: Server = createServer((req, res) => {
        let raw = '';
        req.on('data', (chunk) => (raw += chunk));
        req.on('end', () => {
            const body = JSON.parse(raw);
            requests.push({ url: req.url ?? '', authorization: req.headers.authorization, body });
            res.setHeader('content-type', 'application/json');
            if (req.url === '/graphql') {
                const { variables } = body;
                const page = Number(variables.threads ?? 0);
                const pullRequest: Record<string, unknown> = {};
                if (variables.withThreads) {
                    pullRequest.reviewThreads = {
                        pageInfo: {
                            hasNextPage: page + 1 < threadPages.length,
                            endCursor: String(page + 1),
                        },
                        nodes: threadPages[page].map(({ author, body, ...thread }) => ({
                            ...thread,
                            comments: { nodes: [{ author: { login: author }, body }] },
                        })),
                    };
                }
                if (variables.withReviews) {
                    pullRequest.reviews = {
                        pageInfo: { hasNextPage: false, endCursor: null },
                        nodes: reviews.map(({ author, body }) => ({
                            author: { login: author },
                            body,
                        })),
                    };
                }
                res.end(
                    JSON.stringify({
                        data: { viewer: { login: viewer }, repository: { pullRequest } },
                    }),
                );
                return;
            }
            const status = statuses.shift() ?? 200;
            res.statusCode = status;
            res.end(
                JSON.stringify(
                    status === 422
                        ? {
                              message: 'Unprocessable Entity',
                              errors: ['Line could not be resolved'],
                          }
                        : { id: 1 },
                ),
            );
        });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    servers.push(server);
    return {
        requests,
        posts: () =>
            requests.filter(({ url }) => url === '/repos/goorm-dev/vapor-ui/pulls/7/reviews'),
        graphql: () => requests.filter(({ url }) => url === '/graphql'),
        api: { token: 'secret', apiUrl: base, graphqlUrl: `${base}/graphql` },
    };
}

const servers: Server[] = [];
afterEach(() => {
    for (const server of servers.splice(0)) server.close();
    vi.restoreAllMocks();
});

const prTarget = { repo: 'goorm-dev/vapor-ui', pr: 7, sha: 'f'.repeat(40) };

const thread = (overrides: Partial<Thread>): Thread => ({
    path: 'a.ts',
    line: 10,
    originalLine: 10,
    isResolved: false,
    isOutdated: false,
    author: 'vapor-ui',
    body: markerOf('a.ts', 10),
    ...overrides,
});

describe('post', () => {
    it.each([
        { isResolved: false, isOutdated: false, posted: 0 },
        { isResolved: false, isOutdated: true, posted: 0 },
        { isResolved: true, isOutdated: false, posted: 0 },
        { isResolved: true, isOutdated: true, posted: 1 },
    ])(
        '해결된 뒤 코드가 바뀐 스레드의 지적만 다시 올린다 (해결=$isResolved, outdated=$isOutdated)',
        async ({ posted, ...state }) => {
            const github = await mockGitHub({ threadPages: [[thread(state)]] });
            vi.spyOn(console, 'error').mockImplementation(() => {});

            await post({ findings: [located({})], notes: [] }, prTarget, github.api);

            expect(github.posts()).toHaveLength(posted);
        },
    );

    beforeEach(() => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    it('기존 지적이 없으면 리뷰를 한 번 올리고 inline 지적마다 스레드를 연다', async () => {
        const github = await mockGitHub({});
        const result: ReviewResult = {
            findings: [
                located({ line: 3 }),
                located({ file: 'b.ts', line: 8 }),
                located({ tier: 'file', file: 'c.ts', line: 1 }),
            ],
            notes: [],
        };

        await post(result, prTarget, github.api);

        const [review] = github.posts();
        expect(github.posts()).toHaveLength(1);
        expect(review.authorization).toBe('Bearer secret');
        expect(review.body).toMatchObject({ commit_id: prTarget.sha, event: 'COMMENT' });
        expect(review.body.comments.map(({ path }: { path: string }) => path)).toEqual([
            'a.ts',
            'b.ts',
        ]);
        expect(review.body.body).toContain('c.ts:1');
    });

    it('첫 POST가 422면 inline 지적을 모두 본문으로 옮겨 한 번 더 올린다', async () => {
        const github = await mockGitHub({ statuses: [422] });

        await post({ findings: [located({ line: 3 })], notes: [] }, prTarget, github.api);

        const [first, second] = github.posts();
        expect(first.body.comments).toHaveLength(1);
        expect(second.body.comments).toEqual([]);
        expect(second.body.body).toContain(
            `[\`a.ts:3\`](https://github.com/goorm-dev/vapor-ui/blob/${prTarget.sha}/a.ts#L3)`,
        );
    });

    it('422로 본문에 옮긴 diff 안 지적은 important를 유지한다', async () => {
        const github = await mockGitHub({ statuses: [422] });

        await post(
            { findings: [located({ severity: 'important' })], notes: [] },
            prTarget,
            github.api,
        );

        expect(github.posts()[1].body.comments).toEqual([]);
        expect(github.posts()[1].body.body).toContain('"severity":"important"');
    });

    it('삭제된 줄의 기존 스레드를 마커의 side로 알아보고 다시 올리지 않는다', async () => {
        const body = markerOf('a.ts', 10).replace('"fp":"x"', '"fp":"x","side":"old"');
        const github = await mockGitHub({ threadPages: [[thread({ body })]] });
        const findings = [located({ side: 'old' }), located({ side: 'new' })];

        await post({ findings, notes: [] }, prTarget, github.api);

        const sides = github.posts()[0].body.comments.map(({ side }: { side: string }) => side);
        expect(sides).toEqual(['RIGHT']);
    });

    it('재시도도 실패하면 throw한다', async () => {
        const github = await mockGitHub({ statuses: [422, 422] });

        await expect(
            post({ findings: [located({})], notes: [] }, prTarget, github.api),
        ).rejects.toThrow(/422/);
    });

    it('인접한 봇 스레드는 Resolved여도 다시 달지 않고, 올릴 것이 없으면 POST하지 않는다', async () => {
        const github = await mockGitHub({
            threadPages: [
                [
                    thread({ isResolved: true }),
                    thread({
                        path: 'b.ts',
                        line: null,
                        originalLine: 20,
                        body: markerOf('b.ts', 20),
                    }),
                ],
            ],
            reviews: [{ author: 'vapor-ui', body: `## AI 코드 리뷰\n\n${markerOf('c.ts', 5)}` }],
        });

        await post(
            {
                findings: [
                    located({ line: 12 }),
                    located({ file: 'b.ts', line: 18 }),
                    located({ tier: 'summary', file: 'c.ts', line: 5 }),
                ],
                notes: [],
            },
            prTarget,
            github.api,
        );

        expect(github.posts()).toHaveLength(0);
    });

    it('마커가 있어도 다른 작성자의 스레드·리뷰는 기존 지적으로 보지 않는다', async () => {
        const github = await mockGitHub({
            threadPages: [[thread({ author: 'someone' })]],
            reviews: [{ author: 'someone', body: markerOf('c.ts', 5) }],
        });

        await post(
            {
                findings: [located({}), located({ tier: 'summary', file: 'c.ts', line: 5 })],
                notes: [],
            },
            prTarget,
            github.api,
        );

        const [review] = github.posts();
        expect(review.body.comments).toHaveLength(1);
        expect(review.body.body).toContain('c.ts:5');
    });

    it('reviewThreads를 끝 페이지까지 읽는다', async () => {
        const github = await mockGitHub({
            threadPages: [[thread({ path: 'z.ts', body: markerOf('z.ts', 10) })], [thread({})]],
        });

        await post({ findings: [located({})], notes: [] }, prTarget, github.api);

        expect(github.graphql().map(({ body }) => body.variables.threads)).toEqual([null, '1']);
        expect(github.posts()).toHaveLength(0);
    });

    it('신규 지적이 없고 notes가 봇의 직전 리뷰와 같으면 올리지 않는다', async () => {
        const notes = ['diff가 길어 파일 1개 미리뷰: `z.ts`.'];
        const first = await mockGitHub({});
        await post({ findings: [], notes }, prTarget, first.api);
        const [{ body: prior }] = first.posts();

        const github = await mockGitHub({
            reviews: [
                { author: 'vapor-ui', body: '## AI 코드 리뷰\n\n> 예전 notes' },
                { author: 'vapor-ui', body: prior.body },
            ],
        });
        await post({ findings: [], notes }, prTarget, github.api);

        expect(github.posts()).toHaveLength(0);
    });

    it('notes 마커가 같아도 다른 작성자의 리뷰면 비교하지 않고 올린다', async () => {
        const notes = ['diff가 길어 파일 1개 미리뷰: `z.ts`.'];
        const first = await mockGitHub({});
        await post({ findings: [], notes }, prTarget, first.api);
        const [{ body: prior }] = first.posts();

        const github = await mockGitHub({ reviews: [{ author: 'someone', body: prior.body }] });
        await post({ findings: [], notes }, prTarget, github.api);

        expect(github.posts()).toHaveLength(1);
    });

    it('보안 프로필은 ai-security-review:v1 마커로 인라인 스레드를 올리고 재실행 시 중복을 건너뛴다', async () => {
        const securityFinding = located({
            category: 'XSS/주입',
            severity: 'high',
            file: 'src/link.tsx',
            line: 12,
            failure_scenario: 'javascript:alert(1) 링크 클릭 시 XSS 실행',
            message: 'http/https 프로토콜만 허용하세요.',
        });

        const first = await mockGitHub({});
        await post(
            { findings: [securityFinding], notes: [] },
            prTarget,
            first.api,
            SECURITY_PROFILE,
        );

        const [posted] = first.posts();
        expect(first.posts()).toHaveLength(1);
        expect(posted.body.body).toContain('## AI 보안 리뷰');
        expect(posted.body.comments).toHaveLength(1);
        expect(posted.body.comments[0].body).toContain('<!-- ai-security-review:v1 ');

        const rerun = await mockGitHub({
            threadPages: [
                [
                    thread({
                        path: 'src/link.tsx',
                        line: 12,
                        originalLine: 12,
                        body: posted.body.comments[0].body,
                    }),
                ],
            ],
            reviews: [{ author: 'vapor-ui', body: posted.body.body }],
        });
        await post(
            { findings: [securityFinding], notes: [] },
            prTarget,
            rerun.api,
            SECURITY_PROFILE,
        );

        expect(rerun.posts()).toHaveLength(0);
    });

    it('L3 리뷰가 뒤에 올라와도 L2의 lastNotesHash는 유지되어 같은 notes를 중복 게시하지 않는다', async () => {
        const l2Notes = ['diff가 길어 파일 1개 미리뷰: `a.ts`.'];
        const l3Notes = ['diff가 길어 파일 1개 미리뷰: `b.ts`.'];
        const l2Finding = located({ file: 'src/app.ts', line: 10, category: '버그' });
        const l3Finding = located({
            file: 'src/app.ts',
            line: 10,
            category: 'XSS/주입',
            severity: 'high',
        });

        const seedL2 = await mockGitHub({});
        await post({ findings: [l2Finding], notes: l2Notes }, prTarget, seedL2.api, CODE_PROFILE);
        const [{ body: l2Posted }] = seedL2.posts();

        const seedL3 = await mockGitHub({});
        await post(
            { findings: [l3Finding], notes: l3Notes },
            prTarget,
            seedL3.api,
            SECURITY_PROFILE,
        );
        const [{ body: l3Posted }] = seedL3.posts();

        const l2AfterL3 = await mockGitHub({
            threadPages: [
                [
                    thread({ path: 'src/app.ts', line: 10, body: l2Posted.comments[0].body }),
                    thread({ path: 'src/app.ts', line: 10, body: l3Posted.comments[0].body }),
                ],
            ],
            reviews: [
                { author: 'vapor-ui', body: l2Posted.body },
                { author: 'vapor-ui', body: l3Posted.body },
            ],
        });
        await post({ findings: [], notes: l2Notes }, prTarget, l2AfterL3.api, CODE_PROFILE);

        expect(l2AfterL3.posts()).toHaveLength(0);
    });

    it('L2 리뷰가 뒤에 올라와도 L3의 lastNotesHash는 유지되어 같은 notes를 중복 게시하지 않는다', async () => {
        const l2Notes = ['diff가 길어 파일 1개 미리뷰: `a.ts`.'];
        const l3Notes = ['diff가 길어 파일 1개 미리뷰: `b.ts`.'];
        const l2Finding = located({ file: 'src/app.ts', line: 10, category: '버그' });
        const l3Finding = located({
            file: 'src/app.ts',
            line: 10,
            category: 'XSS/주입',
            severity: 'high',
        });

        const seedL2 = await mockGitHub({});
        await post({ findings: [l2Finding], notes: l2Notes }, prTarget, seedL2.api, CODE_PROFILE);
        const [{ body: l2Posted }] = seedL2.posts();

        const seedL3 = await mockGitHub({});
        await post(
            { findings: [l3Finding], notes: l3Notes },
            prTarget,
            seedL3.api,
            SECURITY_PROFILE,
        );
        const [{ body: l3Posted }] = seedL3.posts();

        const l3AfterL2 = await mockGitHub({
            threadPages: [
                [
                    thread({ path: 'src/app.ts', line: 10, body: l3Posted.comments[0].body }),
                    thread({ path: 'src/app.ts', line: 10, body: l2Posted.comments[0].body }),
                ],
            ],
            reviews: [
                { author: 'vapor-ui', body: l3Posted.body },
                { author: 'vapor-ui', body: l2Posted.body },
            ],
        });
        await post({ findings: [], notes: l3Notes }, prTarget, l3AfterL2.api, SECURITY_PROFILE);

        expect(l3AfterL2.posts()).toHaveLength(0);
    });

    it('같은 파일·줄·카테고리더라도 L2 마커는 L3 중복 판정에 쓰이지 않는다', async () => {
        const l3Finding = located({
            file: 'src/app.ts',
            line: 10,
            category: 'XSS/주입',
            severity: 'high',
        });
        const sameCategoryL3 = await mockGitHub({
            threadPages: [
                [
                    thread({
                        path: 'src/app.ts',
                        line: 10,
                        body: markerOf('src/app.ts', 10, 'XSS/주입'),
                    }),
                ],
            ],
            reviews: [
                {
                    author: 'vapor-ui',
                    body: `## AI 코드 리뷰\n\n${markerOf('src/app.ts', 10, 'XSS/주입')}`,
                },
            ],
        });
        await post(
            { findings: [l3Finding], notes: [] },
            prTarget,
            sameCategoryL3.api,
            SECURITY_PROFILE,
        );

        expect(sameCategoryL3.posts()).toHaveLength(1);
    });

    it('GitHub App 토큰의 viewer([bot])와 GraphQL Bot author(접미사 없음)를 같은 봇으로 인식해 중복을 건너뛴다', async () => {
        const github = await mockGitHub({
            viewer: 'vapor-ui-bot[bot]',
            threadPages: [
                [
                    thread({
                        path: 'a.ts',
                        line: 10,
                        author: 'vapor-ui-bot',
                        body: markerOf('a.ts', 10),
                    }),
                ],
            ],
            reviews: [
                {
                    author: 'vapor-ui-bot',
                    body: `## AI 코드 리뷰\n\n${markerOf('b.ts', 5)}`,
                },
            ],
        });

        await post(
            {
                findings: [located({ file: 'a.ts', line: 10 }), located({ file: 'b.ts', line: 5 })],
                notes: [],
            },
            prTarget,
            github.api,
        );

        expect(github.posts()).toHaveLength(0);
    });

    it('봇의 직전 리뷰 본문에서 head와 관점 실패를 읽어 같은 head의 재실행을 건너뛴다', async () => {
        const sha = 'a'.repeat(40);
        const body = `## AI 코드 리뷰\n\nhead ${sha}`;
        const run = async (reviews: { author: string; body: string }[]) => {
            const github = await mockGitHub({ reviews });
            await post({ findings: [located({})], notes: [] }, { ...prTarget, sha }, github.api);
            return github.posts().length;
        };

        expect(await run([{ author: 'vapor-ui', body }])).toBe(0);
        expect(await run([{ author: 'someone', body }])).toBe(1);
        expect(
            await run([{ author: 'vapor-ui', body: `${body}\n\n> 일부 관점(bugs)의 리뷰가 실패` }]),
        ).toBe(1);
    });
});
