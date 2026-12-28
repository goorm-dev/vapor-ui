import { describe, expect, it } from 'vitest';

import {
    evaluatePaths,
    globToRegExp,
    isBotActor,
    loadRiskPolicy,
    normalizePath,
    parseCodeowners,
    parseGitNameStatusZ,
    parseRiskPolicy,
} from '../src/rules';

describe('isBotActor', () => {
    it('identifies configured bot handles case-insensitively', () => {
        expect(isBotActor('vapor-ui')).toBe(true);
        expect(isBotActor('Vapor-UI')).toBe(true);
        expect(isBotActor('VAPOR-UI')).toBe(true);
    });

    it('identifies GitHub bot accounts via flag or [bot] suffix', () => {
        expect(isBotActor('renovate[bot]', true)).toBe(true);
        expect(isBotActor('renovate[bot]')).toBe(true);
        expect(isBotActor('custom-app', true)).toBe(true);
    });

    it('returns false for regular human accounts', () => {
        expect(isBotActor('ZeroChoi2781')).toBe(false);
        expect(isBotActor('MaxLee-dev', false)).toBe(false);
    });
});

describe('normalizePath', () => {
    it('strips leading ./ prefixes', () => {
        expect(normalizePath('./docs/guide.md')).toBe('docs/guide.md');
        expect(normalizePath('././README.md')).toBe('README.md');
    });

    it('rejects empty, traversal, absolute, and backslash paths', () => {
        expect(normalizePath('')).toBeNull();
        expect(normalizePath('   ')).toBeNull();
        expect(normalizePath('docs/../packages/core/src/index.ts')).toBeNull();
        expect(normalizePath('../README.md')).toBeNull();
        expect(normalizePath('/etc/passwd')).toBeNull();
        expect(normalizePath('docs\\guide.md')).toBeNull();
        expect(normalizePath('docs//guide.md')).toBeNull();
    });

    it.each(['\n', '\r', '\t', '\u2028', '\u2029'])('rejects paths containing %j', (ch) => {
        expect(normalizePath(`scripts/a${ch}b.ts`)).toBeNull();
        expect(normalizePath(`docs/a.md${ch}`)).toBeNull();
        expect(evaluatePaths([{ filename: `docs/a${ch}b.md` }]).decision).toBe('tier-1');
    });
});

