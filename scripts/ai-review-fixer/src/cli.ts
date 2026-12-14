import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { type ReadyCollectResult, runFixer } from './fixer';
import {
    type CheckRunSummary,
    type GitHubApi,
    type PrCommit,
    type PrDetails,
    type RawIssueComment,
    type RawReview,
    type RawReviewThread,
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
} from './github';
import {
    areRequiredReviewsCompleted,
    countConsecutiveFixRounds,
    didClearBlockingWithoutPush,
    extractUnresolvedFindings,
    firstDiffLocation,
    formatBodyResolutionComment,
    formatEscalationComment,
    formatPushSummaryComment,
    formatThreadReply,
    formatVerificationFailureReviewBody,
    formatVerificationFailureThreadReply,
    hasEscalationComment,
    hasOptOutBodyMarker,
    hasOptOutLabel,
    isBotActor,
    parseGitDiffLineMap,
    shouldResolveThread,
} from './guardrails';
import {
    type ApplySummary,
    type CollectResult,
    DEFAULT_MAX_ROUNDS,
    FIX_ROUND_TRAILER,
    type FindingOutcome,
    type FixResult,
} from './types';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const DEFAULT_GIT_USER_NAME = 'vapor-ui';
const DEFAULT_GIT_USER_EMAIL = 'vapor-ui@users.noreply.github.com';

const USAGE = `Usage:
  ai-review-fixer collect --repo <owner/repo> (--pr <n> | --head-branch <branch> --head-sha <sha>) [--max-rounds <n>] [--out <json>] [--github-output <path>]
  ai-review-fixer fix <collect-json> [--out <json>] [--model <model>] [--max-budget-usd <n>]
  ai-review-fixer apply <collect-json> <fix-json> [--out <json>] [--dry-run] [--git-user-name <name>] [--git-user-email <email>]`;

export interface CollectClient {
    fetchPrDetails: (repo: string, pr: number) => Promise<PrDetails>;
    findOpenPrByHead: (repo: string, headBranch: string, headSha: string) => Promise<number | null>;
    fetchPrCommits: (repo: string, pr: number) => Promise<PrCommit[]>;
    fetchCheckRuns: (repo: string, ref: string) => Promise<CheckRunSummary[]>;
    fetchPrReviewState: (
        repo: string,
        pr: number,
    ) => Promise<{
        threads: RawReviewThread[];
        reviews: RawReview[];
        comments: RawIssueComment[];
    }>;
    postIssueComment: (repo: string, pr: number, body: string) => Promise<void>;
}

export interface ExecuteCollectInput {
    repo: string;
    pr?: number;
    headBranch?: string;
    headSha?: string;
    maxRounds?: number;
}

export interface ApplyClient {
    fetchPrDetails: (repo: string, pr: number) => Promise<PrDetails>;
    fetchPrDiff: (repo: string, pr: number) => Promise<string>;
    replyToReviewThread: (threadId: string, body: string) => Promise<void>;
    resolveReviewThread: (threadId: string) => Promise<void>;
    postIssueComment: (repo: string, pr: number, body: string) => Promise<void>;
    postReview: (
        repo: string,
        pr: number,
        sha: string,
        payload: {
            body: string;
            comments?: Array<{ path: string; line: number; side: 'RIGHT'; body: string }>;
        },
    ) => Promise<void>;
    dispatchRiskPolicyRecheck: (repo: string, baseRef: string, pr: number) => Promise<void>;
}

export interface CommitAndPushParams {
    repoRoot: string;
    headRef: string;
    changedFiles: readonly string[];
    round: number;
    maxRounds: number;
    userName: string;
    userEmail: string;
    token: string;
}

export interface GitOps {
    commitAndPush: (params: CommitAndPushParams) => string;
}

export interface ExecuteApplyOptions {
    client: ApplyClient;
    gitOps?: GitOps;
    repoRoot?: string;
    dryRun?: boolean;
    gitUserName?: string;
    gitUserEmail?: string;
    token?: string;
}

function createCollectClient(api: GitHubApi): CollectClient {
    return {
        fetchPrDetails: (repo, pr) => fetchPrDetails(repo, pr, api),
        findOpenPrByHead: (repo, headBranch, headSha) =>
            findOpenPrByHead(repo, headBranch, headSha, api),
        fetchPrCommits: (repo, pr) => fetchPrCommits(repo, pr, api),
        fetchCheckRuns: (repo, ref) => fetchCheckRuns(repo, ref, api),
        fetchPrReviewState: (repo, pr) => fetchPrReviewState(repo, pr, api),
        postIssueComment: (repo, pr, body) => postIssueComment(repo, pr, body, api),
    };
}

