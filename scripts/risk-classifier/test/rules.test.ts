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

    it('deterministically classifies Tier 0 package tests, stories, snapshots, and storybook screenshots', () => {
        const result = evaluatePaths([
            { filename: 'packages/core/src/components/button/button.test.tsx' },
            { filename: 'packages/core/src/components/button/button.browser.test.tsx' },
            { filename: 'packages/core/src/components/button/button.stories.tsx' },
            { filename: 'packages/hooks/src/__tests__/use-toggle.ts' },
            { filename: 'packages/core/src/components/dialog/__snapshots__/dialog.snap' },
            { filename: 'apps/storybook/__tests__/screenshots/button-default.png' },
        ]);
        expect(result.decision).toBe('tier-0');
    });

    it('enforces explicit Tier 1 override rules even inside Tier 0 directories', () => {
        const deniedPaths = [
            'REVIEW.md',
            'docs/REVIEW.md',
            'SECURITY_REVIEW.md',
            'packages/core/SECURITY_REVIEW.md',
            'CLAUDE.md',
            'apps/website/content/CLAUDE.md',
            '.claude/settings.json',
            '.gemini/config.json',
            'skills/my-skill/SKILL.md',
            '.changeset/cool-dogs-jump.md',
            'package.json',
            'apps/figma-plugin/src/package.json',
            'tsconfig.json',
            'apps/figma-plugin/src/tsconfig.build.json',
            'packages/core/vitest.config.ts',
            'apps/figma-plugin/src/vite.config.ts',
            'apps/storybook/playwright.config.ts',
            'apps/website/next.config.mjs',
            'apps/website/postcss.config.js',
            'packages/core/eslint.config.mjs',
            'apps/figma-plugin/src/manifest.json',
            'apps/figma-plugin/src/build.mjs',
            'apps/website/content/vercel.json',
            'packages/test-utils/src/render.test.tsx',
            'packages/test-utils/__tests__/helper.ts',
        ];

        for (const filename of deniedPaths) {
            const result = evaluatePaths([{ filename }]);
            expect(result.decision, `expected ${filename} to be tier-1`).toBe('tier-1');
        }
    });

    it('deterministically classifies explicit Tier 1 package, script, CI, and app runtime paths', () => {
        const tier1Paths = [
            'packages/core/src/components/button/button.tsx',
            'scripts/docs-extractor/src/index.ts',
            'apps/website/src/app/page.tsx',
            'apps/website/scripts/build-llm-docs.ts',
            'apps/storybook/.storybook/main.ts',
            'apps/storybook/__tests__/regressions.test.ts',
            'apps/figma-plugin/manifest.json',
            '.github/workflows/risk-policy.yml',
            '.github/CODEOWNERS',
            '.github/renovate.json',
            'pnpm-lock.yaml',
            'pnpm-workspace.yaml',
            'packages/codemod/vitest.setup.ts',
        ];

        for (const filename of tier1Paths) {
            const result = evaluatePaths([{ filename }]);
            expect(result.decision, `expected ${filename} to be tier-1`).toBe('tier-1');
        }
    });

    it('routes paths outside both Tier 0 and Tier 1 lists (including Figma plugin src) to LLM judgment', () => {
        const result = evaluatePaths([
            { filename: 'docs/guide.md' },
            { filename: '.github/PULL_REQUEST_TEMPLATE.md' },
            { filename: 'apps/website/public/og.png' },
            { filename: 'apps/figma-plugin/src/ui/App.tsx' },
            { filename: 'apps/figma-codegen-plugin/src/generator.ts' },
        ]);
        expect(result.decision).toBe('llm');
        if (result.decision === 'llm') {
            expect(result.matchedFiles).toEqual(['docs/guide.md']);
            expect(result.ambiguousFiles).toEqual([
                '.github/PULL_REQUEST_TEMPLATE.md',
                'apps/website/public/og.png',
                'apps/figma-plugin/src/ui/App.tsx',
                'apps/figma-codegen-plugin/src/generator.ts',
            ]);
            expect(result.reason).toContain('.github/PULL_REQUEST_TEMPLATE.md');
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
                previousFilename: 'packages/core/src/components/button/button.tsx',
            },
        ]);
        expect(escalated.decision).toBe('tier-1');
        if (escalated.decision === 'tier-1') {
            expect(escalated.escalatedFiles).toEqual([
                'packages/core/src/components/button/button.tsx',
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
            { filename: 'packages/core/src/a.ts' },
            { filename: 'packages/core/src/b.ts' },
            { filename: 'packages/core/src/c.ts' },
            { filename: 'packages/core/src/d.ts' },
            { filename: 'CLAUDE.md' },
        ]);
        expect(result.decision).toBe('tier-1');
        if (result.decision === 'tier-1') {
            expect(result.reason).toContain('github-ci [.github/workflows/labeler.yml]');
            expect(result.reason).toContain(
                'package-source [packages/core/src/a.ts, packages/core/src/b.ts, packages/core/src/c.ts, +1 more]',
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

    it('matches dotfiles inside package subtrees as Tier 1', () => {
        const result = evaluatePaths([{ filename: 'packages/core/.env' }]);
        expect(result.decision).toBe('tier-1');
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
});