describe('evaluatePaths', () => {
    it('fails closed to Tier 1 on empty file list', () => {
        const result = evaluatePaths([]);
        expect(result.decision).toBe('tier-1');
        if (result.decision === 'tier-1') {
            expect(result.escalatedFiles).toEqual([]);
            expect(result.reason).toContain('No changed files');
        }
    });

    it('deterministically classifies Tier 0 documentation and website content paths', () => {
        const result = evaluatePaths([
            { filename: 'docs/architecture.md' },
            { filename: 'README.md' },
            { filename: 'README.ko.md' },
            { filename: 'packages/core/README.md' },
            { filename: 'CONTRIBUTING.md' },
            { filename: 'CONTRIBUTING.ko.md' },
            { filename: 'CODE_OF_CONDUCT.md' },
            { filename: 'apps/website/content/docs/components/button.mdx' },
        ]);
        expect(result.decision).toBe('tier-0');
        if (result.decision === 'tier-0') {
            expect(result.reason).toContain('docs [docs/architecture.md]');
        }
    });

    it('deterministically classifies Tier 0 package tests, stories, snapshots, fixtures, and storybook screenshots', () => {
        const result = evaluatePaths([
            { filename: 'packages/core/src/components/button/button.test.tsx' },
            { filename: 'packages/core/src/components/button/button.browser.test.tsx' },
            { filename: 'packages/core/src/components/button/button.stories.tsx' },
            { filename: 'packages/hooks/src/__tests__/use-toggle.ts' },
            { filename: 'packages/core/src/components/dialog/__snapshots__/dialog.snap' },
            {
                filename:
                    'packages/codemod/src/transforms/v1/migrate/__testfixtures__/basic.input.tsx',
            },
            { filename: 'apps/storybook/__tests__/screenshots/button-default.png' },
        ]);
        expect(result.decision).toBe('tier-0');
    });

    it('enforces explicit Tier 1 rules for policy, supply-chain, CI, gate/release scripts, API routes, and public API entrypoints', () => {
        const tier1Paths = [
            'RISK_POLICY.md',
            'REVIEW.md',
            'docs/REVIEW.md',
            'SECURITY_REVIEW.md',
            'packages/core/SECURITY_REVIEW.md',
            'CLAUDE.md',
            'apps/website/content/CLAUDE.md',
            'skills/my-skill/SKILL.md',
            '.changeset/config.json',
            'package.json',
            'apps/figma-plugin/src/package.json',
            'packages/core/rolldown.config.ts',
            'packages/rolldown-config/src/index.ts',
            'apps/website/next.config.mjs',
            'packages/core/src/index.ts',
            'packages/core/src/components/button/index.ts',
            'packages/core/src/components/button/index.parts.ts',
            'scripts/ai-code-review/src/review.ts',
            'scripts/risk-classifier/src/rules.ts',
            'scripts/changelog/index.js',
            'apps/website/src/app/api/search/route.ts',
            '.github/workflows/risk-policy.yml',
            '.github/composite/install/action.yml',
            '.github/CODEOWNERS',
            '.github/renovate.json',
            '.github/labeler.yml',
            'pnpm-lock.yaml',
            'pnpm-workspace.yaml',
            '.npmrc',
            '.husky/pre-commit',
            'turbo.json',
        ];

        for (const filename of tier1Paths) {
            const result = evaluatePaths([{ filename }]);
            expect(result.decision, `expected ${filename} to be tier-1`).toBe('tier-1');
        }
    });

    it('routes internal package source, changeset notes, extraction scripts, developer configs, figma plugins, and general website UI to LLM judgment', () => {
        const result = evaluatePaths([
            { filename: 'docs/guide.md' },
            { filename: '.github/PULL_REQUEST_TEMPLATE.md' },
            { filename: '.claude/rules/testing.md' },
            { filename: '.gemini/config.json' },
            { filename: '.changeset/fix-textarea.md' },
            { filename: 'tsconfig.json' },
            { filename: 'packages/core/tsconfig.json' },
            { filename: 'packages/core/vitest.config.ts' },
            { filename: 'packages/core/eslint.config.mjs' },
            { filename: 'packages/codemod/vitest.setup.ts' },
            { filename: 'packages/core/src/components/button/button.tsx' },
            { filename: 'packages/core/src/test-utils/console.ts' },
            { filename: 'packages/test-utils/src/console.ts' },
            { filename: 'packages/eslint-config/react-package.js' },
            { filename: 'scripts/docs-extractor/src/index.ts' },
            { filename: 'scripts/docs-translator/glossary.json' },
            { filename: 'scripts/icon-extractor/src/index.ts' },
            { filename: 'apps/storybook/.storybook/main.ts' },
            { filename: 'apps/storybook/__tests__/regressions.test.ts' },
            { filename: 'apps/storybook/playwright.config.ts' },
            { filename: 'apps/website/src/app/page.tsx' },
            { filename: 'apps/website/vercel.json' },
            { filename: 'apps/website/public/og.png' },
            { filename: 'apps/figma-plugin/manifest.json' },
            { filename: 'apps/figma-plugin/src/ui/App.tsx' },
            { filename: 'apps/figma-codegen-plugin/build.mjs' },
            { filename: 'apps/figma-codegen-plugin/src/generator.ts' },
        ]);
        expect(result.decision).toBe('llm');
        if (result.decision === 'llm') {
            expect(result.matchedFiles).toEqual(['docs/guide.md']);
            expect(result.ambiguousFiles).toContain('.changeset/fix-textarea.md');
            expect(result.ambiguousFiles).toContain(
                'packages/core/src/components/button/button.tsx',
            );
            expect(result.ambiguousFiles).toContain('packages/core/src/test-utils/console.ts');
            expect(result.ambiguousFiles).toContain('scripts/docs-extractor/src/index.ts');
            expect(result.ambiguousFiles).toContain('.claude/rules/testing.md');
            expect(result.ambiguousFiles).toContain('packages/test-utils/src/console.ts');
            expect(result.ambiguousFiles).toContain('apps/website/src/app/page.tsx');
            expect(result.ambiguousFiles).toContain('apps/storybook/.storybook/main.ts');
            expect(result.ambiguousFiles).toContain('apps/figma-plugin/manifest.json');
        }
    });

    it('prioritizes Tier 1 over unclassified paths when both are present', () => {
        const result = evaluatePaths([
            { filename: '.github/PULL_REQUEST_TEMPLATE.md' },
            { filename: 'CLAUDE.md' },
        ]);
        expect(result.decision).toBe('tier-1');
        if (result.decision === 'tier-1') {
            expect(result.escalatedFiles).toEqual(['CLAUDE.md']);
        }
    });

    it('inspects both filename and previousFilename for renames', () => {
        const escalated = evaluatePaths([
            {
                filename: 'docs/button.md',
                previousFilename: 'packages/core/src/components/button/index.ts',
            },
        ]);
        expect(escalated.decision).toBe('tier-1');
        if (escalated.decision === 'tier-1') {
            expect(escalated.escalatedFiles).toEqual([
                'packages/core/src/components/button/index.ts',
            ]);
        }

        const safeRename = evaluatePaths([
            {
                filename: 'docs/new-guide.md',
                previousFilename: 'docs/old-guide.md',
            },
        ]);
        expect(safeRename.decision).toBe('tier-0');
    });

    it('escalates invalid or traversal paths to Tier 1', () => {
        const result = evaluatePaths([{ filename: 'docs/../packages/core/src/index.ts' }]);
        expect(result.decision).toBe('tier-1');
    });

    it('includes triggering file paths grouped by rule in the escalation reason', () => {
        const result = evaluatePaths([
            { filename: '.github/workflows/labeler.yml' },
            { filename: 'packages/core/src/index.ts' },
            { filename: 'packages/core/src/components/a/index.ts' },
            { filename: 'packages/core/src/components/b/index.ts' },
            { filename: 'packages/core/src/components/c/index.ts' },
            { filename: 'CLAUDE.md' },
        ]);
        expect(result.decision).toBe('tier-1');
        if (result.decision === 'tier-1') {
            expect(result.reason).toContain('github-ci [.github/workflows/labeler.yml]');
            expect(result.reason).toContain(
                'public-api-entry [packages/core/src/index.ts, packages/core/src/components/a/index.ts, packages/core/src/components/b/index.ts, +1 more]',
            );
            expect(result.reason).toContain('review-guide [CLAUDE.md]');
        }
    });

    it('always enforces RISK_POLICY.md as Tier 1 even if a policy omits the rule', () => {
        const customPolicy = parseRiskPolicy(`
## 경로 규칙
| Tier | 규칙명 | 경로 패턴 (glob) |
| --- | --- | --- |
| 0 | everything | \`**\` |

## LLM 판정 기준
안전성을 확인한다.
`);
        const result = evaluatePaths([{ filename: 'RISK_POLICY.md' }], customPolicy);
        expect(result.decision).toBe('tier-1');
        if (result.decision === 'tier-1') {
            expect(result.escalatedFiles).toEqual(['RISK_POLICY.md']);
            expect(result.reason).toContain('risk-policy [RISK_POLICY.md]');
        }
    });

    it('matches dotfiles inside Tier 1 wildcard subtrees as Tier 1', () => {
        expect(evaluatePaths([{ filename: 'scripts/risk-classifier/.env' }]).decision).toBe(
            'tier-1',
        );
        expect(evaluatePaths([{ filename: 'packages/rolldown-config/.env' }]).decision).toBe(
            'tier-1',
        );
    });
});