function createApplyClient(api: GitHubApi): ApplyClient {
    return {
        fetchPrDetails: (repo, pr) => fetchPrDetails(repo, pr, api),
        fetchPrDiff: (repo, pr) => fetchPrDiff(repo, pr, api),
        replyToReviewThread: (threadId, body) => replyToReviewThread(threadId, body, api),
        resolveReviewThread: (threadId) => resolveReviewThread(threadId, api),
        postIssueComment: (repo, pr, body) => postIssueComment(repo, pr, body, api),
        postReview: (repo, pr, sha, payload) => postReview(repo, pr, sha, payload, api),
        dispatchRiskPolicyRecheck: (repo, baseRef, pr) =>
            dispatchRiskPolicyRecheck(repo, baseRef, pr, api),
    };
}

function sanitizeErrorOutput(message: string, secrets: readonly string[]): string {
    let cleaned = message;
    for (const secret of secrets) {
        if (!secret) continue;
        cleaned = cleaned.split(secret).join('***');
    }
    return cleaned.replace(
        /AUTHORIZATION:\s*basic\s+[A-Za-z0-9+/=]+/gi,
        'AUTHORIZATION: basic ***',
    );
}

function formatPushFailureComment(reason: string, changedFiles: readonly string[]): string {
    const hints: string[] = [];
    if (changedFiles.some((file) => file.startsWith('.github/workflows/'))) {
        hints.push(
            '- `.github/workflows/` 변경이 포함되어 있어 봇 토큰의 `workflow` 권한이 부족할 수 있습니다.',
        );
    }
    if (/non-fast-forward|fetch first|rejected|conflict/i.test(reason)) {
        hints.push('- PR 브랜치에 새 커밋이 푸시되어 충돌이 발생했을 수 있습니다.');
    }

    const lines = [
        '### AI 리뷰 자동 수정 푸시 실패',
        '',
        '검증된 자동 수정 커밋을 브랜치에 푸시하지 못했습니다. 모든 리뷰 스레드는 미해결 상태로 유지됩니다.',
        ...(hints.length > 0 ? ['', ...hints] : []),
        '',
        '```',
        reason.slice(0, 1500),
        '```',
    ];
    return lines.join('\n');
}

export const defaultGitOps: GitOps = {
    commitAndPush({
        repoRoot,
        headRef,
        changedFiles,
        round,
        maxRounds,
        userName,
        userEmail,
        token,
    }) {
        if (changedFiles.length === 0) {
            throw new Error('Cannot commit with empty changedFiles');
        }
        if (!token) {
            throw new Error('GITHUB_TOKEN is required to push fix commits');
        }

        const basicAuth = Buffer.from(`x-access-token:${token}`).toString('base64');
        const serverPrefix = `${(process.env.GITHUB_SERVER_URL || 'https://github.com').replace(/\/+$/, '')}/`;

        try {
            execFileSync(
                'git',
                ['-c', 'core.hooksPath=/dev/null', 'add', '-A', '--', ...changedFiles],
                {
                    cwd: repoRoot,
                    encoding: 'utf8',
                    stdio: ['ignore', 'pipe', 'pipe'],
                },
            );

            execFileSync(
                'git',
                [
                    '-c',
                    'core.hooksPath=/dev/null',
                    '-c',
                    `user.name=${userName}`,
                    '-c',
                    `user.email=${userEmail}`,
                    'commit',
                    '-m',
                    `fix: address AI review findings (round ${round}/${maxRounds})`,
                    '-m',
                    `${FIX_ROUND_TRAILER}: ${round}`,
                ],
                {
                    cwd: repoRoot,
                    encoding: 'utf8',
                    stdio: ['ignore', 'pipe', 'pipe'],
                },
            );

            const pushedSha = execFileSync('git', ['rev-parse', 'HEAD'], {
                cwd: repoRoot,
                encoding: 'utf8',
                stdio: ['ignore', 'pipe', 'pipe'],
            }).trim();

            execFileSync(
                'git',
                [
                    '-c',
                    'core.hooksPath=/dev/null',
                    '-c',
                    `http.${serverPrefix}.extraheader=AUTHORIZATION: basic ${basicAuth}`,
                    'push',
                    'origin',
                    `HEAD:${headRef}`,
                ],
                {
                    cwd: repoRoot,
                    encoding: 'utf8',
                    stdio: ['ignore', 'pipe', 'pipe'],
                },
            );

            return pushedSha;
        } catch (error) {
            const rawMessage =
                error instanceof Error
                    ? [
                          error.message,
                          'stderr' in error && typeof error.stderr === 'string' ? error.stderr : '',
                          'stdout' in error && typeof error.stdout === 'string' ? error.stdout : '',
                      ]
                          .filter(Boolean)
                          .join('\n')
                    : String(error);
            throw new Error(sanitizeErrorOutput(rawMessage, [token, basicAuth]));
        }
    },
};

