import { realpathSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

import type { RawIssueComment, RawReview, RawReviewThread } from './github';
import {
    FIX_ROUND_TRAILER,
    type FindingOutcome,
    type FindingProfile,
    OPT_OUT_BODY_MARKER,
    OPT_OUT_LABEL,
    REQUIRED_REVIEW_CHECKS,
    type ResolutionMarkerPayload,
    type ReviewFinding,
    type VerificationFailure,
    type VerificationFailureMarkerPayload,
} from './types';

const BOT_HANDLES = new Set(['vapor-ui']);
const COMMIT_SHA_RE = /^[0-9a-f]{40}$/i;
const FIX_ROUND_LINE_RE = new RegExp(`^${FIX_ROUND_TRAILER}:\\s*[1-9]\\d*\\s*$`, 'm');
const ESCALATION_MARKER_LINE_RE = /^\s*<!-- ai-review-fix-escalation:v1 (\{.*\}) -->\s*$/;
const MARKER_LINE_RE = /^\s*<!-- (ai-code-review:v2|ai-security-review:v1) (\{.*\}) -->\s*$/;
const RESOLUTION_MARKER_LINE_RE = /^\s*<!-- ai-review-resolution:v1 (\{.*\}) -->\s*$/;
const VERIFICATION_FAILURE_MARKER_LINE_RE = /^\s*<!-- ai-verification-failure:v1 (\{.*\}) -->\s*$/;
const HEADING_SEVERITY_RE = /(?:^|-\s+)(?:🔴|🟠|🟡|⚪)\s+\*\*([A-Za-z]+)\s+·/;
const SECURITY_REVIEW_MARKER = 'ai-security-review:v1';

const MAX_VERIFICATION_OUTPUT_CHARS = 1500;

export function isBotActor(login: string, isBot = false): boolean {
    if (isBot) return true;
    const normalized = login.trim().toLowerCase();
    return BOT_HANDLES.has(normalized) || normalized.endsWith('[bot]');
}

export function hasOptOutLabel(labels: readonly string[]): boolean {
    const target = OPT_OUT_LABEL.toLowerCase();
    return labels.some((label) => label.trim().toLowerCase() === target);
}

export function hasOptOutBodyMarker(body: string): boolean {
    return body.includes(OPT_OUT_BODY_MARKER);
}

export function areRequiredReviewsCompleted(
    checks: readonly { name: string; status: string; conclusion: string | null }[],
): boolean {
    return REQUIRED_REVIEW_CHECKS.every((requiredName) =>
        checks.some((check) => check.name === requiredName && check.status === 'completed'),
    );
}

export function countConsecutiveFixRounds(commits: readonly { sha: string; message: string }[]): {
    count: number;
    baseHumanSha: string | null;
} {
    if (commits.length === 0) {
        return { count: 0, baseHumanSha: null };
    }

    let count = 0;
    for (let i = commits.length - 1; i >= 0; i--) {
        if (FIX_ROUND_LINE_RE.test(commits[i].message)) {
            count += 1;
        } else {
            return { count, baseHumanSha: commits[i].sha };
        }
    }

    return { count, baseHumanSha: commits[0].sha };
}

export function hasEscalationComment(
    comments: readonly { author: string | null; authorIsBot?: boolean; body: string }[],
    baseHumanSha: string,
): boolean {
    const targetSha = baseHumanSha.trim().toLowerCase();
    if (!targetSha) return false;

    for (const comment of comments) {
        if (!comment.author || !isBotActor(comment.author, comment.authorIsBot)) continue;
        for (const rawLine of comment.body.split(/\r?\n/)) {
            const match = ESCALATION_MARKER_LINE_RE.exec(rawLine);
            if (!match) continue;
            try {
                const parsed = JSON.parse(match[1]) as { baseSha?: unknown };
                if (
                    typeof parsed.baseSha === 'string' &&
                    parsed.baseSha.trim().toLowerCase() === targetSha
                ) {
                    return true;
                }
            } catch {
                continue;
            }
        }
    }

    return false;
}

function encodeMarkerJson(payload: unknown): string {
    return JSON.stringify(payload).replace(/>/g, '\\u003e');
}

export function formatEscalationComment(
    roundCount: number,
    maxRounds: number,
    baseHumanSha: string,
): string {
    const marker = `<!-- ai-review-fix-escalation:v1 ${encodeMarkerJson({ baseSha: baseHumanSha })} -->`;
    return [
        `AI 리뷰 자동 수정이 최대 라운드(${roundCount}/${maxRounds}회)에 도달했습니다.`,
        '남아 있는 리뷰 지적 사항은 사람이 직접 확인해 주세요. 새 커밋을 푸시하면 자동 수정 라운드가 초기화됩니다.',
        marker,
    ].join('\n\n');
}

export function shouldResolveThread(
    finding: ReviewFinding,
    outcome: FindingOutcome,
    pushedSha?: string,
): boolean {
    if (outcome.action === 'fixed') return Boolean(pushedSha);
    if (outcome.action === 'not_applicable') return finding.profile === 'code';
    return false;
}

export function buildResolutionMarker(
    finding: ReviewFinding,
    outcome: FindingOutcome,
    pushedSha?: string,
): ResolutionMarkerPayload | null {
    if (finding.source !== 'body') return null;

    if (outcome.action === 'fixed' && pushedSha) {
        return {
            fp: finding.fp,
            profile: finding.profile,
            status: 'fixed',
            sha: pushedSha,
        };
    }

    if (outcome.action === 'not_applicable' && finding.profile === 'code') {
        return {
            fp: finding.fp,
            profile: 'code',
            status: 'dismissed',
        };
    }

    return null;
}

export function didClearBlockingWithoutPush(
    findings: readonly ReviewFinding[],
    outcomes: readonly FindingOutcome[],
    pushedSha?: string,
): boolean {
    if (pushedSha) return false;

    const outcomeById = new Map<string, FindingOutcome>();
    for (const outcome of outcomes) {
        outcomeById.set(outcome.id, outcome);
    }

    return findings.some(
        (finding) =>
            finding.profile === 'code' &&
            finding.severity.trim().toLowerCase() !== 'nit' &&
            outcomeById.get(finding.id)?.action === 'not_applicable',
    );
}

function sanitizeInline(text: string, max = 1000): string {
    const chars = Array.from(text.replace(/\s*\n\s*/g, ' ').trim());
    const cut = chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('');
    return cut
        .split(/(`[^`]*`)/)
        .map((part, index) =>
            index % 2 ? part : part.replace(/</g, '&lt;').replace(/@(?=[\w-])/g, '@\u200b'),
        )
        .join('');
}

function sanitizeTableCell(text: string, max = 300): string {
    return sanitizeInline(text, max).replace(/\|/g, '\\|');
}

function formatInlineCode(text: string, max = 300): string {
    const chars = Array.from(text.replace(/\s*\n\s*/g, ' ').trim());
    const cut = chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('');
    const runs = cut.match(/`+/g);
    const maxRun = runs ? Math.max(...runs.map((run) => run.length)) : 0;
    const ticks = '`'.repeat(maxRun + 1);
    const needsPad = cut.startsWith('`') || cut.endsWith('`');
    return needsPad ? `${ticks} ${cut} ${ticks}` : `${ticks}${cut}${ticks}`;
}

function formatCodeBlock(output: string, maxChars = MAX_VERIFICATION_OUTPUT_CHARS): string {
    const normalized = output.trim();
    const chars = Array.from(normalized);
    const body =
        chars.length > maxChars
            ? `${chars.slice(0, maxChars).join('')}\n… (truncated)`
            : normalized;
    const fenceMatch = body.match(/`{3,}/g);
    const maxRun = fenceMatch ? Math.max(...fenceMatch.map((run) => run.length)) : 0;
    const fence = '`'.repeat(Math.max(3, maxRun + 1));
    return `${fence}\n${body || '(출력 없음)'}\n${fence}`;
}

function formatCommitLink(repo: string, sha: string): string {
    const shortSha = sha.slice(0, 7);
    return `[\`${shortSha}\`](https://github.com/${repo}/commit/${sha})`;
}

export function formatThreadReply(
    finding: ReviewFinding,
    outcome: FindingOutcome,
    repo: string,
    pushedSha?: string,
): string {
    const summary = sanitizeInline(outcome.summary, 1000);
    const evidence = outcome.evidence ? sanitizeInline(outcome.evidence, 500) : '';

    if (outcome.action === 'fixed' && pushedSha) {
        const parts = [`**수정 완료** (${formatCommitLink(repo, pushedSha)})`, summary];
        if (evidence) parts.push(`근거: ${evidence}`);
        return parts.join('\n\n');
    }

    if (outcome.action === 'not_applicable') {
        const parts = ['**변경 대상 아님**', summary];
        if (evidence) parts.push(`근거: ${evidence}`);
        if (finding.profile === 'security') {
            parts.push('보안 리뷰 지적은 자동 resolve하지 않으며, 사람의 확인이 필요합니다.');
        }
        return parts.join('\n\n');
    }

    const parts = ['**사람 확인 필요**', summary];
    if (evidence) parts.push(`근거: ${evidence}`);
    return parts.join('\n\n');
}

export function formatVerificationFailureThreadReply(failure: VerificationFailure): string {
    return [
        `**자동 수정 중단** — ${formatInlineCode(failure.check, 120)} 검증에 실패하여 변경 사항을 반영하지 않았습니다.`,
        `재현 명령: ${formatInlineCode(failure.command, 300)}`,
        formatCodeBlock(failure.output),
    ].join('\n\n');
}

export function formatVerificationFailureReviewBody(
    headSha: string,
    failure: VerificationFailure,
    inline: boolean,
): string {
    const markerPayload: VerificationFailureMarkerPayload = {
        sha: headSha,
        check: failure.check,
        severity: 'important',
        ...(failure.path !== undefined ? { path: failure.path } : {}),
        ...(failure.line !== undefined ? { line: failure.line } : {}),
    };
    const marker = `<!-- ai-verification-failure:v1 ${encodeMarkerJson(markerPayload)} -->`;

    const parts = [
        '🔴 **Important · 검증실패**',
        `자동 수정 중 ${formatInlineCode(failure.check, 120)} 검증에 실패하여 변경을 중단했습니다.`,
    ];
    if (!inline && failure.path) {
        const loc = failure.line ? `${failure.path}:${failure.line}` : failure.path;
        parts.push(`위치: ${formatInlineCode(loc, 300)}`);
    }
    parts.push(
        `재현 명령: ${formatInlineCode(failure.command, 300)}`,
        formatCodeBlock(failure.output),
        marker,
    );
    return parts.join('\n\n');
}

function formatOutcomeStatusLabel(
    finding: ReviewFinding,
    outcome: FindingOutcome,
    repo: string,
    pushedSha?: string,
): string {
    if (outcome.action === 'fixed' && pushedSha) {
        return `수정 완료 (${formatCommitLink(repo, pushedSha)})`;
    }
    if (outcome.action === 'not_applicable') {
        return finding.profile === 'security'
            ? '변경 대상 아님 (사람 확인 필요)'
            : '변경 대상 아님';
    }
    return '사람 확인 필요';
}

export function formatBodyResolutionComment(
    findings: readonly ReviewFinding[],
    outcomes: readonly FindingOutcome[],
    repo: string,
    pushedSha?: string,
): string | null {
    const bodyFindings = findings.filter((finding) => finding.source === 'body');
    if (bodyFindings.length === 0) return null;

    const outcomeById = new Map<string, FindingOutcome>();
    for (const outcome of outcomes) {
        outcomeById.set(outcome.id, outcome);
    }

    const rows: string[] = [];
    const markerLines: string[] = [];

    for (const finding of bodyFindings) {
        const outcome = outcomeById.get(finding.id);
        if (!outcome) continue;

        const profileLabel = finding.profile === 'security' ? 'Security' : 'Code';
        const location = `\`${sanitizeTableCell(`${finding.path}:${finding.line}`, 200)}\``;
        const status = formatOutcomeStatusLabel(finding, outcome, repo, pushedSha);
        const summary = sanitizeTableCell(outcome.summary, 300);
        rows.push(`| ${profileLabel} | ${location} | ${status} | ${summary} |`);

        const marker = buildResolutionMarker(finding, outcome, pushedSha);
        if (marker) {
            markerLines.push(`<!-- ai-review-resolution:v1 ${encodeMarkerJson(marker)} -->`);
        }
    }

    if (rows.length === 0) return null;

    const sections = [
        '### AI 리뷰 본문 지적 처리 결과',
        ['| 프로필 | 위치 | 결과 | 요약 |', '| --- | --- | --- | --- |', ...rows].join('\n'),
    ];
    if (markerLines.length > 0) {
        sections.push(markerLines.join('\n'));
    }
    return sections.join('\n\n');
}

export function formatPushSummaryComment(
    round: number,
    maxRounds: number,
    pushedSha: string,
    repo: string,
    findings: readonly ReviewFinding[],
    outcomes: readonly FindingOutcome[],
): string {
    const outcomeById = new Map<string, FindingOutcome>();
    for (const outcome of outcomes) {
        outcomeById.set(outcome.id, outcome);
    }

    let fixed = 0;
    let notApplicable = 0;
    let needsHuman = 0;

    for (const finding of findings) {
        const outcome = outcomeById.get(finding.id);
        if (!outcome) continue;
        if (outcome.action === 'fixed') fixed += 1;
        else if (outcome.action === 'not_applicable') notApplicable += 1;
        else needsHuman += 1;
    }

    const total = findings.length;
    const summaryParts = [`수정 ${fixed}건`, `변경 대상 아님 ${notApplicable}건`];
    if (needsHuman > 0) {
        summaryParts.push(`사람 확인 필요 ${needsHuman}건`);
    }

    return [
        `AI 리뷰 자동 수정 (라운드 ${round}/${maxRounds}) 커밋을 반영했습니다: ${formatCommitLink(repo, pushedSha)}`,
        `대상 지적 ${total}건 중 ${summaryParts.join(', ')} 처리했습니다.`,
        `되돌리기: \`git revert ${pushedSha}\``,
    ].join('\n\n');
}

// Path-bearing inputs per tool. Grep's `pattern` is a regex, not a filesystem path.
const PATH_FIELDS: Record<string, readonly string[]> = {
    Read: ['file_path'],
    Edit: ['file_path'],
    Write: ['file_path'],
    Grep: ['path', 'glob'],
    Glob: ['path', 'pattern'],
};

function realish(targetPath: string): string {
    let head = targetPath;
    while (true) {
        try {
            return resolve(realpathSync(head), relative(head, targetPath));
        } catch {
            if (dirname(head) === head) return targetPath;
            head = dirname(head);
        }
    }
}

function isPathOutsideRoot(targetPath: string, realRoot: string): boolean {
    const rel = relative(realRoot, targetPath);
    return rel === '..' || rel.startsWith(`..${sep}`) || rel.startsWith('../') || isAbsolute(rel);
}

const ALLOWED_DEVICE_PATHS = new Set(['/dev/null', '/dev/stdout', '/dev/stderr']);

const DANGEROUS_BASH_PATTERNS: ReadonlyArray<{ pattern: RegExp; reason: string }> = [
    {
        pattern:
            /\bgit\s+(?:(?:-C|-c|--git-dir|--work-tree)\s+\S+\s+|--(?:git-dir|work-tree)=\S+\s+)*(push|merge|tag|clean)\b/i,
        reason: 'Disallowed git mutating operation',
    },
    {
        pattern:
            /\bgit\s+(?:(?:-C|-c|--git-dir|--work-tree)\s+\S+\s+|--(?:git-dir|work-tree)=\S+\s+)*reset\b[^\n;|&]*--hard\b/i,
        reason: 'Disallowed git reset --hard operation',
    },
    {
        pattern: /(?:^|[\s;|&`(/])gh(?=\s|$)/,
        reason: 'Disallowed GitHub CLI (gh) invocation',
    },
    {
        pattern: /\/proc\/(?:self|\d+)\/environ\b/,
        reason: 'Disallowed access to process environ',
    },
    {
        pattern: /\bprintenv\b/,
        reason: 'Disallowed environment dump (printenv)',
    },
    {
        pattern: /(?:^|[;&|(`]\s*)env(?=\s*(?:$|[;&|)]|\s+-(?:0|u|i|-null)\b))/,
        reason: 'Disallowed environment dump (env)',
    },
    {
        pattern:
            /(?:^|[;&|(`]\s*|(?:\/usr\/(?:local\/)?bin\/|\/bin\/))(?:\b(?:sudo|xargs|exec|command)\s+)?(curl|wget|nc|ncat|netcat|ssh|scp)(?=\s|$|[;&|)])/,
        reason: 'Disallowed network or remote command',
    },
    {
        pattern: /\bprocess\.env\b/,
        reason: 'Disallowed process.env inspection',
    },
    {
        pattern: /\b(CLAUDE_CODE_OAUTH_TOKEN|VAPOR_BOT_TOKEN|GITHUB_TOKEN)\b/,
        reason: 'Disallowed secret environment variable reference',
    },
    {
        pattern: /(?:^|[\s'"=<>:(])~(?:\/|$|\s)/,
        reason: 'Disallowed home directory path outside repository root',
    },
];

const SYSTEM_ABS_PATH_RE =
    /(?:^|[\s'"=<>:(])(\/(?:etc|Users|home|root|var|private|proc|sys|tmp|opt|Library|System|Volumes)(?:\/[^\s'"|;&)`]*)?)/g;
const MULTI_SEGMENT_ABS_PATH_RE = /(?:^|[\s'"=<>:(])(\/[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)+)/g;

function findDisallowedBashPath(command: string, realRoot: string): string | null {
    for (const regex of [SYSTEM_ABS_PATH_RE, MULTI_SEGMENT_ABS_PATH_RE]) {
        regex.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = regex.exec(command)) !== null) {
            const candidate = match[1];
            if (ALLOWED_DEVICE_PATHS.has(candidate)) continue;
            const resolved = realish(resolve(candidate));
            if (isPathOutsideRoot(resolved, realRoot)) {
                return candidate;
            }
        }
    }
    return null;
}

export function evaluateToolUse(
    toolName: string,
    toolInput: Record<string, unknown>,
    repoRoot: string,
): { allowed: true } | { allowed: false; reason: string } {
    const realRoot = realish(resolve(repoRoot));

    if (Object.hasOwn(PATH_FIELDS, toolName)) {
        for (const field of PATH_FIELDS[toolName]) {
            const value = toolInput[field];
            if (typeof value !== 'string') continue;
            if (value.includes('\0')) {
                return { allowed: false, reason: `Invalid null byte in ${toolName}.${field}` };
            }
            const prefix = value.split(/[*?[{]/)[0];
            const target = realish(resolve(realRoot, prefix));
            if (isPathOutsideRoot(target, realRoot)) {
                return {
                    allowed: false,
                    reason: `Path "${value}" in ${toolName}.${field} resolves outside repository root`,
                };
            }
        }
        return { allowed: true };
    }

    if (toolName === 'Bash') {
        const command = toolInput.command;
        if (typeof command !== 'string' || !command.trim()) {
            return { allowed: false, reason: 'Missing Bash command' };
        }
        if (command.includes('\0')) {
            return { allowed: false, reason: 'Invalid null byte in Bash command' };
        }
        for (const rule of DANGEROUS_BASH_PATTERNS) {
            if (rule.pattern.test(command)) {
                return { allowed: false, reason: rule.reason };
            }
        }
        const outsidePath = findDisallowedBashPath(command, realRoot);
        if (outsidePath !== null) {
            return {
                allowed: false,
                reason: `Absolute path "${outsidePath}" in Bash command is outside repository root`,
            };
        }
        return { allowed: true };
    }

    return { allowed: true };
}

function inferSeverityFromHeading(
    headingSeverity: string | undefined,
    profile: FindingProfile,
): string {
    if (headingSeverity) return headingSeverity.toLowerCase();
    return profile === 'code' ? 'important' : 'high';
}

interface ParsedFindingMarker {
    profile: FindingProfile;
    fp: string;
    path: string;
    line: number;
    category: string;
    severity: string;
    body: string;
}

function parseFindingMarkersFromText(
    text: string,
    preserveFullBody: boolean,
): ParsedFindingMarker[] {
    const results: ParsedFindingMarker[] = [];
    let currentHeadingSeverity: string | undefined;
    let currentBlockLines: string[] = [];

    for (const rawLine of text.split(/\r?\n/)) {
        if (VERIFICATION_FAILURE_MARKER_LINE_RE.test(rawLine)) {
            currentHeadingSeverity = undefined;
            currentBlockLines = [];
            continue;
        }

        const headingMatch = HEADING_SEVERITY_RE.exec(rawLine.trim());
        if (headingMatch) {
            currentHeadingSeverity = headingMatch[1];
            currentBlockLines = [rawLine];
            continue;
        }

        if (currentBlockLines.length > 0) {
            currentBlockLines.push(rawLine);
        }

        const markerMatch = MARKER_LINE_RE.exec(rawLine);
        if (!markerMatch) continue;

        const [, markerName, json] = markerMatch;
        try {
            const parsed = JSON.parse(json) as {
                fp?: unknown;
                path?: unknown;
                line?: unknown;
                category?: unknown;
                severity?: unknown;
            };
            if (
                typeof parsed.fp !== 'string' ||
                !parsed.fp.trim() ||
                typeof parsed.path !== 'string' ||
                !Number.isInteger(parsed.line) ||
                typeof parsed.category !== 'string'
            ) {
                currentHeadingSeverity = undefined;
                currentBlockLines = [];
                continue;
            }
            const profile: FindingProfile =
                markerName === SECURITY_REVIEW_MARKER ? 'security' : 'code';
            const severity =
                typeof parsed.severity === 'string' && parsed.severity.trim()
                    ? parsed.severity.trim().toLowerCase()
                    : inferSeverityFromHeading(currentHeadingSeverity, profile);
            const snippet =
                !preserveFullBody && currentBlockLines.length > 0
                    ? currentBlockLines.join('\n').trim()
                    : text.trim();

            results.push({
                profile,
                fp: parsed.fp,
                path: parsed.path,
                line: parsed.line as number,
                category: parsed.category,
                severity,
                body: snippet,
            });
        } catch {
            currentHeadingSeverity = undefined;
            currentBlockLines = [];
            continue;
        }

        currentHeadingSeverity = undefined;
        currentBlockLines = [];
    }

    return results;
}

function parseResolutionMarkers(comments: readonly RawIssueComment[]): ResolutionMarkerPayload[] {
    const resolutions: ResolutionMarkerPayload[] = [];

    for (const comment of comments) {
        if (!comment.author || !isBotActor(comment.author, comment.authorIsBot)) continue;
        for (const rawLine of comment.body.split(/\r?\n/)) {
            const match = RESOLUTION_MARKER_LINE_RE.exec(rawLine);
            if (!match) continue;
            try {
                const parsed = JSON.parse(match[1]) as {
                    fp?: unknown;
                    profile?: unknown;
                    status?: unknown;
                    sha?: unknown;
                };
                if (
                    typeof parsed.fp !== 'string' ||
                    !parsed.fp.trim() ||
                    (parsed.profile !== 'code' && parsed.profile !== 'security') ||
                    (parsed.status !== 'fixed' && parsed.status !== 'dismissed')
                ) {
                    continue;
                }
                if (parsed.status === 'fixed') {
                    if (typeof parsed.sha !== 'string' || !COMMIT_SHA_RE.test(parsed.sha)) {
                        continue;
                    }
                    resolutions.push({
                        fp: parsed.fp,
                        profile: parsed.profile,
                        status: 'fixed',
                        sha: parsed.sha.toLowerCase(),
                    });
                } else {
                    resolutions.push({
                        fp: parsed.fp,
                        profile: parsed.profile,
                        status: 'dismissed',
                    });
                }
            } catch {
                continue;
            }
        }
    }

    return resolutions;
}

function isBodyFindingAlreadyResolved(
    profile: FindingProfile,
    fp: string,
    resolutions: readonly ResolutionMarkerPayload[],
    validCommitShas: ReadonlySet<string>,
): boolean {
    for (const resolution of resolutions) {
        if (resolution.fp !== fp || resolution.profile !== profile) continue;
        if (
            resolution.status === 'fixed' &&
            resolution.sha !== undefined &&
            validCommitShas.has(resolution.sha.toLowerCase())
        ) {
            return true;
        }
        if (profile === 'code' && resolution.status === 'dismissed') {
            return true;
        }
    }
    return false;
}

export function extractUnresolvedFindings(
    threads: readonly RawReviewThread[],
    reviews: readonly RawReview[],
    comments: readonly RawIssueComment[],
    validCommitShas: ReadonlySet<string>,
): ReviewFinding[] {
    const normalizedValidShas = new Set<string>();
    for (const sha of validCommitShas) {
        const trimmed = sha.trim();
        if (COMMIT_SHA_RE.test(trimmed)) {
            normalizedValidShas.add(trimmed.toLowerCase());
        }
    }

    const resolutions = parseResolutionMarkers(comments);
    const findings: ReviewFinding[] = [];
    const seenKeys = new Set<string>();

    for (const thread of threads) {
        if (thread.isResolved) continue;
        if (!thread.author || !isBotActor(thread.author, thread.authorIsBot)) continue;

        for (const parsed of parseFindingMarkersFromText(thread.body, true)) {
            const key = `${parsed.profile}:thread:${parsed.fp}`;
            if (seenKeys.has(key)) continue;
            seenKeys.add(key);

            findings.push({
                id: thread.id,
                profile: parsed.profile,
                source: 'thread',
                fp: parsed.fp,
                severity: parsed.severity,
                category: parsed.category,
                path: parsed.path,
                line: parsed.line,
                body: parsed.body,
                threadId: thread.id,
            });
        }
    }

    for (const review of reviews) {
        if (!review.author || !isBotActor(review.author, review.authorIsBot)) continue;

        for (const parsed of parseFindingMarkersFromText(review.body, false)) {
            if (
                isBodyFindingAlreadyResolved(
                    parsed.profile,
                    parsed.fp,
                    resolutions,
                    normalizedValidShas,
                )
            ) {
                continue;
            }
            const key = `${parsed.profile}:body:${parsed.fp}`;
            if (seenKeys.has(key)) continue;
            seenKeys.add(key);

            findings.push({
                id: `${parsed.profile}:body:${parsed.fp}`,
                profile: parsed.profile,
                source: 'body',
                fp: parsed.fp,
                severity: parsed.severity,
                category: parsed.category,
                path: parsed.path,
                line: parsed.line,
                body: parsed.body,
            });
        }
    }

    return findings;
}

function parseHeaderPath(line: string): string | undefined {
    const path = line.slice(4).replace(/\t.*$/, '');
    return path === '/dev/null' ? undefined : path.replace(/^[ab]\//, '');
}

export function parseGitDiffLineMap(diff: string): Set<string> {
    const locations = new Set<string>();
    let file: string | undefined;
    let line = 0;
    let inHunk = false;

    for (const rawLine of diff.split(/\r?\n/)) {
        const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(rawLine);
        if (hunk) {
            line = Number(hunk[1]);
            inHunk = true;
            continue;
        }

        if (inHunk) {
            if (rawLine.startsWith('\\')) continue;
            if (rawLine.startsWith('-')) continue;
            if (rawLine.startsWith('+') || rawLine.startsWith(' ')) {
                if (file !== undefined) {
                    locations.add(`${file}:${line}`);
                }
                line += 1;
                continue;
            }
            inHunk = false;
        }

        if (rawLine.startsWith('diff --git ')) {
            file = undefined;
        } else if (rawLine.startsWith('+++ ')) {
            file = parseHeaderPath(rawLine);
        }
    }

    return locations;
}

export function firstDiffLocation(diff: string): { path: string; line: number } | null {
    for (const entry of parseGitDiffLineMap(diff)) {
        const sepIdx = entry.lastIndexOf(':');
        if (sepIdx === -1) continue;
        const path = entry.slice(0, sepIdx);
        const line = Number(entry.slice(sepIdx + 1));
        if (path && Number.isInteger(line) && line > 0) {
            return { path, line };
        }
    }
    return null;
}
