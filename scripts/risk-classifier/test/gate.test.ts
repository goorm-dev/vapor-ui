import { describe, expect, it } from 'vitest';

import {
    APPROVAL_GATE_STATUS_CONTEXT,
    type AiReviewStatus,
    type CheckRunSummary,
    type GateInput,
    REQUIRED_AI_REVIEW_CHECKS,
    REQUIRED_VISUAL_REGRESSION_CHECKS,
    evaluateAiReviewChecks,
    evaluateGate,
    getLatestDecisiveReviews,
    getRequiredTier0Checks,
    isRecheckCommand,
    requiresVisualRegression,
    shouldKeepWaitingForRequiredChecks,
    toGateCommitStatus,
} from '../src/gate';

const HEAD_SHA = '1111111111111111111111111111111111111111';
const OLD_SHA = '0000000000000000000000000000000000000000';
const CODEOWNERS = new Set(['zerochoi2781', 'maxlee-dev', 'noahchoii']);

function cleanAiReview(overrides: Partial<AiReviewStatus> = {}): AiReviewStatus {
    return {
        checks: [
            { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
            { name: 'AI Security Review', status: 'completed', conclusion: 'success' },
        ],
        unresolvedBlockingFindings: [],
        ...overrides,
    };
}

function cleanVisualRegressionChecks(): CheckRunSummary[] {
    return REQUIRED_VISUAL_REGRESSION_CHECKS.map((name) => ({
        name,
        status: 'completed',
        conclusion: 'success',
    }));
}

function baseInput(overrides: Partial<GateInput> = {}): GateInput {
    return {
        author: 'contributor',
        authorIsBot: false,
        headSha: HEAD_SHA,
        labels: ['risk: tier-0'],
        changedFiles: [{ filename: 'docs/guide.md' }],
        reviews: [],
        codeowners: CODEOWNERS,
        writePermissionUsers: new Set(['zerochoi2781', 'maintainer']),
        aiReview: cleanAiReview(),
        ...overrides,
    };
}

describe('getLatestDecisiveReviews', () => {
    it('ignores PR author and bots, sorts chronologically, and preserves state across COMMENTED/PENDING', () => {
        const latest = getLatestDecisiveReviews(
            [
                {
                    author: 'ZeroChoi2781',
                    state: 'COMMENTED',
                    commitId: HEAD_SHA,
                    submittedAt: '2026-01-02T00:00:00Z',
                },
                {
                    author: 'ZeroChoi2781',
                    state: 'APPROVED',
                    commitId: HEAD_SHA,
                    submittedAt: '2026-01-01T00:00:00Z',
                },
                {
                    author: 'contributor',
                    state: 'APPROVED',
                    commitId: HEAD_SHA,
                    submittedAt: '2026-01-01T00:00:00Z',
                },
                {
                    author: 'vapor-ui',
                    state: 'APPROVED',
                    commitId: HEAD_SHA,
                    submittedAt: '2026-01-01T00:00:00Z',
                },
                {
                    author: 'some-bot',
                    isBot: true,
                    state: 'CHANGES_REQUESTED',
                    commitId: HEAD_SHA,
                    submittedAt: '2026-01-01T00:00:00Z',
                },
            ],
            'Contributor',
        );

        expect([...latest.keys()]).toEqual(['zerochoi2781']);
        expect(latest.get('zerochoi2781')?.state).toBe('APPROVED');
    });
});

describe('evaluateGate', () => {
    it('skips approval policy for bot PRs', () => {
        const botByFlag = evaluateGate(
            baseInput({ author: 'renovate[bot]', authorIsBot: true, labels: [] }),
        );
        expect(botByFlag.passed).toBe(true);
        expect(botByFlag.status).toBe('skipped-bot');

        const botByHandle = evaluateGate(
            baseInput({ author: 'Vapor-UI', authorIsBot: false, labels: [] }),
        );
        expect(botByHandle.passed).toBe(true);
        expect(botByHandle.status).toBe('skipped-bot');
    });

    it('approves Tier 0 PRs with valid path floor and risk: tier-0 label without human approval', () => {
        const decision = evaluateGate(baseInput());
        expect(decision.passed).toBe(true);
        expect(decision.status).toBe('approved');
        expect(decision.tier).toBe(0);
        expect(decision.tierSource).toBe('tier-0-label');
    });

    it('approves LLM-classified unclassified paths when labeled risk: tier-0 and blocks if unlabeled', () => {
        const approved = evaluateGate(
            baseInput({
                labels: ['risk: tier-0'],
                changedFiles: [{ filename: '.github/PULL_REQUEST_TEMPLATE.md' }],
            }),
        );
        expect(approved.passed).toBe(true);
        expect(approved.tier).toBe(0);

        const unlabeled = evaluateGate(
            baseInput({
                labels: [],
                changedFiles: [{ filename: '.github/PULL_REQUEST_TEMPLATE.md' }],
            }),
        );
        expect(unlabeled.passed).toBe(false);
        expect(unlabeled.tier).toBe(1);
        expect(unlabeled.tierSource).toBe('missing-label');
    });

    it('blocks tampered risk: tier-0 label when changed paths require Tier 1', () => {
        const decision = evaluateGate(
            baseInput({
                labels: ['risk: tier-0'],
                changedFiles: [{ filename: 'packages/core/src/index.ts' }],
            }),
        );
        expect(decision.passed).toBe(false);
        expect(decision.status).toBe('blocked');
        expect(decision.tier).toBe(1);
        expect(decision.tierSource).toBe('path-floor-override');
        expect(decision.escalatedFiles).toEqual(['packages/core/src/index.ts']);
    });

    it('fails closed to Tier 1 when risk label is missing or conflicting', () => {
        const missing = evaluateGate(baseInput({ labels: [] }));
        expect(missing.passed).toBe(false);
        expect(missing.tier).toBe(1);
        expect(missing.tierSource).toBe('missing-label');

        const conflicting = evaluateGate(baseInput({ labels: ['risk: tier-0', 'risk: tier-1'] }));
        expect(conflicting.passed).toBe(false);
        expect(conflicting.tier).toBe(1);
        expect(conflicting.tierSource).toBe('conflicting-labels');
    });

    it('approves Tier 1 PR with CODEOWNERS approval on current HEAD', () => {
        const decision = evaluateGate(
            baseInput({
                labels: ['risk: tier-1'],
                changedFiles: [{ filename: 'packages/core/src/button.tsx' }],
                reviews: [
                    {
                        author: 'MaxLee-dev',
                        state: 'APPROVED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                ],
            }),
        );
        expect(decision.passed).toBe(true);
        expect(decision.status).toBe('approved');
        expect(decision.tier).toBe(1);
        expect(decision.approvers).toEqual(['maxlee-dev']);
    });

    it('rejects stale CODEOWNERS approval on an older commit SHA', () => {
        const decision = evaluateGate(
            baseInput({
                labels: ['risk: tier-1'],
                changedFiles: [{ filename: 'packages/core/src/button.tsx' }],
                reviews: [
                    {
                        author: 'MaxLee-dev',
                        state: 'APPROVED',
                        commitId: OLD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                ],
            }),
        );
        expect(decision.passed).toBe(false);
        expect(decision.approvers).toEqual([]);
    });

    it('rejects approval from non-CODEOWNER and PR author self-approval', () => {
        const decision = evaluateGate(
            baseInput({
                author: 'ZeroChoi2781',
                labels: ['risk: tier-1'],
                changedFiles: [{ filename: 'packages/core/src/button.tsx' }],
                reviews: [
                    {
                        author: 'ZeroChoi2781',
                        state: 'APPROVED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                    {
                        author: 'external-user',
                        state: 'APPROVED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T11:00:00Z',
                    },
                ],
            }),
        );
        expect(decision.passed).toBe(false);
        expect(decision.approvers).toEqual([]);
    });

    it('blocks BOTH Tier 0 and Tier 1 on write+ CHANGES_REQUESTED regardless of commitId', () => {
        const tier0Blocked = evaluateGate(
            baseInput({
                labels: ['risk: tier-0'],
                reviews: [
                    {
                        author: 'maintainer',
                        state: 'CHANGES_REQUESTED',
                        commitId: OLD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                    {
                        author: 'maintainer',
                        state: 'COMMENTED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T12:00:00Z',
                    },
                ],
            }),
        );
        expect(tier0Blocked.passed).toBe(false);
        expect(tier0Blocked.tier).toBe(0);
        expect(tier0Blocked.blockingReviewers).toEqual(['maintainer']);

        const tier1Blocked = evaluateGate(
            baseInput({
                labels: ['risk: tier-1'],
                changedFiles: [{ filename: 'packages/core/src/button.tsx' }],
                reviews: [
                    {
                        author: 'MaxLee-dev',
                        state: 'APPROVED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                    {
                        author: 'maintainer',
                        state: 'CHANGES_REQUESTED',
                        commitId: OLD_SHA,
                        submittedAt: '2026-01-01T11:00:00Z',
                    },
                ],
            }),
        );
        expect(tier1Blocked.passed).toBe(false);
        expect(tier1Blocked.blockingReviewers).toEqual(['maintainer']);
    });

    it('does not block on CHANGES_REQUESTED from users without write+ permission', () => {
        const decision = evaluateGate(
            baseInput({
                labels: ['risk: tier-0'],
                reviews: [
                    {
                        author: 'drive-by-user',
                        state: 'CHANGES_REQUESTED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                ],
            }),
        );
        expect(decision.passed).toBe(true);
        expect(decision.blockingReviewers).toEqual([]);
    });

    it('clears CHANGES_REQUESTED when dismissed or superseded by APPROVED', () => {
        const dismissed = evaluateGate(
            baseInput({
                labels: ['risk: tier-0'],
                reviews: [
                    {
                        author: 'maintainer',
                        state: 'CHANGES_REQUESTED',
                        commitId: OLD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                    {
                        author: 'maintainer',
                        state: 'DISMISSED',
                        commitId: OLD_SHA,
                        submittedAt: '2026-01-01T12:00:00Z',
                    },
                ],
            }),
        );
        expect(dismissed.passed).toBe(true);

        const reapproved = evaluateGate(
            baseInput({
                labels: ['risk: tier-1'],
                changedFiles: [{ filename: 'packages/core/src/button.tsx' }],
                reviews: [
                    {
                        author: 'ZeroChoi2781',
                        state: 'CHANGES_REQUESTED',
                        commitId: OLD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                    {
                        author: 'ZeroChoi2781',
                        state: 'APPROVED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T12:00:00Z',
                    },
                ],
            }),
        );
        expect(reapproved.passed).toBe(true);
        expect(reapproved.approvers).toEqual(['zerochoi2781']);
    });

    it('fails closed on Tier 0 when aiReview status is unavailable', () => {
        const decision = evaluateGate(baseInput({ aiReview: undefined }));
        expect(decision.passed).toBe(false);
        expect(decision.status).toBe('blocked');
        expect(decision.tier).toBe(0);
        expect(decision.failedAiChecks).toEqual(['AI review status unavailable']);
    });

    it('blocks Tier 0 when AI Code Review or AI Security Review is missing, pending, failed, or skipped', () => {
        const missing = evaluateGate(
            baseInput({
                aiReview: cleanAiReview({
                    checks: [
                        { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
                    ],
                }),
            }),
        );
        expect(missing.passed).toBe(false);
        expect(missing.failedAiChecks).toEqual(['AI Security Review (missing)']);

        const failedAndSkipped = evaluateGate(
            baseInput({
                aiReview: cleanAiReview({
                    checks: [
                        { name: 'AI Code Review', status: 'completed', conclusion: 'failure' },
                        { name: 'AI Security Review', status: 'completed', conclusion: 'skipped' },
                    ],
                }),
            }),
        );
        expect(failedAndSkipped.passed).toBe(false);
        expect(failedAndSkipped.failedAiChecks).toEqual([
            'AI Code Review (failure)',
            'AI Security Review (skipped)',
        ]);
    });

    it('blocks Tier 0 when unresolved blocking AI code or security findings exist', () => {
        const decision = evaluateGate(
            baseInput({
                aiReview: cleanAiReview({
                    unresolvedBlockingFindings: [
                        {
                            profile: 'code',
                            severity: 'important',
                            path: 'docs/guide.md',
                            line: 12,
                            category: '버그',
                            source: 'thread',
                        },
                        {
                            profile: 'security',
                            severity: 'high',
                            path: 'apps/website/src/a.tsx',
                            line: 8,
                            category: 'XSS/주입',
                            source: 'body',
                        },
                    ],
                }),
            }),
        );
        expect(decision.passed).toBe(false);
        expect(decision.status).toBe('blocked');
        expect(decision.tier).toBe(0);
        expect(decision.blockingAiFindings).toHaveLength(2);
        expect(decision.reason).toContain('2 unresolved blocking AI finding(s)');
        expect(decision.reason).toContain('/recheck');
    });

    it('blocks Tier 0 on verification failure findings and formats findings without a file path cleanly', () => {
        const decision = evaluateGate(
            baseInput({
                aiReview: cleanAiReview({
                    unresolvedBlockingFindings: [
                        {
                            profile: 'verification',
                            severity: 'important',
                            path: '',
                            line: 0,
                            category: 'typecheck',
                            source: 'body',
                        },
                    ],
                }),
            }),
        );
        expect(decision.passed).toBe(false);
        expect(decision.reason).toContain('verification:important:typecheck');
        expect(decision.reason).toContain('Push a fix');
        expect(decision.reason).not.toContain('/recheck');
    });

    it('requires all 5 Visual Regression checks for Tier 0 PRs touching Storybook or package src paths', () => {
        const docsOnly = evaluateGate(
            baseInput({
                changedFiles: [{ filename: 'docs/guide.md' }],
                aiReview: cleanAiReview(),
            }),
        );
        expect(docsOnly.passed).toBe(true);

        const missingVrt = evaluateGate(
            baseInput({
                changedFiles: [{ filename: 'apps/storybook/__tests__/screenshots/button.png' }],
                aiReview: cleanAiReview(),
            }),
        );
        expect(missingVrt.passed).toBe(false);
        expect(missingVrt.failedAiChecks).toEqual([
            'build-storybook (missing)',
            'test (firefox, firefox) (missing)',
            'test (safari, webkit) (missing)',
            'test (chrome, chromium) (missing)',
            'test (edge, chromium) (missing)',
        ]);

        const failedShard = evaluateGate(
            baseInput({
                changedFiles: [{ filename: 'apps/storybook/src/foo.ts' }],
                aiReview: cleanAiReview({
                    checks: [
                        ...cleanAiReview().checks,
                        ...cleanVisualRegressionChecks().map((check) =>
                            check.name === 'test (safari, webkit)'
                                ? { ...check, conclusion: 'failure' }
                                : check,
                        ),
                    ],
                }),
            }),
        );
        expect(failedShard.passed).toBe(false);
        expect(failedShard.failedAiChecks).toEqual(['test (safari, webkit) (failure)']);

        const allPassed = evaluateGate(
            baseInput({
                changedFiles: [{ filename: 'apps/storybook/__tests__/screenshots/button.png' }],
                aiReview: cleanAiReview({
                    checks: [...cleanAiReview().checks, ...cleanVisualRegressionChecks()],
                }),
            }),
        );
        expect(allPassed.passed).toBe(true);
        expect(allPassed.status).toBe('approved');
        expect(allPassed.reason).toContain('Visual Regression');
    });

    it('allows Tier 0 with CODEOWNERS approval on HEAD even when AI review checks or findings block auto-approval', () => {
        const decision = evaluateGate(
            baseInput({
                aiReview: cleanAiReview({
                    checks: [
                        { name: 'AI Code Review', status: 'completed', conclusion: 'failure' },
                    ],
                    unresolvedBlockingFindings: [
                        {
                            profile: 'code',
                            severity: 'important',
                            path: 'docs/guide.md',
                            line: 12,
                            category: '버그',
                            source: 'body',
                        },
                    ],
                }),
                reviews: [
                    {
                        author: 'MaxLee-dev',
                        state: 'APPROVED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                ],
            }),
        );
        expect(decision.passed).toBe(true);
        expect(decision.status).toBe('approved');
        expect(decision.tier).toBe(0);
        expect(decision.approvers).toEqual(['maxlee-dev']);
    });
});

describe('AI review check helpers', () => {
    it('evaluates required AI review check runs', () => {
        expect(
            evaluateAiReviewChecks([
                { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
                { name: 'AI Security Review', status: 'in_progress', conclusion: null },
            ]),
        ).toEqual(['AI Security Review (in_progress)']);
    });

    it('tracks pending AI review checks with startup grace and fail-fast on non-success', () => {
        expect(shouldKeepWaitingForRequiredChecks([], 10_000, 60_000)).toBe(true);
        expect(shouldKeepWaitingForRequiredChecks([], 60_000, 60_000)).toBe(false);
        expect(
            shouldKeepWaitingForRequiredChecks(
                [
                    { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
                    { name: 'AI Security Review', status: 'in_progress', conclusion: null },
                ],
                70_000,
                60_000,
            ),
        ).toBe(true);
        expect(
            shouldKeepWaitingForRequiredChecks(
                [
                    { name: 'AI Code Review', status: 'completed', conclusion: 'failure' },
                    { name: 'AI Security Review', status: 'in_progress', conclusion: null },
                ],
                10_000,
                60_000,
            ),
        ).toBe(false);
        expect(
            shouldKeepWaitingForRequiredChecks(
                [
                    { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
                    { name: 'AI Security Review', status: 'completed', conclusion: 'success' },
                ],
                10_000,
                60_000,
            ),
        ).toBe(false);
    });

    it('tracks pending Visual Regression checks and fails fast when a shard fails', () => {
        const required = getRequiredTier0Checks([{ filename: 'apps/storybook/src/foo.ts' }]);

        expect(
            shouldKeepWaitingForRequiredChecks(
                [
                    { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
                    { name: 'AI Security Review', status: 'completed', conclusion: 'success' },
                    { name: 'build-storybook', status: 'completed', conclusion: 'success' },
                    { name: 'test (firefox, firefox)', status: 'completed', conclusion: 'success' },
                    { name: 'test (safari, webkit)', status: 'in_progress', conclusion: null },
                    { name: 'test (chrome, chromium)', status: 'queued', conclusion: null },
                    { name: 'test (edge, chromium)', status: 'completed', conclusion: 'success' },
                ],
                120_000,
                60_000,
                required,
            ),
        ).toBe(true);

        expect(
            shouldKeepWaitingForRequiredChecks(
                [
                    { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
                    { name: 'AI Security Review', status: 'completed', conclusion: 'success' },
                    { name: 'build-storybook', status: 'completed', conclusion: 'success' },
                    { name: 'test (firefox, firefox)', status: 'completed', conclusion: 'failure' },
                    { name: 'test (safari, webkit)', status: 'in_progress', conclusion: null },
                ],
                10_000,
                60_000,
                required,
            ),
        ).toBe(false);
    });
});

describe('requiresVisualRegression and getRequiredTier0Checks', () => {
    it('matches test-regressions.yml path rules including renames and ignores non-matching paths', () => {
        expect(requiresVisualRegression([{ filename: 'docs/guide.md' }])).toBe(false);
        expect(requiresVisualRegression([{ filename: 'packages/core/package.json' }])).toBe(false);
        expect(requiresVisualRegression([{ filename: 'apps/storybook-other/a.ts' }])).toBe(false);
        expect(requiresVisualRegression([{ filename: '../apps/storybook/a.ts' }])).toBe(false);
        expect(requiresVisualRegression([])).toBe(false);

        expect(requiresVisualRegression([{ filename: 'packages/core/src/button.tsx' }])).toBe(true);
        expect(
            requiresVisualRegression([{ filename: 'packages/composites/src/dialog/index.tsx' }]),
        ).toBe(true);
        expect(requiresVisualRegression([{ filename: './apps/storybook/__tests__/a.png' }])).toBe(
            true,
        );
        expect(
            requiresVisualRegression([
                { filename: 'docs/moved.md', previousFilename: 'apps/storybook/old.md' },
            ]),
        ).toBe(true);

        expect(getRequiredTier0Checks([{ filename: 'docs/guide.md' }])).toEqual([
            ...REQUIRED_AI_REVIEW_CHECKS,
        ]);
        expect(getRequiredTier0Checks([{ filename: 'apps/storybook/src/foo.ts' }])).toEqual([
            ...REQUIRED_AI_REVIEW_CHECKS,
            ...REQUIRED_VISUAL_REGRESSION_CHECKS,
        ]);
    });
});

describe('isRecheckCommand', () => {
    it('accepts /recheck with optional trailing whitespace or arguments and rejects non-command inputs', () => {
        expect(isRecheckCommand('/recheck')).toBe(true);
        expect(isRecheckCommand('/recheck please')).toBe(true);
        expect(isRecheckCommand('/recheck\nreason')).toBe(true);
        expect(isRecheckCommand('  /recheck\r\nmore  ')).toBe(true);

        expect(isRecheckCommand('/recheck-all')).toBe(false);
        expect(isRecheckCommand('/recheck2')).toBe(false);
        expect(isRecheckCommand('/recheck한글')).toBe(false);
        expect(isRecheckCommand('please /recheck')).toBe(false);
        expect(isRecheckCommand('/RECHECK')).toBe(false);
        expect(isRecheckCommand('')).toBe(false);
        expect(isRecheckCommand('   \n\t  ')).toBe(false);
    });
});

describe('toGateCommitStatus', () => {
    it('maps passed decisions (approved and skipped-bot) to commit status success', () => {
        const approved = evaluateGate(baseInput());
        expect(toGateCommitStatus(approved)).toEqual({
            state: 'success',
            context: APPROVAL_GATE_STATUS_CONTEXT,
            description: approved.reason,
        });

        const skippedBot = evaluateGate(
            baseInput({ author: 'renovate[bot]', authorIsBot: true, labels: [] }),
        );
        expect(
            toGateCommitStatus(skippedBot, {
                context: 'Custom Gate',
                targetUrl: 'https://github.com/org/repo/actions/runs/123',
            }),
        ).toEqual({
            state: 'success',
            context: 'Custom Gate',
            description: skippedBot.reason,
            targetUrl: 'https://github.com/org/repo/actions/runs/123',
        });
    });

    it('maps blocked decisions (Tier 1 awaiting approval, AI review findings, changes requested) to pending instead of failure', () => {
        const tier1Waiting = evaluateGate(
            baseInput({
                labels: ['risk: tier-1'],
                changedFiles: [{ filename: 'packages/core/src/button.tsx' }],
            }),
        );
        expect(toGateCommitStatus(tier1Waiting)).toEqual({
            state: 'pending',
            context: APPROVAL_GATE_STATUS_CONTEXT,
            description: tier1Waiting.reason,
        });

        const changesRequested = evaluateGate(
            baseInput({
                reviews: [
                    {
                        author: 'maintainer',
                        state: 'CHANGES_REQUESTED',
                        commitId: HEAD_SHA,
                        submittedAt: '2026-01-01T10:00:00Z',
                    },
                ],
            }),
        );
        expect(toGateCommitStatus(changesRequested).state).toBe('pending');
    });
});