export async function executeCollect(
    input: ExecuteCollectInput,
    client: CollectClient,
): Promise<CollectResult> {
    const maxRounds = input.maxRounds ?? DEFAULT_MAX_ROUNDS;

    let prNumber = input.pr;
    if (prNumber === undefined) {
        if (!input.headBranch || !input.headSha) {
            throw new Error('Either pr or (headBranch and headSha) must be provided');
        }
        const resolved = await client.findOpenPrByHead(input.repo, input.headBranch, input.headSha);
        if (resolved === null) {
            return {
                status: 'skip',
                reason: 'closed',
                message: `No open pull request found for ${input.headBranch}@${input.headSha}.`,
                pr: 0,
                headSha: input.headSha,
            };
        }
        prNumber = resolved;
    }

    const pr = await client.fetchPrDetails(input.repo, prNumber);

    if (pr.isDraft) {
        return {
            status: 'skip',
            reason: 'draft',
            message: `PR #${pr.number} is a draft.`,
            pr: pr.number,
            headSha: pr.headSha,
        };
    }

    if (pr.state.toLowerCase() !== 'open') {
        return {
            status: 'skip',
            reason: 'closed',
            message: `PR #${pr.number} is ${pr.state}.`,
            pr: pr.number,
            headSha: pr.headSha,
        };
    }

    if (isBotActor(pr.author, pr.authorIsBot)) {
        return {
            status: 'skip',
            reason: 'bot-author',
            message: `PR #${pr.number} author "${pr.author}" is a bot.`,
            pr: pr.number,
            headSha: pr.headSha,
        };
    }

    if (!pr.headRepoFullName || pr.headRepoFullName.toLowerCase() !== input.repo.toLowerCase()) {
        return {
            status: 'skip',
            reason: 'fork',
            message: `PR #${pr.number} comes from a fork (${pr.headRepoFullName ?? 'unknown'}).`,
            pr: pr.number,
            headSha: pr.headSha,
        };
    }

    if (hasOptOutLabel(pr.labels)) {
        return {
            status: 'skip',
            reason: 'opt-out-label',
            message: `PR #${pr.number} has the opt-out label.`,
            pr: pr.number,
            headSha: pr.headSha,
        };
    }

    if (hasOptOutBodyMarker(pr.body)) {
        return {
            status: 'skip',
            reason: 'opt-out-body',
            message: `PR #${pr.number} body contains the opt-out marker.`,
            pr: pr.number,
            headSha: pr.headSha,
        };
    }

    const checks = await client.fetchCheckRuns(input.repo, pr.headSha);
    if (!areRequiredReviewsCompleted(checks)) {
        return {
            status: 'skip',
            reason: 'reviews-pending',
            message: `Required AI reviews are still pending for ${pr.headSha}.`,
            pr: pr.number,
            headSha: pr.headSha,
        };
    }

    const [commits, reviewState] = await Promise.all([
        client.fetchPrCommits(input.repo, pr.number),
        client.fetchPrReviewState(input.repo, pr.number),
    ]);

    const validCommitShas = new Set(commits.map((commit) => commit.sha));
    if (pr.headSha) validCommitShas.add(pr.headSha);

    const findings = extractUnresolvedFindings(
        reviewState.threads,
        reviewState.reviews,
        reviewState.comments,
        validCommitShas,
    );

    const { count: consecutiveRounds, baseHumanSha } = countConsecutiveFixRounds(commits);

    if (findings.length === 0) {
        return {
            status: 'skip',
            reason: 'no-findings',
            message: `PR #${pr.number} has no unresolved AI review findings.`,
            pr: pr.number,
            headSha: pr.headSha,
            round: consecutiveRounds,
        };
    }

    if (consecutiveRounds >= maxRounds) {
        const escalationAnchor = baseHumanSha ?? pr.headSha;
        let escalated = false;
        if (escalationAnchor && !hasEscalationComment(reviewState.comments, escalationAnchor)) {
            await client.postIssueComment(
                input.repo,
                pr.number,
                formatEscalationComment(consecutiveRounds, maxRounds, escalationAnchor),
            );
            escalated = true;
        }

        return {
            status: 'skip',
            reason: 'round-limit',
            message: `PR #${pr.number} reached max consecutive auto-fix rounds (${consecutiveRounds}/${maxRounds}).`,
            pr: pr.number,
            headSha: pr.headSha,
            round: consecutiveRounds,
            escalated,
        };
    }

    return {
        status: 'ready',
        repo: input.repo,
        pr: pr.number,
        headRef: pr.headRef,
        headSha: pr.headSha,
        baseRef: pr.baseRef,
        baseSha: pr.baseSha,
        round: consecutiveRounds + 1,
        maxRounds,
        findings,
    };
}

