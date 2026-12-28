import {
    type ChangedFile,
    RISK_LABELS,
    type RiskPolicy,
    type RiskTier,
    evaluatePaths,
    isBotActor,
    normalizePath,
} from './rules';

export type ReviewState = 'APPROVED' | 'CHANGES_REQUESTED' | 'COMMENTED' | 'DISMISSED' | 'PENDING';

export interface ReviewEntry {
    author: string;
    isBot?: boolean;
    authorAssociation?: string;
    state: ReviewState;
    commitId: string;
    submittedAt: string;
}

export const REQUIRED_AI_REVIEW_CHECKS = ['AI Code Review', 'AI Security Review'] as const;
export const VISUAL_REGRESSION_PATH_PATTERNS = [
    /^packages\/core\/src\//,
    /^packages\/composites\/src\//,
    /^apps\/storybook\//,
] as const;
export const REQUIRED_VISUAL_REGRESSION_CHECKS = [
    'build-storybook',
    'test (firefox, firefox)',
    'test (safari, webkit)',
    'test (chrome, chromium)',
    'test (edge, chromium)',
] as const;
export const APPROVAL_GATE_STATUS_CONTEXT = 'Approval Policy Gate';

export type CommitStatusState = 'pending' | 'success' | 'failure' | 'error';

export interface CommitStatusPayload {
    state: CommitStatusState;
    context: string;
    description: string;
    targetUrl?: string;
}

export interface CheckRunSummary {
    name: string;
    status: string;
    conclusion: string | null;
}

export interface AiReviewFinding {
    profile: 'code' | 'security' | 'verification';
    severity: string;
    path: string;
    line: number;
    category: string;
    source: 'thread' | 'body';
    fp?: string;
}

export interface AiReviewResolution {
    fp: string;
    profile: 'code' | 'security';
    status: 'fixed' | 'dismissed';
    sha?: string;
}

export interface AiReviewStatus {
    checks: readonly CheckRunSummary[];
    unresolvedBlockingFindings: readonly AiReviewFinding[];
}

export interface GateInput {
    author: string;
    authorIsBot?: boolean;
    headSha: string;
    labels: readonly string[];
    changedFiles: readonly ChangedFile[];
    reviews: readonly ReviewEntry[];
    codeowners: ReadonlySet<string>;
    writePermissionUsers: ReadonlySet<string>;
    policy?: RiskPolicy;
    aiReview?: AiReviewStatus;
}

export type GateStatus = 'skipped-bot' | 'approved' | 'blocked';

export type EffectiveTierSource =
    | 'tier-0-label'
    | 'path-floor-override'
    | 'tier-1-label'
    | 'missing-label'
    | 'conflicting-labels';

export interface GateDecision {
    passed: boolean;
    status: GateStatus;
    tier: RiskTier | null;
    tierSource?: EffectiveTierSource;
    approvers: string[];
    blockingReviewers: string[];
    escalatedFiles: string[];
    failedAiChecks: string[];
    blockingAiFindings: AiReviewFinding[];
    reason: string;
}

const DECISIVE_STATES = new Set<ReviewState>(['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED']);
const PENDING_CHECK_STATUSES = new Set([
    'queued',
    'in_progress',
    'waiting',
    'pending',
    'requested',
]);
const MAX_FINDINGS_PREVIEW = 3;

export function requiresVisualRegression(changedFiles: readonly ChangedFile[]): boolean {
    for (const file of changedFiles) {
        const paths =
            file.previousFilename !== undefined
                ? [file.filename, file.previousFilename]
                : [file.filename];
        for (const rawPath of paths) {
            const normalized = normalizePath(rawPath);
            if (!normalized) continue;
            if (VISUAL_REGRESSION_PATH_PATTERNS.some((pattern) => pattern.test(normalized))) {
                return true;
            }
        }
    }
    return false;
}

export function getRequiredTier0Checks(changedFiles: readonly ChangedFile[]): string[] {
    return [
        ...REQUIRED_AI_REVIEW_CHECKS,
        ...(requiresVisualRegression(changedFiles) ? REQUIRED_VISUAL_REGRESSION_CHECKS : []),
    ];
}

export function isRecheckCommand(body: string): boolean {
    return /^\/recheck(?:\s|$)/.test(body.trim());
}

export function evaluateAiReviewChecks(
    checks: readonly CheckRunSummary[],
    requiredChecks: readonly string[] = REQUIRED_AI_REVIEW_CHECKS,
): string[] {
    const byName = new Map<string, CheckRunSummary>();
    for (const check of checks) {
        byName.set(check.name, check);
    }

    const failed: string[] = [];
    for (const name of requiredChecks) {
        const check = byName.get(name);
        if (!check) {
            failed.push(`${name} (missing)`);
        } else if (check.status !== 'completed') {
            failed.push(`${name} (${check.status})`);
        } else if (check.conclusion !== 'success') {
            failed.push(`${name} (${check.conclusion ?? 'unknown'})`);
        }
    }
    return failed;
}

