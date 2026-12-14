import { describe, expect, it } from 'vitest';

import { type GateInput, evaluateGate, getLatestDecisiveReviews } from '../src/gate';

const HEAD_SHA = '1111111111111111111111111111111111111111';
const OLD_SHA = '0000000000000000000000000000000000000000';
const CODEOWNERS = new Set(['zerochoi2781', 'maxlee-dev', 'noahchoii']);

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
                changedFiles: [{ filename: 'packages/core/src/button.tsx' }],
            }),
        );
        expect(decision.passed).toBe(false);
        expect(decision.status).toBe('blocked');
        expect(decision.tier).toBe(1);
        expect(decision.tierSource).toBe('path-floor-override');
        expect(decision.escalatedFiles).toEqual(['packages/core/src/button.tsx']);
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
});