function fallbackOutcomeFor(findingId: string): FindingOutcome {
    return {
        id: findingId,
        action: 'needs_human',
        summary: '자동 수정 처리 결과를 확인할 수 없어 사람의 확인이 필요합니다.',
        filesChanged: [],
    };
}

export async function executeApply(
    collect: ReadyCollectResult,
    fix: FixResult,
    options: ExecuteApplyOptions,
): Promise<ApplySummary> {
    const {
        client,
        gitOps = defaultGitOps,
        repoRoot = ROOT,
        dryRun = false,
        gitUserName = DEFAULT_GIT_USER_NAME,
        gitUserEmail = DEFAULT_GIT_USER_EMAIL,
        token = process.env.GITHUB_TOKEN ?? '',
    } = options;

    const livePr = await client.fetchPrDetails(collect.repo, collect.pr);
    if (livePr.headSha !== collect.headSha) {
        return {
            status: 'stale_head',
            repliedThreads: 0,
            resolvedThreads: 0,
            bodyResolutionsPosted: 0,
            recheckDispatched: false,
            message: `PR #${collect.pr} head moved from ${collect.headSha} to ${livePr.headSha}; skipping apply.`,
        };
    }

    const outcomeById = new Map(fix.outcomes.map((outcome) => [outcome.id, outcome]));

    if (fix.status === 'verification_failed') {
        const failure = fix.verificationFailure ?? {
            check: 'verification',
            command: 'unknown',
            output: 'Verification failed without error details.',
        };

        const attemptedThreads = collect.findings.filter((finding) => {
            if (finding.source !== 'thread' || !finding.threadId) return false;
            const outcome = outcomeById.get(finding.id);
            return (
                outcome !== undefined &&
                (outcome.action === 'fixed' || outcome.filesChanged.length > 0)
            );
        });

        let repliedThreads = 0;
        const threadReplyBody = formatVerificationFailureThreadReply(failure);
        for (const finding of attemptedThreads) {
            if (!finding.threadId) continue;
            if (!dryRun) {
                await client.replyToReviewThread(finding.threadId, threadReplyBody);
            }
            repliedThreads += 1;
        }

        const diff = await client.fetchPrDiff(collect.repo, collect.pr);
        const diffLines = parseGitDiffLineMap(diff);
        const inlineLocation =
            failure.path && failure.line && diffLines.has(`${failure.path}:${failure.line}`)
                ? { path: failure.path, line: failure.line }
                : firstDiffLocation(diff);

        if (!dryRun) {
            if (inlineLocation) {
                await client.postReview(collect.repo, collect.pr, collect.headSha, {
                    body: '',
                    comments: [
                        {
                            path: inlineLocation.path,
                            line: inlineLocation.line,
                            side: 'RIGHT',
                            body: formatVerificationFailureReviewBody(
                                collect.headSha,
                                failure,
                                true,
                            ),
                        },
                    ],
                });
            } else {
                await client.postReview(collect.repo, collect.pr, collect.headSha, {
                    body: formatVerificationFailureReviewBody(collect.headSha, failure, false),
                });
            }
        }

        return {
            status: 'verification_failed_reported',
            repliedThreads,
            resolvedThreads: 0,
            bodyResolutionsPosted: 0,
            recheckDispatched: false,
            message: `Reported verification failure (${failure.check}) for PR #${collect.pr}.`,
        };
    }

    let pushedSha: string | undefined;

    if (fix.hasChanges) {
        try {
            pushedSha = dryRun
                ? '0000000000000000000000000000000000000000'
                : gitOps.commitAndPush({
                      repoRoot,
                      headRef: collect.headRef,
                      changedFiles: fix.changedFiles,
                      round: collect.round,
                      maxRounds: collect.maxRounds,
                      userName: gitUserName,
                      userEmail: gitUserEmail,
                      token,
                  });
        } catch (error) {
            const rawReason = error instanceof Error ? error.message : String(error);
            const sanitizedReason = sanitizeErrorOutput(rawReason, [token]);
            if (!dryRun) {
                await client.postIssueComment(
                    collect.repo,
                    collect.pr,
                    formatPushFailureComment(sanitizedReason, fix.changedFiles),
                );
            }
            return {
                status: 'push_failed',
                repliedThreads: 0,
                resolvedThreads: 0,
                bodyResolutionsPosted: 0,
                recheckDispatched: false,
                message: `Failed to push fix commit for PR #${collect.pr}: ${sanitizedReason}`,
            };
        }

        if (!dryRun) {
            await client.postIssueComment(
                collect.repo,
                collect.pr,
                formatPushSummaryComment(
                    collect.round,
                    collect.maxRounds,
                    pushedSha,
                    collect.repo,
                    collect.findings,
                    fix.outcomes,
                ),
            );
        }
    }

    let repliedThreads = 0;
    let resolvedThreads = 0;

    for (const finding of collect.findings) {
        if (finding.source !== 'thread' || !finding.threadId) continue;
        const outcome = outcomeById.get(finding.id) ?? fallbackOutcomeFor(finding.id);
        const replyBody = formatThreadReply(finding, outcome, collect.repo, pushedSha);
        if (!dryRun) {
            await client.replyToReviewThread(finding.threadId, replyBody);
        }
        repliedThreads += 1;

        if (shouldResolveThread(finding, outcome, pushedSha)) {
            if (!dryRun) {
                await client.resolveReviewThread(finding.threadId);
            }
            resolvedThreads += 1;
        }
    }

    let bodyResolutionsPosted = 0;
    const bodyComment = formatBodyResolutionComment(
        collect.findings,
        fix.outcomes,
        collect.repo,
        pushedSha,
    );
    if (bodyComment) {
        if (!dryRun) {
            await client.postIssueComment(collect.repo, collect.pr, bodyComment);
        }
        bodyResolutionsPosted = collect.findings.filter(
            (finding) => finding.source === 'body' && outcomeById.has(finding.id),
        ).length;
    }

    let recheckDispatched = false;
    if (!pushedSha && didClearBlockingWithoutPush(collect.findings, fix.outcomes, pushedSha)) {
        if (!dryRun) {
            await client.dispatchRiskPolicyRecheck(collect.repo, collect.baseRef, collect.pr);
        }
        recheckDispatched = true;
    }

    return {
        status: 'applied',
        ...(pushedSha ? { pushedSha } : {}),
        repliedThreads,
        resolvedThreads,
        bodyResolutionsPosted,
        recheckDispatched,
        message: pushedSha
            ? `Applied round ${collect.round}/${collect.maxRounds} commit ${pushedSha.slice(0, 7)} for PR #${collect.pr}.`
            : `Applied non-code resolutions for PR #${collect.pr}.`,
    };
}