export function shouldKeepWaitingForRequiredChecks(
    checks: readonly CheckRunSummary[],
    elapsedMs: number,
    startupGraceMs: number,
    requiredChecks: readonly string[] = REQUIRED_AI_REVIEW_CHECKS,
): boolean {
    const byName = new Map<string, CheckRunSummary>();
    for (const check of checks) {
        byName.set(check.name, check);
    }

    let hasPending = false;
    for (const name of requiredChecks) {
        const check = byName.get(name);
        if (!check) {
            if (elapsedMs < startupGraceMs) hasPending = true;
            continue;
        }
        if (check.status === 'completed' && check.conclusion !== 'success') {
            return false;
        }
        if (PENDING_CHECK_STATUSES.has(check.status) || check.status !== 'completed') {
            hasPending = true;
        }
    }
    return hasPending;
}

function formatBlockingFindingsPreview(findings: readonly AiReviewFinding[]): string {
    const preview = findings
        .slice(0, MAX_FINDINGS_PREVIEW)
        .map((finding) =>
            finding.path
                ? `${finding.profile}:${finding.severity}@${finding.path}:${finding.line}`
                : `${finding.profile}:${finding.severity}:${finding.category}`,
        )
        .join(', ');
    return findings.length > MAX_FINDINGS_PREVIEW
        ? `${preview}, +${findings.length - MAX_FINDINGS_PREVIEW} more`
        : preview;
}

function compareSubmittedAt(a: string, b: string): number {
    const timeA = Date.parse(a);
    const timeB = Date.parse(b);
    if (!Number.isNaN(timeA) && !Number.isNaN(timeB)) {
        return timeA - timeB;
    }
    return a.localeCompare(b);
}

export function getLatestDecisiveReviews(
    reviews: readonly ReviewEntry[],
    prAuthor: string,
): Map<string, ReviewEntry> {
    const prAuthorLower = prAuthor.trim().toLowerCase();
    const indexed = reviews.map((review, index) => ({ review, index }));
    indexed.sort((a, b) => {
        const cmp = compareSubmittedAt(a.review.submittedAt, b.review.submittedAt);
        return cmp !== 0 ? cmp : a.index - b.index;
    });

    const latest = new Map<string, ReviewEntry>();
    for (const { review } of indexed) {
        const reviewer = review.author.trim().toLowerCase();
        if (!reviewer || reviewer === prAuthorLower || isBotActor(review.author, review.isBot)) {
            continue;
        }
        if (DECISIVE_STATES.has(review.state)) {
            latest.set(reviewer, { ...review, author: reviewer });
        }
    }

    return latest;
}

