export type FindingProfile = 'code' | 'security';
export type FindingSource = 'thread' | 'body';
export type FindingAction = 'fixed' | 'not_applicable' | 'needs_human';

export const OPT_OUT_LABEL = 'no-ai-fix';
export const OPT_OUT_BODY_MARKER = '<!-- ai-review-fix-disable -->';
export const FIX_ROUND_TRAILER = 'AI-Review-Fix-Round';
export const DEFAULT_MAX_ROUNDS = 2;
export const REQUIRED_REVIEW_CHECKS = ['AI Code Review', 'AI Security Review'] as const;

export interface ReviewFinding {
    id: string;
    profile: FindingProfile;
    source: FindingSource;
    fp: string;
    severity: string;
    category: string;
    path: string;
    line: number;
    body: string;
    threadId?: string;
}

export type CollectSkipReason =
    | 'draft'
    | 'closed'
    | 'bot-author'
    | 'fork'
    | 'opt-out-label'
    | 'opt-out-body'
    | 'reviews-pending'
    | 'round-limit'
    | 'no-findings';

export type CollectResult =
    | {
          status: 'skip';
          reason: CollectSkipReason;
          message: string;
          pr: number;
          headSha?: string;
          round?: number;
          escalated?: boolean;
      }
    | {
          status: 'ready';
          repo: string;
          pr: number;
          headRef: string;
          headSha: string;
          baseRef: string;
          baseSha: string;
          round: number;
          maxRounds: number;
          findings: ReviewFinding[];
      };

export interface FindingOutcome {
    id: string;
    action: FindingAction;
    summary: string;
    evidence?: string;
    filesChanged: string[];
}

export interface VerificationFailure {
    check: string;
    command: string;
    output: string;
    path?: string;
    line?: number;
}

export interface FixResult {
    status: 'completed' | 'verification_failed';
    headSha: string;
    round: number;
    hasChanges: boolean;
    changedFiles: string[];
    outcomes: FindingOutcome[];
    verificationFailure?: VerificationFailure;
    costUsd: number;
}

export interface ResolutionMarkerPayload {
    fp: string;
    profile: FindingProfile;
    status: 'fixed' | 'dismissed';
    sha?: string;
}

export interface VerificationFailureMarkerPayload {
    sha: string;
    check: string;
    severity: 'important';
    path?: string;
    line?: number;
}

export interface ApplySummary {
    status: 'applied' | 'verification_failed_reported' | 'stale_head' | 'push_failed';
    pushedSha?: string;
    repliedThreads: number;
    resolvedThreads: number;
    bodyResolutionsPosted: number;
    recheckDispatched: boolean;
    message: string;
}
