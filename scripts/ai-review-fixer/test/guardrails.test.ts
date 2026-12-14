import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import type { RawIssueComment, RawReview, RawReviewThread } from '../src/github';
import {
    areRequiredReviewsCompleted,
    buildResolutionMarker,
    countConsecutiveFixRounds,
    didClearBlockingWithoutPush,
    evaluateToolUse,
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
} from '../src/guardrails';
import type { FindingOutcome, ReviewFinding, VerificationFailure } from '../src/types';

const SHA_1 = '1'.repeat(40);
const SHA_2 = '2'.repeat(40);
const SHA_3 = '3'.repeat(40);
const SHA_4 = '4'.repeat(40);

function makeFinding(overrides: Partial<ReviewFinding> = {}): ReviewFinding {
    return {
        id: 'PRRT_1',
        profile: 'code',
        source: 'thread',
        fp: 'fp-default',
        severity: 'important',
        category: '버그',
        path: 'packages/core/src/button.tsx',
        line: 42,
        body: '🔴 **Important · 버그**\n\nNull dereference possible',
        threadId: 'PRRT_1',
        ...overrides,
    };
}

function makeOutcome(overrides: Partial<FindingOutcome> = {}): FindingOutcome {
    return {
        id: 'PRRT_1',
        action: 'fixed',
        summary: 'Null 체크를 추가했습니다.',
        filesChanged: ['packages/core/src/button.tsx'],
        ...overrides,
    };
}