export function evaluateGate(input: GateInput): GateDecision {
    if (isBotActor(input.author, input.authorIsBot)) {
        return {
            passed: true,
            status: 'skipped-bot',
            tier: null,
            approvers: [],
            blockingReviewers: [],
            escalatedFiles: [],
            failedAiChecks: [],
            blockingAiFindings: [],
            reason: `Bot PR by ${input.author}: bypassed approval policy gate`,
        };
    }

    const pathEval = evaluatePaths(input.changedFiles, input.policy);
    const escalatedFiles = pathEval.decision === 'tier-1' ? pathEval.escalatedFiles : [];

    const labelSet = new Set(input.labels.map((label) => label.trim().toLowerCase()));
    const hasTier0 = labelSet.has(RISK_LABELS[0]);
    const hasTier1 = labelSet.has(RISK_LABELS[1]);

    let tier: RiskTier;
    let tierSource: EffectiveTierSource;
    let tierReason: string;

    if (pathEval.decision !== 'tier-1' && hasTier0 && !hasTier1) {
        tier = 0;
        tierSource = 'tier-0-label';
        tierReason =
            pathEval.decision === 'tier-0'
                ? 'Tier 0 verified by path rules and risk: tier-0 label'
                : 'Tier 0 by risk: tier-0 label (unclassified paths, no Tier 1 path)';
    } else {
        tier = 1;
        if (hasTier0 && hasTier1) {
            tierSource = 'conflicting-labels';
            tierReason = 'Conflicting risk: tier-0 and risk: tier-1 labels (fail-closed to Tier 1)';
        } else if (pathEval.decision === 'tier-1' && hasTier0) {
            tierSource = 'path-floor-override';
            tierReason = `Path rules require Tier 1 (overriding risk: tier-0 label): ${pathEval.reason}`;
        } else if (hasTier1) {
            tierSource = 'tier-1-label';
            tierReason = 'PR labeled risk: tier-1';
        } else {
            tierSource = 'missing-label';
            tierReason = 'Missing risk label (fail-closed to Tier 1)';
        }
    }

    const codeowners = new Set([...input.codeowners].map((login) => login.trim().toLowerCase()));
    const writeUsers = new Set(
        [...input.writePermissionUsers].map((login) => login.trim().toLowerCase()),
    );

    const latestReviews = getLatestDecisiveReviews(input.reviews, input.author);
    const blockingReviewers: string[] = [];
    const approvers: string[] = [];

    for (const [reviewer, review] of latestReviews) {
        if (review.state === 'CHANGES_REQUESTED' && writeUsers.has(reviewer)) {
            blockingReviewers.push(reviewer);
        } else if (
            review.state === 'APPROVED' &&
            codeowners.has(reviewer) &&
            review.commitId === input.headSha
        ) {
            approvers.push(reviewer);
        }
    }

    if (blockingReviewers.length > 0) {
        return {
            passed: false,
            status: 'blocked',
            tier,
            tierSource,
            approvers,
            blockingReviewers,
            escalatedFiles,
            failedAiChecks: [],
            blockingAiFindings: [],
            reason: `Blocked by changes requested from write+ reviewer(s): ${blockingReviewers.join(', ')}`,
        };
    }

    const shortSha = input.headSha.slice(0, 7);

    if (tier === 0) {
        if (approvers.length >= 1) {
            return {
                passed: true,
                status: 'approved',
                tier: 0,
                tierSource,
                approvers,
                blockingReviewers: [],
                escalatedFiles: [],
                failedAiChecks: [],
                blockingAiFindings: [],
                reason: `Approved for Tier 0 at ${shortSha} by CODEOWNERS: ${approvers.join(', ')}`,
            };
        }

        if (!input.aiReview) {
            return {
                passed: false,
                status: 'blocked',
                tier: 0,
                tierSource,
                approvers: [],
                blockingReviewers: [],
                escalatedFiles: [],
                failedAiChecks: ['AI review status unavailable'],
                blockingAiFindings: [],
                reason: `Tier 0 auto-approval blocked: AI review status unavailable; re-run gate or obtain CODEOWNERS approval at ${shortSha}`,
            };
        }

        const requiredChecks = getRequiredTier0Checks(input.changedFiles);
        const failedAiChecks = evaluateAiReviewChecks(input.aiReview.checks, requiredChecks);
        const blockingAiFindings = [...input.aiReview.unresolvedBlockingFindings];

        if (failedAiChecks.length > 0 || blockingAiFindings.length > 0) {
            const parts: string[] = [];
            if (failedAiChecks.length > 0) {
                parts.push(`required check(s) not passed (${failedAiChecks.join(', ')})`);
            }
            if (blockingAiFindings.length > 0) {
                parts.push(
                    `${blockingAiFindings.length} unresolved blocking AI finding(s) [${formatBlockingFindingsPreview(blockingAiFindings)}]`,
                );
            }
            // Verification failures clear only on a new head; /recheck on the same SHA reads the same marker.
            const actionHint = blockingAiFindings.some(({ profile }) => profile === 'verification')
                ? `Push a fix, or obtain CODEOWNERS approval at ${shortSha}`
                : blockingAiFindings.length > 0
                  ? `Resolve findings then comment /recheck, or obtain CODEOWNERS approval at ${shortSha}`
                  : `Re-run checks or obtain CODEOWNERS approval at ${shortSha}`;
            return {
                passed: false,
                status: 'blocked',
                tier: 0,
                tierSource,
                approvers: [],
                blockingReviewers: [],
                escalatedFiles: [],
                failedAiChecks,
                blockingAiFindings,
                reason: `Tier 0 auto-approval blocked: ${parts.join('; ')}. ${actionHint}`,
            };
        }

        const passedChecksLabel = requiresVisualRegression(input.changedFiles)
            ? 'AI Code Review, AI Security Review, and Visual Regression passed with 0 blocking findings'
            : 'AI Code Review and AI Security Review passed with 0 blocking findings';

        return {
            passed: true,
            status: 'approved',
            tier: 0,
            tierSource,
            approvers: [],
            blockingReviewers: [],
            escalatedFiles: [],
            failedAiChecks: [],
            blockingAiFindings: [],
            reason: `${tierReason} (${passedChecksLabel})`,
        };
    }

    if (approvers.length >= 1) {
        return {
            passed: true,
            status: 'approved',
            tier: 1,
            tierSource,
            approvers,
            blockingReviewers: [],
            escalatedFiles,
            failedAiChecks: [],
            blockingAiFindings: [],
            reason: `Approved for Tier 1 at ${shortSha} by CODEOWNERS: ${approvers.join(', ')}`,
        };
    }

    return {
        passed: false,
        status: 'blocked',
        tier: 1,
        tierSource,
        approvers: [],
        blockingReviewers: [],
        escalatedFiles,
        failedAiChecks: [],
        blockingAiFindings: [],
        reason: `Tier 1 PR requires at least 1 CODEOWNERS approval on HEAD (${shortSha}). ${tierReason}`,
    };
}

export function toGateCommitStatus(
    decision: GateDecision,
    options: { context?: string; targetUrl?: string } = {},
): CommitStatusPayload {
    return {
        state: decision.passed ? 'success' : 'pending',
        context: options.context ?? APPROVAL_GATE_STATUS_CONTEXT,
        description: decision.reason,
        ...(options.targetUrl ? { targetUrl: options.targetUrl } : {}),
    };
}