function sanitizeGithubOutputValue(value: string): string {
    return value.replace(/[\r\n]/g, '');
}

function writeGithubOutput(path: string, result: CollectResult): void {
    const entries: Array<[string, string]> =
        result.status === 'ready'
            ? [
                  ['should_run', 'true'],
                  ['pr', String(result.pr)],
                  ['head_ref', result.headRef],
                  ['head_sha', result.headSha],
                  ['base_sha', result.baseSha],
              ]
            : [
                  ['should_run', 'false'],
                  ['pr', String(result.pr)],
              ];

    const content = entries
        .map(([key, value]) => `${key}=${sanitizeGithubOutputValue(value)}`)
        .join('\n');
    appendFileSync(path, `${content}\n`, 'utf8');
}

function parsePositiveInt(raw: string | undefined, flagName: string): number | undefined {
    if (raw === undefined) return undefined;
    const trimmed = raw.trim();
    if (!/^[1-9]\d*$/.test(trimmed)) {
        throw new Error(`Invalid ${flagName}: ${raw}\n${USAGE}`);
    }
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed)) {
        throw new Error(`Invalid ${flagName}: ${raw}\n${USAGE}`);
    }
    return parsed;
}

function parsePositiveNumber(raw: string | undefined, flagName: string): number | undefined {
    if (raw === undefined) return undefined;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error(`Invalid ${flagName}: ${raw}\n${USAGE}`);
    }
    return parsed;
}

