export type RiskTier = 0 | 1;

export type RiskLabel = 'risk: tier-0' | 'risk: tier-1';

export const RISK_LABELS: Record<RiskTier, RiskLabel> = {
    0: 'risk: tier-0',
    1: 'risk: tier-1',
};

export interface RiskLabelSpec {
    name: RiskLabel;
    color: string;
    description: string;
}

export const RISK_LABEL_SPECS: Record<RiskTier, RiskLabelSpec> = {
    0: {
        name: 'risk: tier-0',
        color: '0e8a16',
        description: 'Low-risk PR eligible for auto-merge without human approval',
    },
    1: {
        name: 'risk: tier-1',
        color: 'd93f0b',
        description: 'Standard or high-risk PR requiring CODEOWNERS approval',
    },
};

export const BOT_HANDLES = new Set(['vapor-ui']);

export function isBotActor(login: string, isBot = false): boolean {
    if (isBot) return true;
    const normalized = login.trim().toLowerCase();
    return BOT_HANDLES.has(normalized) || normalized.endsWith('[bot]');
}

export interface ChangedFile {
    filename: string;
    previousFilename?: string;
}

export type PathEvaluation =
    | { decision: 'tier-0'; matchedFiles: string[]; reason: string }
    | { decision: 'tier-1'; escalatedFiles: string[]; reason: string }
    | {
          decision: 'llm';
          matchedFiles: string[];
          ambiguousFiles: string[];
          reason: string;
      };

export interface PathRule {
    name: string;
    pattern: RegExp;
}