describe('globToRegExp & parseRiskPolicy', () => {
    it('compiles globs with 0-segment **, dotfiles, and brace expansion', () => {
        expect(globToRegExp('**/REVIEW.md').test('REVIEW.md')).toBe(true);
        expect(globToRegExp('**/REVIEW.md').test('packages/core/REVIEW.md')).toBe(true);
        expect(globToRegExp('**/REVIEW.md').test('myREVIEW.md')).toBe(false);
        expect(globToRegExp('packages/**').test('packages/core/.env')).toBe(true);
        expect(
            globToRegExp('packages/*/**/__tests__/**').test('packages/core/__tests__/a.ts'),
        ).toBe(true);
        expect(globToRegExp('packages/*/**/*.test.{ts,tsx}').test('packages/a.test.ts')).toBe(
            false,
        );
        expect(() => globToRegExp('packages/{unclosed')).toThrow();
        expect(() => globToRegExp('packages/unmatched}')).toThrow();
    });

    it('loads the repository RISK_POLICY.md with contiguous Tier 1 then Tier 0 blocks and rejects malformed policies', () => {
        const policy = loadRiskPolicy();
        expect(policy.rules.length).toBeGreaterThan(10);
        expect(policy.llmGuide).toContain('Tier 1');

        const firstTier0Index = policy.rules.findIndex((rule) => rule.tier === 0);
        expect(firstTier0Index).toBeGreaterThan(0);
        expect(policy.rules.slice(0, firstTier0Index).every((rule) => rule.tier === 1)).toBe(true);
        expect(policy.rules.slice(firstTier0Index).every((rule) => rule.tier === 0)).toBe(true);

        expect(() => parseRiskPolicy('# Missing sections')).toThrow('## 경로 규칙');
        expect(() =>
            parseRiskPolicy(`
## 경로 규칙
| Tier | 규칙명 | 경로 패턴 (glob) |
| --- | --- | --- |
| 1 | exclude-only | \`!docs/**\` |

## LLM 판정 기준
guide
`),
        ).toThrow('positive glob');
        expect(() =>
            parseRiskPolicy(`
## 경로 규칙
| Tier | 규칙명 | 경로 패턴 (glob) |
| --- | --- | --- |
| 2 | bad-tier | \`docs/**\` |

## LLM 판정 기준
guide
`),
        ).toThrow('Invalid tier');
        expect(() =>
            parseRiskPolicy(`
## 경로 규칙
| Tier | 규칙명 | 경로 패턴 (glob) |
| --- | --- | --- |
| 0 | no-backticks | docs/** |

## LLM 판정 기준
guide
`),
        ).toThrow('backticks');
    });
});