describe('actor & opt-out checks', () => {
    it('identifies bot actors by flag, vapor-ui handle, and [bot] suffix', () => {
        expect(isBotActor('vapor-ui')).toBe(true);
        expect(isBotActor('  VAPOR-UI  ')).toBe(true);
        expect(isBotActor('github-actions[bot]')).toBe(true);
        expect(isBotActor('dependabot[bot]')).toBe(true);
        expect(isBotActor('custom-app', true)).toBe(true);
        expect(isBotActor('human-dev', false)).toBe(false);
        expect(isBotActor('vapor-ui-dev')).toBe(false);
    });

    it('detects opt-out label case-insensitively and ignores other labels', () => {
        expect(hasOptOutLabel(['bug', 'no-ai-fix'])).toBe(true);
        expect(hasOptOutLabel(['NO-AI-FIX'])).toBe(true);
        expect(hasOptOutLabel(['  No-Ai-Fix  '])).toBe(true);
        expect(hasOptOutLabel(['risk: tier-0', 'enhancement'])).toBe(false);
        expect(hasOptOutLabel([])).toBe(false);
    });

    it('detects opt-out marker in PR body', () => {
        expect(hasOptOutBodyMarker('Fixes #12\n<!-- ai-review-fix-disable -->\nThanks')).toBe(true);
        expect(hasOptOutBodyMarker('Normal PR body without marker')).toBe(false);
    });

    it('checks that all required review checks are completed', () => {
        expect(
            areRequiredReviewsCompleted([
                { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
                { name: 'AI Security Review', status: 'completed', conclusion: 'success' },
                { name: 'Lint', status: 'in_progress', conclusion: null },
            ]),
        ).toBe(true);

        expect(
            areRequiredReviewsCompleted([
                { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
                { name: 'AI Security Review', status: 'in_progress', conclusion: null },
            ]),
        ).toBe(false);

        expect(
            areRequiredReviewsCompleted([
                { name: 'AI Code Review', status: 'completed', conclusion: 'success' },
            ]),
        ).toBe(false);
    });
});

describe('countConsecutiveFixRounds & escalation idempotency', () => {
    it('returns zero count and null baseHumanSha for empty commits', () => {
        expect(countConsecutiveFixRounds([])).toEqual({ count: 0, baseHumanSha: null });
    });

    it('counts consecutive trailing fix commits and tracks baseHumanSha', () => {
        const commits = [
            { sha: SHA_1, message: 'feat: initial human commit' },
            { sha: SHA_2, message: 'fix: address review\n\nAI-Review-Fix-Round: 1' },
            { sha: SHA_3, message: 'fix: second round\n\nAI-Review-Fix-Round: 2\r' },
        ];
        expect(countConsecutiveFixRounds(commits)).toEqual({
            count: 2,
            baseHumanSha: SHA_1,
        });
    });

    it('resets consecutive count when a human pushes a commit after fix rounds', () => {
        const commits = [
            { sha: SHA_1, message: 'feat: first human commit' },
            { sha: SHA_2, message: 'fix: bot commit\n\nAI-Review-Fix-Round: 1' },
            { sha: SHA_3, message: 'fix: bot commit 2\n\nAI-Review-Fix-Round: 2' },
            { sha: SHA_4, message: 'refactor: human follow-up' },
        ];
        expect(countConsecutiveFixRounds(commits)).toEqual({
            count: 0,
            baseHumanSha: SHA_4,
        });
    });

    it('falls back to oldest commit SHA when all commits are fix commits and rejects round 0', () => {
        expect(
            countConsecutiveFixRounds([
                { sha: SHA_1, message: 'fix: auto\n\nAI-Review-Fix-Round: 1' },
                { sha: SHA_2, message: 'fix: auto\n\nAI-Review-Fix-Round: 2' },
            ]),
        ).toEqual({ count: 2, baseHumanSha: SHA_1 });

        expect(
            countConsecutiveFixRounds([
                { sha: SHA_1, message: 'fix: invalid trailer\n\nAI-Review-Fix-Round: 0' },
            ]),
        ).toEqual({ count: 0, baseHumanSha: SHA_1 });
    });

    it('formats escalation comment and detects it idempotently for the same baseHumanSha only', () => {
        const escalation = formatEscalationComment(2, 2, SHA_1);
        expect(escalation).toContain('2/2');
        expect(escalation).toContain(`<!-- ai-review-fix-escalation:v1 {"baseSha":"${SHA_1}"} -->`);

        const comments: RawIssueComment[] = [
            { author: 'human-dev', authorIsBot: false, body: escalation },
        ];
        expect(hasEscalationComment(comments, SHA_1)).toBe(false);

        const botComments: RawIssueComment[] = [
            { author: 'vapor-ui', authorIsBot: false, body: escalation },
        ];
        expect(hasEscalationComment(botComments, SHA_1.toUpperCase())).toBe(true);
        expect(hasEscalationComment(botComments, SHA_2)).toBe(false);
    });
});

describe('extractUnresolvedFindings', () => {
    it('extracts unresolved bot threads and body findings, ignoring resolved/human/verification-failure markers', () => {
        const threads: RawReviewThread[] = [
            {
                id: 'PRRT_code_imp',
                isResolved: false,
                author: 'vapor-ui',
                body: [
                    '🔴 **Important · 버그**',
                    'Null dereference',
                    '<!-- ai-code-review:v2 {"fp":"fp1","path":"src/a.ts","line":10,"category":"버그","severity":"important"} -->',
                ].join('\n'),
            },
            {
                id: 'PRRT_code_nit',
                isResolved: false,
                author: 'github-actions[bot]',
                authorIsBot: true,
                body: [
                    '🟡 **Nit · 컨벤션**',
                    'Prefer const',
                    '<!-- ai-code-review:v2 {"fp":"fp2","path":"src/a.ts","line":12,"category":"컨벤션","severity":"nit"} -->',
                ].join('\n'),
            },
            {
                id: 'PRRT_resolved',
                isResolved: true,
                author: 'vapor-ui',
                body: '<!-- ai-code-review:v2 {"fp":"fp3","path":"src/a.ts","line":14,"category":"버그","severity":"important"} -->',
            },
            {
                id: 'PRRT_human',
                isResolved: false,
                author: 'human-reviewer',
                authorIsBot: false,
                body: '<!-- ai-code-review:v2 {"fp":"fp4","path":"src/a.ts","line":16,"category":"버그","severity":"important"} -->',
            },
            {
                id: 'PRRT_verif_fail',
                isResolved: false,
                author: 'vapor-ui',
                body: formatVerificationFailureReviewBody(
                    SHA_1,
                    { check: 'typecheck', command: 'pnpm typecheck', output: 'TS2322' },
                    true,
                ),
            },
            {
                id: 'PRRT_sec',
                isResolved: false,
                author: 'vapor-ui',
                body: [
                    '🟠 **High · XSS**',
                    'Unsanitized HTML',
                    '<!-- ai-security-review:v1 {"fp":"sec1","path":"src/b.tsx","line":5,"category":"XSS","severity":"high"} -->',
                ].join('\n'),
            },
        ];

        const reviews: RawReview[] = [
            {
                author: 'vapor-ui',
                body: [
                    '## AI 코드 리뷰',
                    '- 🔴 **Important · 타입** `src/c.ts:20` Missing type guard',
                    '  <!-- ai-code-review:v2 {"fp":"body1","path":"src/c.ts","line":20,"category":"타입","severity":"important"} -->',
                    '- 🔴 **Important · 검증실패**',
                    `  <!-- ai-verification-failure:v1 {"sha":"${SHA_1}","check":"lint","severity":"important"} -->`,
                ].join('\n'),
            },
            {
                author: 'vapor-ui',
                body: [
                    '## AI 보안 리뷰',
                    '- 🔴 **Critical · Command Injection** `src/d.ts:30` Shell injection',
                    '  <!-- ai-security-review:v1 {"fp":"secbody1","path":"src/d.ts","line":30,"category":"Command Injection"} -->',
                ].join('\n'),
            },
        ];

        const findings = extractUnresolvedFindings(threads, reviews, [], new Set([SHA_1]));
        expect(
            findings.map((f) => ({
                id: f.id,
                profile: f.profile,
                source: f.source,
                fp: f.fp,
                severity: f.severity,
            })),
        ).toEqual([
            {
                id: 'PRRT_code_imp',
                profile: 'code',
                source: 'thread',
                fp: 'fp1',
                severity: 'important',
            },
            { id: 'PRRT_code_nit', profile: 'code', source: 'thread', fp: 'fp2', severity: 'nit' },
            { id: 'PRRT_sec', profile: 'security', source: 'thread', fp: 'sec1', severity: 'high' },
            {
                id: 'code:body:body1',
                profile: 'code',
                source: 'body',
                fp: 'body1',
                severity: 'important',
            },
            {
                id: 'security:body:secbody1',
                profile: 'security',
                source: 'body',
                fp: 'secbody1',
                severity: 'critical',
            },
        ]);
        expect(findings[0].threadId).toBe('PRRT_code_imp');
        expect(findings[3].threadId).toBeUndefined();
    });

    it('filters body findings via bot ai-review-resolution:v1 markers with profile & SHA validation', () => {
        const reviews: RawReview[] = [
            {
                author: 'vapor-ui',
                body: [
                    '<!-- ai-code-review:v2 {"fp":"c-fixed-valid","path":"a.ts","line":1,"category":"버그","severity":"important"} -->',
                    '<!-- ai-code-review:v2 {"fp":"c-fixed-invalid-sha","path":"a.ts","line":2,"category":"버그","severity":"important"} -->',
                    '<!-- ai-code-review:v2 {"fp":"c-dismissed","path":"a.ts","line":3,"category":"버그","severity":"important"} -->',
                    '<!-- ai-code-review:v2 {"fp":"c-human-comment","path":"a.ts","line":4,"category":"버그","severity":"important"} -->',
                    '<!-- ai-security-review:v1 {"fp":"s-fixed-valid","path":"b.ts","line":5,"category":"XSS","severity":"high"} -->',
                    '<!-- ai-security-review:v1 {"fp":"s-fixed-invalid-sha","path":"b.ts","line":6,"category":"XSS","severity":"high"} -->',
                    '<!-- ai-security-review:v1 {"fp":"s-dismissed","path":"b.ts","line":7,"category":"XSS","severity":"high"} -->',
                ].join('\n'),
            },
        ];

        const comments: RawIssueComment[] = [
            {
                author: 'vapor-ui',
                body: [
                    `<!-- ai-review-resolution:v1 {"fp":"c-fixed-valid","profile":"code","status":"fixed","sha":"${SHA_1}"} -->`,
                    `<!-- ai-review-resolution:v1 {"fp":"c-fixed-invalid-sha","profile":"code","status":"fixed","sha":"${SHA_2}"} -->`,
                    '<!-- ai-review-resolution:v1 {"fp":"c-dismissed","profile":"code","status":"dismissed"} -->',
                    `<!-- ai-review-resolution:v1 {"fp":"s-fixed-valid","profile":"security","status":"fixed","sha":"${SHA_1.toUpperCase()}"} -->`,
                    `<!-- ai-review-resolution:v1 {"fp":"s-fixed-invalid-sha","profile":"security","status":"fixed","sha":"${SHA_2}"} -->`,
                    '<!-- ai-review-resolution:v1 {"fp":"s-dismissed","profile":"security","status":"dismissed"} -->',
                ].join('\n'),
            },
            {
                author: 'human-dev',
                authorIsBot: false,
                body: '<!-- ai-review-resolution:v1 {"fp":"c-human-comment","profile":"code","status":"dismissed"} -->',
            },
        ];

        const findings = extractUnresolvedFindings([], reviews, comments, new Set([SHA_1]));
        expect(findings.map((f) => f.fp)).toEqual([
            'c-fixed-invalid-sha',
            'c-human-comment',
            's-fixed-invalid-sha',
            's-dismissed',
        ]);
    });

    it('deduplicates repeated markers by (profile, source, fp)', () => {
        const reviews: RawReview[] = [
            {
                author: 'vapor-ui',
                body: '<!-- ai-code-review:v2 {"fp":"dup1","path":"a.ts","line":1,"category":"버그","severity":"important"} -->',
            },
            {
                author: 'vapor-ui',
                body: '<!-- ai-code-review:v2 {"fp":"dup1","path":"a.ts","line":1,"category":"버그","severity":"important"} -->',
            },
        ];

        const findings = extractUnresolvedFindings([], reviews, [], new Set());
        expect(findings).toHaveLength(1);
        expect(findings[0].id).toBe('code:body:dup1');
    });
});

describe('shouldResolveThread, buildResolutionMarker, didClearBlockingWithoutPush matrix', () => {
    const profiles = [
        { label: 'code important', profile: 'code' as const, severity: 'important' },
        { label: 'code nit', profile: 'code' as const, severity: 'nit' },
        { label: 'security high', profile: 'security' as const, severity: 'high' },
    ];

    it('evaluates shouldResolveThread across full action x profile/severity matrix', () => {
        for (const p of profiles) {
            const finding = makeFinding({ profile: p.profile, severity: p.severity });

            expect(
                shouldResolveThread(finding, makeOutcome({ action: 'fixed' }), SHA_1),
                `${p.label} fixed + pushedSha`,
            ).toBe(true);

            expect(
                shouldResolveThread(finding, makeOutcome({ action: 'fixed' }), undefined),
                `${p.label} fixed without pushedSha`,
            ).toBe(false);

            expect(
                shouldResolveThread(finding, makeOutcome({ action: 'not_applicable' }), undefined),
                `${p.label} not_applicable`,
            ).toBe(p.profile === 'code');

            expect(
                shouldResolveThread(finding, makeOutcome({ action: 'needs_human' }), SHA_1),
                `${p.label} needs_human`,
            ).toBe(false);
        }
    });

    it('evaluates buildResolutionMarker for body vs thread findings across matrix', () => {
        const threadFinding = makeFinding({ source: 'thread', profile: 'code' });
        expect(
            buildResolutionMarker(threadFinding, makeOutcome({ action: 'fixed' }), SHA_1),
        ).toBeNull();
        expect(
            buildResolutionMarker(threadFinding, makeOutcome({ action: 'not_applicable' })),
        ).toBeNull();

        const codeImpBody = makeFinding({
            source: 'body',
            profile: 'code',
            severity: 'important',
            fp: 'c1',
        });
        const codeNitBody = makeFinding({
            source: 'body',
            profile: 'code',
            severity: 'nit',
            fp: 'c2',
        });
        const secBody = makeFinding({
            source: 'body',
            profile: 'security',
            severity: 'high',
            fp: 's1',
        });

        expect(buildResolutionMarker(codeImpBody, makeOutcome({ action: 'fixed' }), SHA_1)).toEqual(
            {
                fp: 'c1',
                profile: 'code',
                status: 'fixed',
                sha: SHA_1,
            },
        );
        expect(buildResolutionMarker(codeImpBody, makeOutcome({ action: 'fixed' }))).toBeNull();
        expect(
            buildResolutionMarker(codeImpBody, makeOutcome({ action: 'not_applicable' })),
        ).toEqual({
            fp: 'c1',
            profile: 'code',
            status: 'dismissed',
        });
        expect(
            buildResolutionMarker(codeNitBody, makeOutcome({ action: 'not_applicable' })),
        ).toEqual({
            fp: 'c2',
            profile: 'code',
            status: 'dismissed',
        });
        expect(
            buildResolutionMarker(codeImpBody, makeOutcome({ action: 'needs_human' }), SHA_1),
        ).toBeNull();

        expect(buildResolutionMarker(secBody, makeOutcome({ action: 'fixed' }), SHA_1)).toEqual({
            fp: 's1',
            profile: 'security',
            status: 'fixed',
            sha: SHA_1,
        });
        expect(buildResolutionMarker(secBody, makeOutcome({ action: 'fixed' }))).toBeNull();
        expect(
            buildResolutionMarker(secBody, makeOutcome({ action: 'not_applicable' })),
        ).toBeNull();
        expect(
            buildResolutionMarker(secBody, makeOutcome({ action: 'needs_human' }), SHA_1),
        ).toBeNull();
    });

    it('evaluates didClearBlockingWithoutPush accurately', () => {
        const codeImp = makeFinding({ id: '1', profile: 'code', severity: 'important' });
        const codeNit = makeFinding({ id: '2', profile: 'code', severity: 'nit' });
        const secHigh = makeFinding({ id: '3', profile: 'security', severity: 'high' });

        expect(
            didClearBlockingWithoutPush(
                [codeImp],
                [makeOutcome({ id: '1', action: 'not_applicable' })],
                undefined,
            ),
        ).toBe(true);

        expect(
            didClearBlockingWithoutPush(
                [codeImp],
                [makeOutcome({ id: '1', action: 'not_applicable' })],
                SHA_1,
            ),
        ).toBe(false);

        expect(
            didClearBlockingWithoutPush(
                [codeNit],
                [makeOutcome({ id: '2', action: 'not_applicable' })],
                undefined,
            ),
        ).toBe(false);

        expect(
            didClearBlockingWithoutPush(
                [secHigh],
                [makeOutcome({ id: '3', action: 'not_applicable' })],
                undefined,
            ),
        ).toBe(false);

        expect(
            didClearBlockingWithoutPush(
                [codeImp],
                [makeOutcome({ id: '1', action: 'needs_human' })],
                undefined,
            ),
        ).toBe(false);
    });
});

describe('evaluateToolUse', () => {
    let tempDir: string | null = null;

    afterEach(() => {
        if (tempDir) {
            rmSync(tempDir, { recursive: true, force: true });
            tempDir = null;
        }
    });

    it('allows all paths inside repoRoot including workflow, policy, guide, and CODEOWNERS files', () => {
        tempDir = mkdtempSync(join(tmpdir(), 'ai-fixer-test-'));
        const allowedFiles = [
            '.github/workflows/ci.yml',
            '.github/CODEOWNERS',
            'RISK_POLICY.md',
            'REVIEW.md',
            'SECURITY_REVIEW.md',
            'packages/core/REVIEW.md',
            '.husky/pre-commit',
            'packages/core/src/button.tsx',
        ];

        for (const file of allowedFiles) {
            expect(evaluateToolUse('Read', { file_path: file }, tempDir)).toEqual({
                allowed: true,
            });
            expect(evaluateToolUse('Edit', { file_path: file }, tempDir)).toEqual({
                allowed: true,
            });
            expect(evaluateToolUse('Write', { file_path: file }, tempDir)).toEqual({
                allowed: true,
            });
        }

        expect(evaluateToolUse('Glob', { path: 'packages', pattern: '**/*.tsx' }, tempDir)).toEqual(
            {
                allowed: true,
            },
        );
        expect(
            evaluateToolUse(
                'Grep',
                { path: '.github/workflows', glob: '*.yml', pattern: '../foo' },
                tempDir,
            ),
        ).toEqual({ allowed: true });
    });

    it('rejects paths outside repoRoot and symlinks escaping repoRoot', () => {
        tempDir = mkdtempSync(join(tmpdir(), 'ai-fixer-root-'));
        const outsideDir = mkdtempSync(join(tmpdir(), 'ai-fixer-outside-'));
        const outsideFile = join(outsideDir, 'secret.txt');
        writeFileSync(outsideFile, 'secret', 'utf8');

        mkdirSync(join(tempDir, 'links'), { recursive: true });
        symlinkSync(outsideFile, join(tempDir, 'links/escape-file'));
        symlinkSync(outsideDir, join(tempDir, 'links/escape-dir'));

        try {
            expect(evaluateToolUse('Read', { file_path: '../secret.txt' }, tempDir).allowed).toBe(
                false,
            );
            expect(evaluateToolUse('Edit', { file_path: '/etc/passwd' }, tempDir).allowed).toBe(
                false,
            );
            expect(evaluateToolUse('Write', { file_path: outsideFile }, tempDir).allowed).toBe(
                false,
            );
            expect(evaluateToolUse('Glob', { pattern: '../../*' }, tempDir).allowed).toBe(false);
            expect(evaluateToolUse('Grep', { path: '../outside' }, tempDir).allowed).toBe(false);
            expect(
                evaluateToolUse('Read', { file_path: 'links/escape-file' }, tempDir).allowed,
            ).toBe(false);
            expect(
                evaluateToolUse('Write', { file_path: 'links/escape-dir/new.txt' }, tempDir)
                    .allowed,
            ).toBe(false);
        } finally {
            rmSync(outsideDir, { recursive: true, force: true });
        }
    });

    it('rejects dangerous Bash commands and allows safe local verification & git read commands', () => {
        tempDir = mkdtempSync(join(tmpdir(), 'ai-fixer-bash-'));

        const blocked = [
            'git push origin main',
            'git -C . push',
            'git merge main',
            'git tag v1.0.0',
            'git reset --hard HEAD~1',
            'git clean -fd',
            'gh pr merge 123',
            'gh api repos/org/repo',
            'cat /proc/self/environ',
            'printenv',
            'env',
            'env | grep SECRET',
            'curl https://example.com',
            'wget https://example.com/script.sh',
            'nc 127.0.0.1 8080',
            'ssh user@host',
            'scp a.txt user@host:/tmp',
            'node -e "console.log(process.env)"',
            'echo $GITHUB_TOKEN',
            'echo $VAPOR_BOT_TOKEN',
            'echo $CLAUDE_CODE_OAUTH_TOKEN',
            'cat /etc/passwd',
            'ls /Users/other-user/.ssh',
        ];

        for (const command of blocked) {
            expect(
                evaluateToolUse('Bash', { command }, tempDir).allowed,
                `should block: ${command}`,
            ).toBe(false);
        }

        const allowed = [
            'pnpm turbo run test --affected',
            'pnpm --filter @vapor-ui/core typecheck',
            'npx vitest run test/button.test.tsx',
            'git status',
            'git diff',
            'git diff packages/core/src/push.ts',
            'git show HEAD --stat',
            'git log -n 5 --oneline',
            `cat ${join(tempDir, 'package.json')}`,
            'pnpm test 2>/dev/null',
        ];

        for (const command of allowed) {
            expect(
                evaluateToolUse('Bash', { command }, tempDir),
                `should allow: ${command}`,
            ).toEqual({
                allowed: true,
            });
        }
    });
});

describe('formatting functions', () => {
    it('formats thread replies for fixed, not_applicable (code & security), and needs_human with sanitization', () => {
        const codeFinding = makeFinding({ profile: 'code' });
        const fixedReply = formatThreadReply(
            codeFinding,
            makeOutcome({
                action: 'fixed',
                summary: 'Fixed <Button> crash reported by @alice in `<Button>`',
                evidence: 'packages/core/src/button.tsx:42',
            }),
            'goorm-dev/vapor-ui',
            SHA_1,
        );
        expect(fixedReply).toContain(
            `[\`${SHA_1.slice(0, 7)}\`](https://github.com/goorm-dev/vapor-ui/commit/${SHA_1})`,
        );
        expect(fixedReply).toContain('&lt;Button>');
        expect(fixedReply).toContain('`<Button>`');
        expect(fixedReply).toContain('@\u200balice');
        expect(fixedReply).not.toContain(' @alice ');
        expect(fixedReply).toContain('packages/core/src/button.tsx:42');

        const codeDismissed = formatThreadReply(
            codeFinding,
            makeOutcome({
                action: 'not_applicable',
                summary: '이미 상위 컴포넌트에서 검증합니다.',
                evidence: 'packages/core/src/root.tsx:18',
            }),
            'goorm-dev/vapor-ui',
        );
        expect(codeDismissed).toContain('변경 대상 아님');
        expect(codeDismissed).toContain('packages/core/src/root.tsx:18');
        expect(codeDismissed).not.toContain('보안 리뷰 지적');

        const secFinding = makeFinding({ profile: 'security', severity: 'high' });
        const secDismissed = formatThreadReply(
            secFinding,
            makeOutcome({
                action: 'not_applicable',
                summary: '정적 상수만 전달됩니다.',
                evidence: 'packages/core/src/safe.ts:10',
            }),
            'goorm-dev/vapor-ui',
        );
        expect(secDismissed).toContain('변경 대상 아님');
        expect(secDismissed).toContain('보안 리뷰 지적');

        const needsHuman = formatThreadReply(
            codeFinding,
            makeOutcome({
                action: 'needs_human',
                summary: 'API 시그니처 변경 결정이 필요합니다.',
            }),
            'goorm-dev/vapor-ui',
        );
        expect(needsHuman).toContain('사람 확인 필요');
        expect(needsHuman).toContain('API 시그니처 변경 결정이 필요합니다.');
    });

    it('formats verification failure thread reply and review body with standalone marker and escaped >', () => {
        const failure: VerificationFailure = {
            check: 'typecheck-->test',
            command: 'pnpm --filter @vapor-ui/core typecheck',
            output: 'Error: ' + 'x'.repeat(2000),
            path: 'packages/core/src/button.tsx',
            line: 42,
        };

        const reply = formatVerificationFailureThreadReply(failure);
        expect(reply).toContain('`typecheck-->test`');
        expect(reply).toContain('`pnpm --filter @vapor-ui/core typecheck`');
        expect(reply).toContain('truncated');

        const reviewBody = formatVerificationFailureReviewBody(SHA_1, failure, false);
        expect(reviewBody).toContain('🔴 **Important · 검증실패**');
        expect(reviewBody).toContain('packages/core/src/button.tsx:42');
        expect(reviewBody).toContain('pnpm --filter @vapor-ui/core typecheck');
        expect(reviewBody).toContain('truncated');

        const lines = reviewBody.split('\n');
        const markerLine = lines[lines.length - 1];
        expect(markerLine).toMatch(/^<!-- ai-verification-failure:v1 \{.*\} -->$/);
        expect(markerLine).toContain('\\u003e');
        const jsonMatch = /^<!-- ai-verification-failure:v1 (\{.*\}) -->$/.exec(markerLine);
        expect(JSON.parse(jsonMatch![1])).toEqual({
            sha: SHA_1,
            check: 'typecheck-->test',
            severity: 'important',
            path: 'packages/core/src/button.tsx',
            line: 42,
        });
    });

    it('formats body resolution comment only for body findings and appends valid resolution markers', () => {
        const threadOnly = [makeFinding({ id: 'T1', source: 'thread' })];
        expect(
            formatBodyResolutionComment(
                threadOnly,
                [makeOutcome({ id: 'T1', action: 'fixed' })],
                'goorm-dev/vapor-ui',
                SHA_1,
            ),
        ).toBeNull();

        const findings = [
            makeFinding({ id: 'T1', source: 'thread', fp: 'tfp' }),
            makeFinding({
                id: 'code:body:fp1',
                source: 'body',
                profile: 'code',
                fp: 'fp1',
                path: 'src/a.ts',
                line: 10,
            }),
            makeFinding({
                id: 'code:body:fp2',
                source: 'body',
                profile: 'code',
                fp: 'fp2',
                path: 'src/b.ts',
                line: 20,
            }),
            makeFinding({
                id: 'security:body:fp3',
                source: 'body',
                profile: 'security',
                fp: 'fp3',
                path: 'src/c.ts',
                line: 30,
            }),
        ];
        const outcomes = [
            makeOutcome({ id: 'T1', action: 'fixed', summary: 'thread fix' }),
            makeOutcome({ id: 'code:body:fp1', action: 'fixed', summary: 'null check | guard' }),
            makeOutcome({
                id: 'code:body:fp2',
                action: 'not_applicable',
                summary: 'already guarded',
            }),
            makeOutcome({
                id: 'security:body:fp3',
                action: 'not_applicable',
                summary: 'needs review',
            }),
        ];

        const comment = formatBodyResolutionComment(
            findings,
            outcomes,
            'goorm-dev/vapor-ui',
            SHA_1,
        );
        expect(comment).not.toBeNull();
        expect(comment).toContain('| 프로필 | 위치 | 결과 | 요약 |');
        expect(comment).toContain('null check \\| guard');
        expect(comment).toContain(
            `<!-- ai-review-resolution:v1 {"fp":"fp1","profile":"code","status":"fixed","sha":"${SHA_1}"} -->`,
        );
        expect(comment).toContain(
            '<!-- ai-review-resolution:v1 {"fp":"fp2","profile":"code","status":"dismissed"} -->',
        );
        expect(comment).not.toContain('"fp":"fp3"');
    });

    it('formats push summary comment with commit link, counts, and git revert instruction', () => {
        const findings = [
            makeFinding({ id: '1' }),
            makeFinding({ id: '2' }),
            makeFinding({ id: '3' }),
        ];
        const outcomes = [
            makeOutcome({ id: '1', action: 'fixed' }),
            makeOutcome({ id: '2', action: 'not_applicable' }),
            makeOutcome({ id: '3', action: 'needs_human' }),
        ];
        const summary = formatPushSummaryComment(
            1,
            2,
            SHA_1,
            'goorm-dev/vapor-ui',
            findings,
            outcomes,
        );
        expect(summary).toContain('1/2');
        expect(summary).toContain(
            `[\`${SHA_1.slice(0, 7)}\`](https://github.com/goorm-dev/vapor-ui/commit/${SHA_1})`,
        );
        expect(summary).toContain('수정 1건');
        expect(summary).toContain('변경 대상 아님 1건');
        expect(summary).toContain('사람 확인 필요 1건');
        expect(summary).toContain(`git revert ${SHA_1}`);
    });
});

describe('parseGitDiffLineMap & firstDiffLocation', () => {
    it('extracts right-side file:line locations and ignores removed lines and deleted files', () => {
        const diff = [
            'diff --git a/deleted.ts b/deleted.ts',
            '--- a/deleted.ts',
            '+++ /dev/null',
            '@@ -1,2 +0,0 @@',
            '-old1',
            '-old2',
            'diff --git a/src/a.ts b/src/a.ts',
            '--- a/src/a.ts',
            '+++ b/src/a.ts',
            '@@ -10,3 +10,4 @@ function demo() {',
            ' context10',
            '-removed',
            '+added11',
            '+added12',
            ' context13',
            '\\ No newline at end of file',
        ].join('\n');

        const map = parseGitDiffLineMap(diff);
        expect(map).toEqual(new Set(['src/a.ts:10', 'src/a.ts:11', 'src/a.ts:12', 'src/a.ts:13']));
        expect(firstDiffLocation(diff)).toEqual({ path: 'src/a.ts', line: 10 });
        expect(firstDiffLocation('')).toBeNull();
    });
});
