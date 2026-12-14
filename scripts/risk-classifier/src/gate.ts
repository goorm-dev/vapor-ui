import {
    type ChangedFile,
    RISK_LABELS,
    type RiskPolicy,
    type RiskTier,
    evaluatePaths,
    isBotActor,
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
    reason: string;
}

const DECISIVE_STATES = new Set<ReviewState>(['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED']);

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
        tierReason = 'Tier 0 verified by path rules and risk: tier-0 label';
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
            reason: `Blocked by changes requested from write+ reviewer(s): ${blockingReviewers.join(', ')}`,
        };
    }

    if (tier === 0) {
        return {
            passed: true,
            status: 'approved',
            tier: 0,
            tierSource,
            approvers,
            blockingReviewers: [],
            escalatedFiles: [],
            reason: tierReason,
        };
    }

    const shortSha = input.headSha.slice(0, 7);
    if (approvers.length >= 1) {
        return {
            passed: true,
            status: 'approved',
            tier: 1,
            tierSource,
            approvers,
            blockingReviewers: [],
            escalatedFiles,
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
        reason: `Tier 1 PR requires at least 1 CODEOWNERS approval on HEAD (${shortSha}). ${tierReason}`,
    };
}
