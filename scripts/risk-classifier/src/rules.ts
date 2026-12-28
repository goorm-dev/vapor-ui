import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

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

export const POLICY_FILENAME = 'RISK_POLICY.md';
export const DEFAULT_POLICY_PATH = fileURLToPath(
    new URL(`../../../${POLICY_FILENAME}`, import.meta.url),
);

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

export interface PolicyRule {
    tier: RiskTier;
    name: string;
    globs: readonly string[];
    includes: readonly RegExp[];
    excludes: readonly RegExp[];
}

export interface RiskPolicy {
    rules: readonly PolicyRule[];
    llmGuide: string;
}

function escapeRegExpChar(ch: string): string {
    return ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function expandBraces(pattern: string): string[] {
    const open = pattern.indexOf('{');
    if (open === -1) {
        if (pattern.includes('}')) {
            throw new Error(`Invalid glob pattern (unmatched '}'): ${pattern}`);
        }
        return [pattern];
    }

    const close = pattern.indexOf('}', open);
    if (close === -1) {
        throw new Error(`Invalid glob pattern (unclosed '{'): ${pattern}`);
    }

    const inner = pattern.slice(open + 1, close);
    if (inner.includes('{')) {
        throw new Error(`Nested braces are not supported in glob pattern: ${pattern}`);
    }

    const prefix = pattern.slice(0, open);
    const suffix = pattern.slice(close + 1);
    const alternatives = inner.split(',');
    const expanded: string[] = [];

    for (const alt of alternatives) {
        for (const rest of expandBraces(suffix)) {
            expanded.push(`${prefix}${alt}${rest}`);
        }
    }

    return expanded;
}

function compileSingleGlob(pattern: string): string {
    let out = '';
    let i = 0;
    while (i < pattern.length) {
        if (pattern.slice(i, i + 3) === '**/') {
            out += '(?:.+/)?';
            i += 3;
        } else if (pattern.slice(i, i + 2) === '**') {
            out += '.*';
            i += 2;
        } else if (pattern[i] === '*') {
            out += '[^/]*';
            i += 1;
        } else if (pattern[i] === '?') {
            out += '[^/]';
            i += 1;
        } else {
            out += escapeRegExpChar(pattern[i]);
            i += 1;
        }
    }
    return out;
}

export function globToRegExp(glob: string): RegExp {
    const trimmed = glob.trim();
    if (!trimmed || trimmed.includes('\0') || trimmed.includes('\\')) {
        throw new Error(`Invalid glob pattern: ${glob}`);
    }
    const alternatives = expandBraces(trimmed).map(compileSingleGlob);
    const source = alternatives.length === 1 ? alternatives[0] : `(?:${alternatives.join('|')})`;
    return new RegExp(`^${source}$`);
}

function parseGlobListCell(cell: string, ruleName: string): string[] {
    const globs: string[] = [];
    const remainder = cell
        .replace(/`([^`]+)`/g, (_, glob: string) => {
            const trimmed = glob.trim();
            if (!trimmed) {
                throw new Error(`Empty glob in RISK_POLICY.md rule "${ruleName}"`);
            }
            globs.push(trimmed);
            return '';
        })
        .replace(/[,\s]/g, '');

    if (remainder.length > 0 || globs.length === 0) {
        throw new Error(
            `Invalid glob list in RISK_POLICY.md rule "${ruleName}": wrap each glob in backticks`,
        );
    }

    return globs;
}

function extractSection(markdown: string, heading: string): string | null {
    const lines = markdown.split(/\r?\n/);
    const startIndex = lines.findIndex((line) => line.trim() === heading);
    if (startIndex === -1) return null;

    const sectionLines: string[] = [];
    for (let i = startIndex + 1; i < lines.length; i++) {
        if (/^##\s+/.test(lines[i])) break;
        sectionLines.push(lines[i]);
    }
    return sectionLines.join('\n').trim();
}

export function parseRiskPolicy(markdown: string): RiskPolicy {
    const pathSection = extractSection(markdown, '## 경로 규칙');
    if (!pathSection) {
        throw new Error('RISK_POLICY.md is missing "## 경로 규칙" section');
    }

    const rules: PolicyRule[] = [];
    let sawHeader = false;
    let sawSeparator = false;

    for (const rawLine of pathSection.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line.startsWith('|')) continue;

        const cells = line
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim());

        if (cells.length !== 3) {
            throw new Error(`Invalid table row in RISK_POLICY.md: ${line}`);
        }

        if (!sawHeader) {
            sawHeader = true;
            continue;
        }
        if (!sawSeparator) {
            if (!cells.every((cell) => /^:?-+:?$/.test(cell))) {
                throw new Error(`Expected Markdown table separator in RISK_POLICY.md: ${line}`);
            }
            sawSeparator = true;
            continue;
        }

        const [tierCell, nameCell, globsCell] = cells;
        if (tierCell !== '0' && tierCell !== '1') {
            throw new Error(`Invalid tier "${tierCell}" in RISK_POLICY.md row: ${line}`);
        }
        if (!nameCell) {
            throw new Error(`Missing rule name in RISK_POLICY.md row: ${line}`);
        }

        const globs = parseGlobListCell(globsCell, nameCell);
        const includes: RegExp[] = [];
        const excludes: RegExp[] = [];
        for (const glob of globs) {
            if (glob.startsWith('!')) {
                excludes.push(globToRegExp(glob.slice(1)));
            } else {
                includes.push(globToRegExp(glob));
            }
        }
        if (includes.length === 0) {
            throw new Error(
                `RISK_POLICY.md rule "${nameCell}" must have at least one positive glob pattern`,
            );
        }
        rules.push({
            tier: tierCell === '0' ? 0 : 1,
            name: nameCell,
            globs,
            includes,
            excludes,
        });
    }

    if (rules.length === 0) {
        throw new Error('RISK_POLICY.md contains no path rules');
    }

    const llmGuide = extractSection(markdown, '## LLM 판정 기준');
    if (!llmGuide) {
        throw new Error('RISK_POLICY.md is missing "## LLM 판정 기준" section');
    }

    return { rules, llmGuide };
}

export function loadRiskPolicy(policyPath = DEFAULT_POLICY_PATH): RiskPolicy {
    return parseRiskPolicy(readFileSync(policyPath, 'utf8'));
}

export function normalizePath(raw: string): string | null {
    // Control characters and line separators would slip past the glob matcher's `.` and the prompt's line format.
    if (/[\p{Cc}\u2028\u2029]/u.test(raw)) return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.includes('\\')) return null;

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

export function evaluatePaths(
    files: readonly ChangedFile[],
    policy: RiskPolicy = loadRiskPolicy(),
): PathEvaluation {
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

        if (normalized === POLICY_FILENAME) {
            record(tier1Set, tier1ByRule, normalized, 'risk-policy');
            return;
        }

        const matchedRule = policy.rules.find(
            (rule) =>
                rule.includes.some((matcher) => matcher.test(normalized)) &&
                !rule.excludes.some((matcher) => matcher.test(normalized)),
        );
        if (matchedRule) {
            if (matchedRule.tier === 1) {
                record(tier1Set, tier1ByRule, normalized, matchedRule.name);
            } else {
                record(tier0Set, tier0ByRule, normalized, matchedRule.name);
            }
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
            if (!oldPath || !newPath) throw new Error(`Truncated git name-status entry: ${status}`);
            files.push(
                code === 'R'
                    ? { filename: newPath, previousFilename: oldPath }
                    : { filename: newPath },
            );
            i += 3;
        } else {
            const path = tokens[i + 1];
            if (!path) throw new Error(`Truncated git name-status entry: ${status}`);
            files.push({ filename: path });
            i += 2;
        }
    }

    return files;
}