export const TIER_1_OVERRIDE_RULES: readonly PathRule[] = [
    { name: 'review-guide', pattern: /(^|\/)REVIEW\.md$/ },
    { name: 'security-review-guide', pattern: /(^|\/)SECURITY_REVIEW\.md$/ },
    { name: 'claude-guide', pattern: /(^|\/)CLAUDE\.md$/ },
    { name: 'claude-config', pattern: /^\.claude\// },
    { name: 'gemini-config', pattern: /^\.gemini\// },
    { name: 'skills', pattern: /^skills\// },
    { name: 'changeset', pattern: /^\.changeset\// },
    { name: 'package-manifest', pattern: /(^|\/)package\.json$/ },
    { name: 'tsconfig', pattern: /(^|\/)tsconfig(\.[^/]+)?\.json$/ },
    {
        name: 'tooling-config',
        pattern:
            /(^|\/)(vitest|vite|playwright|next|postcss|eslint|rolldown|jest|source)\.config\.[^/]+$/,
    },
    { name: 'plugin-manifest', pattern: /(^|\/)manifest\.json$/ },
    { name: 'build-script', pattern: /(^|\/)build\.mjs$/ },
    { name: 'vercel-config', pattern: /(^|\/)vercel\.json$/ },
    { name: 'test-utils', pattern: /^packages\/test-utils\// },
];

export const TIER_0_RULES: readonly PathRule[] = [
    { name: 'docs', pattern: /^docs\// },
    { name: 'readme', pattern: /(^|\/)README(\.[^/]+)?\.md$/ },
    { name: 'contributing', pattern: /^CONTRIBUTING(\.[^/]+)?\.md$/ },
    { name: 'code-of-conduct', pattern: /^CODE_OF_CONDUCT\.md$/ },
    { name: 'website-content', pattern: /^apps\/website\/content\// },
    {
        name: 'package-tests-and-stories',
        pattern: /^packages\/[^/]+\/.*\.(test|browser\.test|stories)\.(ts|tsx|js|jsx|mjs|cjs)$/,
    },
    {
        name: 'package-test-dirs',
        pattern: /^packages\/[^/]+\/(.+\/)?(__tests__|__snapshots__)\//,
    },
    {
        name: 'storybook-vrt-screenshots',
        pattern: /^apps\/storybook\/__tests__\/screenshots\//,
    },
    { name: 'figma-plugin-src', pattern: /^apps\/figma-plugin\/src\// },
    { name: 'figma-codegen-plugin-src', pattern: /^apps\/figma-codegen-plugin\/src\// },
];

export const TIER_1_PATH_RULES: readonly PathRule[] = [
    { name: 'package-source', pattern: /^packages\// },
    { name: 'scripts', pattern: /^scripts\// },
    { name: 'github-ci', pattern: /^\.github\/(workflows|composite)\// },
    { name: 'github-governance', pattern: /^\.github\/(CODEOWNERS|renovate\.json|labeler\.yml)$/ },
    { name: 'website-app', pattern: /^apps\/website\/(src|scripts)\// },
    {
        name: 'storybook-infra',
        pattern: /^apps\/storybook\/(\.storybook\/|__tests__\/regressions\.test\.ts$)/,
    },
    {
        name: 'workspace-infra',
        pattern:
            /^(pnpm-lock\.yaml|pnpm-workspace\.yaml|\.npmrc|\.husky\/)|(^|\/)(turbo\.json|(vitest|jest)\.setup\.[^/]+)$/,
    },
];

export function normalizePath(raw: string): string | null {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.includes('\0') || trimmed.includes('\\')) return null;

    const stripped = trimmed.replace(/^(\.\/)+/, '');
    if (!stripped || stripped.startsWith('/')) return null;

    const segments = stripped.split('/');
    if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
        return null;
    }

    return stripped;
}

const MAX_FILES_PER_REASON = 3;

function formatFilePreview(files: readonly string[]): string {
    const preview = files.slice(0, MAX_FILES_PER_REASON).join(', ');
    return files.length > MAX_FILES_PER_REASON
        ? `${preview}, +${files.length - MAX_FILES_PER_REASON} more`
        : preview;
}

function formatGroupedReasons(grouped: ReadonlyMap<string, string[]>): string {
    return [...grouped.entries()]
        .map(([rule, paths]) => `${rule} [${formatFilePreview(paths)}]`)
        .join('; ');
}

export function evaluatePaths(files: readonly ChangedFile[]): PathEvaluation {
    if (files.length === 0) {
        return {
            decision: 'tier-1',
            escalatedFiles: [],
            reason: 'No changed files found (fail-closed to Tier 1)',
        };
    }

    const tier0Set = new Set<string>();
    const tier0ByRule = new Map<string, string[]>();
    const tier1Set = new Set<string>();
    const tier1ByRule = new Map<string, string[]>();
    const ambiguousSet = new Set<string>();

    const record = (
        set: Set<string>,
        grouped: Map<string, string[]>,
        path: string,
        rule: string,
    ) => {
        if (set.has(path)) return;
        set.add(path);
        const bucket = grouped.get(rule);
        if (bucket) {
            bucket.push(path);
        } else {
            grouped.set(rule, [path]);
        }
    };

    const inspectPath = (rawPath: string) => {
        const normalized = normalizePath(rawPath);
        if (normalized === null) {
            record(tier1Set, tier1ByRule, rawPath, 'invalid-path');
            return;
        }

        const overrideRule = TIER_1_OVERRIDE_RULES.find((rule) => rule.pattern.test(normalized));
        if (overrideRule) {
            record(tier1Set, tier1ByRule, normalized, overrideRule.name);
            return;
        }

        const tier0Rule = TIER_0_RULES.find((rule) => rule.pattern.test(normalized));
        if (tier0Rule) {
            record(tier0Set, tier0ByRule, normalized, tier0Rule.name);
            return;
        }

        const tier1Rule = TIER_1_PATH_RULES.find((rule) => rule.pattern.test(normalized));
        if (tier1Rule) {
            record(tier1Set, tier1ByRule, normalized, tier1Rule.name);
            return;
        }

        ambiguousSet.add(normalized);
    };

    for (const file of files) {
        inspectPath(file.filename);
        if (file.previousFilename !== undefined) {
            inspectPath(file.previousFilename);
        }
    }

    if (tier1Set.size > 0) {
        const escalatedFiles = [...tier1Set];
        return {
            decision: 'tier-1',
            escalatedFiles,
            reason: `${escalatedFiles.length} path(s) require Tier 1: ${formatGroupedReasons(tier1ByRule)}`,
        };
    }

    if (ambiguousSet.size > 0) {
        const ambiguousFiles = [...ambiguousSet];
        return {
            decision: 'llm',
            matchedFiles: [...tier0Set],
            ambiguousFiles,
            reason: `${ambiguousFiles.length} unclassified path(s) require LLM review [${formatFilePreview(ambiguousFiles)}]`,
        };
    }

    const matchedFiles = [...tier0Set];
    return {
        decision: 'tier-0',
        matchedFiles,
        reason: `${matchedFiles.length} path(s) matched Tier 0: ${formatGroupedReasons(tier0ByRule)}`,
    };
}

export function parseCodeowners(content: string): Set<string> {
    const owners = new Set<string>();
    for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;

        const [, ...ownerTokens] = line.split(/\s+/);
        for (const token of ownerTokens) {
            if (token.startsWith('#')) break;
            if (!token.startsWith('@') || token.includes('/')) continue;

            const handle = token.slice(1).trim().toLowerCase();
            if (handle) owners.add(handle);
        }
    }
    return owners;
}

export function parseGitNameStatusZ(output: string): ChangedFile[] {
    if (!output) return [];
    const tokens = output.split('\0');
    const files: ChangedFile[] = [];

    let i = 0;
    while (i < tokens.length) {
        const status = tokens[i];
        if (!status) {
            i += 1;
            continue;
        }

        const code = status[0];
        if (code === 'R' || code === 'C') {
            const oldPath = tokens[i + 1];
            const newPath = tokens[i + 2];
            if (newPath !== undefined) {
                files.push(
                    code === 'R' && oldPath !== undefined
                        ? { filename: newPath, previousFilename: oldPath }
                        : { filename: newPath },
                );
            }
            i += 3;
        } else {
            const path = tokens[i + 1];
            if (path !== undefined) {
                files.push({ filename: path });
            }
            i += 2;
        }
    }

    return files;
}
