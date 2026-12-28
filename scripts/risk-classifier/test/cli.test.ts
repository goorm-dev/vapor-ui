import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHA = 'a'.repeat(40);
const NEW_SHA = 'b'.repeat(40);

/** Runs `gate` against a fake GitHub API whose PR state changes once the first check-runs poll happened. */
async function runGateWithChangeDuringWait(after: { reviews?: unknown[]; headSha?: string }) {
    const statuses: string[] = [];
    let polls = 0;
    const server = createServer((req, res) => {
        const url = req.url ?? '';
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
            const reply = (data: unknown) => {
                res.setHeader('content-type', 'application/json');
                res.end(JSON.stringify(data));
            };
            if (url.includes('/statuses/')) {
                statuses.push((JSON.parse(body) as { state: string }).state);
                return reply({});
            }
            if (url.includes('/check-runs')) {
                polls += 1;
                const done = { status: 'completed', conclusion: 'failure' };
                const waiting = { status: 'in_progress', conclusion: null };
                return reply({
                    check_runs: ['AI Code Review', 'AI Security Review'].map((name, id) => ({
                        id,
                        name,
                        ...(polls > 1 ? done : waiting),
                    })),
                });
            }
            if (url.includes('/files')) return reply([{ filename: 'docs/a.md' }]);
            if (url.includes('/reviews')) return reply(polls > 0 ? (after.reviews ?? []) : []);
            if (url.includes('/contents/.github/CODEOWNERS')) {
                return reply({ type: 'file', encoding: 'utf-8', content: '* @owner' });
            }
            if (url.includes('/contents/')) {
                res.statusCode = 404;
                return reply({});
            }
            if (url.includes('graphql')) {
                const empty = { pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] };
                return reply({
                    data: {
                        repository: {
                            pullRequest: { reviewThreads: empty, reviews: empty, comments: empty },
                        },
                    },
                });
            }
            return reply({
                number: 1,
                title: 't',
                state: 'open',
                user: { login: 'author', type: 'User' },
                head: {
                    sha: polls > 0 ? (after.headSha ?? SHA) : SHA,
                    repo: { full_name: 'org/repo' },
                },
                base: { sha: SHA, ref: 'main' },
                labels: [{ name: 'risk: tier-0' }],
            });
        });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    try {
        await promisify(execFile)(
            process.execPath,
            [
                ...['--import', 'tsx', 'src/cli.ts', 'gate', '--repo', 'org/repo', '--pr', '1'],
                ...['--wait-ai-reviews-ms', '5000', '--poll-interval-ms', '100'],
                ...['--status-context', 'Approval Policy Gate'],
            ],
            {
                cwd: ROOT,
                env: {
                    ...process.env,
                    GITHUB_TOKEN: 'tok',
                    GITHUB_API_URL: origin,
                    GITHUB_GRAPHQL_URL: `${origin}/graphql`,
                },
            },
        );
    } finally {
        server.close();
    }
    return statuses;
}

describe('gate CLI', () => {
    it('counts a CODEOWNERS approval submitted while waiting for AI checks', async () => {
        const approval = {
            user: { login: 'owner', type: 'User' },
            state: 'APPROVED',
            commit_id: SHA,
            submitted_at: '2026-01-01T00:00:00Z',
        };
        expect(await runGateWithChangeDuringWait({ reviews: [approval] })).toEqual([
            'pending',
            'success',
        ]);
    }, 20_000);

    it('posts no final status when a new head was pushed while waiting', async () => {
        expect(await runGateWithChangeDuringWait({ headSha: NEW_SHA })).toEqual(['pending']);
    }, 20_000);
});
