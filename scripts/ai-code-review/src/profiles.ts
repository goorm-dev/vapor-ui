import { ANGLES, type Angle, systemPrompt } from './angles';
import {
    CATEGORIES,
    DEFAULT_FORMAT,
    type ReviewFormat,
    SEVERITIES,
    type SeverityMeta,
    defaultFileRank,
} from './review';
import {
    SECURITY_ANGLES,
    SECURITY_CATEGORIES,
    SECURITY_SEVERITIES,
    securitySystemPrompt,
} from './security-angles';

export type { ReviewFormat, SeverityMeta };

export type ProfileId = 'code' | 'security';

export interface ReviewProfile extends ReviewFormat {
    id: ProfileId;
    categories: readonly string[];
    severities: readonly string[];
    severityCaps: Record<string, number>;
    maxFindings: number;
    guideFilename: string;
    fileRank?: (path: string | undefined) => number;
    angles: readonly Angle[];
    systemPrompt: (angle: Angle, guides: string) => string;
}

const SECURITY_CRITICAL_FILES = /^\.github\/|(^|\/)(package\.json|\.npmrc)$/;

function securityFileRank(path: string | undefined): number {
    if (path !== undefined && SECURITY_CRITICAL_FILES.test(path)) return -1;
    return defaultFileRank(path);
}

export const CODE_PROFILE: ReviewProfile = {
    id: 'code',
    ...DEFAULT_FORMAT,
    categories: CATEGORIES,
    severities: SEVERITIES,
    severityCaps: { nit: 5 },
    maxFindings: 10,
    guideFilename: 'REVIEW.md',
    angles: ANGLES,
    systemPrompt,
};

export const SECURITY_PROFILE: ReviewProfile = {
    id: 'security',
    header: '## AI 보안 리뷰',
    marker: 'ai-security-review:v1',
    notesMarker: 'ai-security-review:v1-notes',
    scenarioLabel: '공격 시나리오',
    severityMeta: {
        critical: { mark: '🔴', label: 'Critical' },
        high: { mark: '🟠', label: 'High' },
        medium: { mark: '🟡', label: 'Medium' },
    },
    categories: SECURITY_CATEGORIES,
    severities: SECURITY_SEVERITIES,
    severityCaps: {},
    maxFindings: 10,
    guideFilename: 'SECURITY_REVIEW.md',
    fileRank: securityFileRank,
    angles: SECURITY_ANGLES,
    systemPrompt: securitySystemPrompt,
};

export const PROFILES: Record<ProfileId, ReviewProfile> = {
    code: CODE_PROFILE,
    security: SECURITY_PROFILE,
};

export function parseProfile(value: string | undefined): ReviewProfile {
    if (value === undefined) return CODE_PROFILE;
    if (Object.hasOwn(PROFILES, value)) return PROFILES[value as ProfileId];
    throw new Error(
        `Unknown profile: ${value}. Valid profiles: ${Object.keys(PROFILES).join(', ')}`,
    );
}