describe('parseCodeowners', () => {
    it('extracts lowercased individual @handles and ignores comments, blanks, and @org/teams', () => {
        const content = `
# Global owners
* @ZeroChoi2781 @MaxLee-dev @noahchoii @goorm-dev/vapor-team

/docs/ @DocOwner # inline comment @IgnoredUser
/apps/ owner@example.com @Another-User
`;
        expect(parseCodeowners(content)).toEqual(
            new Set(['zerochoi2781', 'maxlee-dev', 'noahchoii', 'docowner', 'another-user']),
        );
    });
});

describe('parseGitNameStatusZ', () => {
    it('parses modified, added, deleted, copied, and renamed entries including spaces', () => {
        const raw = [
            'M',
            'docs/guide with spaces.md',
            'A',
            'packages/core/src/button.test.tsx',
            'R100',
            'packages/core/src/old.tsx',
            'docs/new.md',
            'C090',
            'docs/a.md',
            'docs/b.md',
            '',
        ].join('\0');

        expect(parseGitNameStatusZ(raw)).toEqual([
            { filename: 'docs/guide with spaces.md' },
            { filename: 'packages/core/src/button.test.tsx' },
            { filename: 'docs/new.md', previousFilename: 'packages/core/src/old.tsx' },
            { filename: 'docs/b.md' },
        ]);
    });

    it('handles empty output, type changes, unmerged entries, and newlines in names', () => {
        expect(parseGitNameStatusZ('')).toEqual([]);
        expect(parseGitNameStatusZ('T\0packages/core/src/x.ts\0U\0a\nb.ts\0')).toEqual([
            { filename: 'packages/core/src/x.ts' },
            { filename: 'a\nb.ts' },
        ]);
    });

    it.each(['M', 'M\0', 'R100\0packages/core/src/old.tsx', 'R100\0packages/core/src/old.tsx\0'])(
        'throws on truncated output %j',
        (raw) => {
            expect(() => parseGitNameStatusZ(`M\0docs/a.md\0${raw}`)).toThrow('Truncated');
        },
    );
});