function requireGitHubToken(): string {
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
        throw new Error('GITHUB_TOKEN is not set');
    }
    return token;
}

function writeJsonOutput(outPath: string | undefined, payload: unknown): void {
    const json = `${JSON.stringify(payload, null, 2)}\n`;
    if (outPath) {
        writeFileSync(outPath, json, 'utf8');
    } else {
        process.stdout.write(json);
    }
}

async function main(): Promise<void> {
    const { positionals, values } = parseArgs({
        allowPositionals: true,
        options: {
            repo: { type: 'string' },
            pr: { type: 'string' },
            'head-branch': { type: 'string' },
            'head-sha': { type: 'string' },
            'max-rounds': { type: 'string' },
            out: { type: 'string' },
            'github-output': { type: 'string' },
            model: { type: 'string' },
            'max-budget-usd': { type: 'string' },
            'dry-run': { type: 'boolean' },
            'git-user-name': { type: 'string' },
            'git-user-email': { type: 'string' },
        },
    });

    const [command, firstArg, secondArg] = positionals;

    if (command === 'collect') {
        const repo = values.repo;
        if (!repo || !repo.includes('/')) {
            throw new Error(`Invalid or missing --repo <owner/repo>\n${USAGE}`);
        }
        const pr = parsePositiveInt(values.pr, '--pr');
        const headBranch = values['head-branch'];
        const headSha = values['head-sha'];
        if (pr === undefined && (!headBranch || !headSha)) {
            throw new Error(`Missing --pr or (--head-branch and --head-sha)\n${USAGE}`);
        }
        const maxRounds = parsePositiveInt(values['max-rounds'], '--max-rounds');
        const api = createGitHubApi(requireGitHubToken());
        const result = await executeCollect(
            { repo, pr, headBranch, headSha, maxRounds },
            createCollectClient(api),
        );
        if (values['github-output']) {
            writeGithubOutput(values['github-output'], result);
        }
        writeJsonOutput(values.out, result);
        return;
    }

    if (command === 'fix') {
        if (!firstArg) {
            throw new Error(`Missing <collect-json>\n${USAGE}`);
        }
        const collect = JSON.parse(readFileSync(firstArg, 'utf8')) as CollectResult;
        if (collect.status !== 'ready') {
            console.error(`Skipping fix: ${collect.reason} (${collect.message})`);
            return;
        }
        const maxBudgetUsd = parsePositiveNumber(values['max-budget-usd'], '--max-budget-usd');
        const result = await runFixer(collect, {
            repoRoot: ROOT,
            ...(values.model ? { model: values.model } : {}),
            ...(maxBudgetUsd !== undefined ? { maxBudgetUsd } : {}),
        });
        writeJsonOutput(values.out, result);
        return;
    }

    if (command === 'apply') {
        if (!firstArg || !secondArg) {
            throw new Error(`Missing <collect-json> <fix-json>\n${USAGE}`);
        }
        const collect = JSON.parse(readFileSync(firstArg, 'utf8')) as CollectResult;
        if (collect.status !== 'ready') {
            console.error(`Skipping apply: ${collect.reason} (${collect.message})`);
            return;
        }
        const fix = JSON.parse(readFileSync(secondArg, 'utf8')) as FixResult;
        const token = requireGitHubToken();
        const api = createGitHubApi(token);
        const summary = await executeApply(collect, fix, {
            client: createApplyClient(api),
            repoRoot: ROOT,
            dryRun: values['dry-run'] ?? false,
            gitUserName: values['git-user-name'] ?? DEFAULT_GIT_USER_NAME,
            gitUserEmail: values['git-user-email'] ?? DEFAULT_GIT_USER_EMAIL,
            token,
        });
        writeJsonOutput(values.out, summary);
        return;
    }

    throw new Error(USAGE);
}

function isCliEntrypoint(): boolean {
    const argvPath = process.argv[1];
    if (!argvPath) return false;
    try {
        return realpathSync(resolve(argvPath)) === realpathSync(fileURLToPath(import.meta.url));
    } catch {
        return resolve(argvPath) === fileURLToPath(import.meta.url);
    }
}

if (isCliEntrypoint()) {
    main().catch((error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    });
}
