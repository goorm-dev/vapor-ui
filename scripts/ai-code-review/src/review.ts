import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

export const CATEGORIES = [
    '버그',
    '타입',
    '성능',
    '접근성',
    '테스트',
    '컨벤션',
    '유지보수성',
] as const;

export const SEVERITIES = ['important', 'nit'] as const;

export interface SeverityMeta {
    mark: string;
    label: string;
}

export interface ReviewFormat {
    header: string;
    marker: string;
    notesMarker: string;
    scenarioLabel: string;
    severityMeta: Record<string, SeverityMeta>;
}

export const DEFAULT_FORMAT: ReviewFormat = {
    header: '## AI 코드 리뷰',
    marker: 'ai-code-review:v2',
    notesMarker: 'ai-code-review:v2-notes',
    scenarioLabel: '실패 시나리오',
    severityMeta: {
        important: { mark: '🔴', label: 'Important' },
        nit: { mark: '🟡', label: 'Nit' },
    },
};

/** Which version of the file a line number counts in. */
export const SIDES = ['new', 'old'] as const;
export type Side = (typeof SIDES)[number];

const isOld = ({ side }: { side?: Side }) => side === 'old';

export interface Finding {
    category: string;
    severity: string;
    file: string;
    line: number;
    /** `old` counts `line` in the file before the PR (a removed line); absent means `new`. */
    side?: Side;
    failure_scenario: string;
    message: string;
}

/** Where a finding points: a diff line, another line of a diff file, a file outside the diff, or nowhere real. */
export type Tier = 'inline' | 'file' | 'summary' | 'dropped';

export type Located = Finding & { tier: Tier };

/** The path on a `--- `/`+++ ` header line, undefined for `/dev/null`. Git appends a tab to paths with spaces. */
function headerPath(line: string): string | undefined {
    const path = line.slice(4).replace(/\t.*$/, '');
    return path === '/dev/null' ? undefined : path.replace(/^[ab]\//, '');
}

/** The diff split before each `diff --git` line; hunk lines never start with it. */
const fileBlocks = (diff: string) => diff.split(/(?=^diff --git )/m).filter(Boolean);

/** The `marker` (`---` or `+++`) path in a file block's header, the part before its first hunk. */
function blockPath(block: string, marker: '---' | '+++'): string | undefined {
    const line = block
        .split(/^@@ /m)[0]
        .split('\n')
        .find((text) => text.startsWith(`${marker} `));
    return line && headerPath(line);
}

/**
 * Prefixes every line the PR leaves in the new file with its line number (`L12 `) and every removed
 * line with its number in the old file (`D12 `), so the model can cite a line without counting hunk offsets.
 * `locations` holds every line the model saw, `file:12` or `file:D12`, so findings can be checked against it.
 * Removed lines go under the new path, as GitHub expects for renames, or the old path of a deleted file.
 */
export function numberDiff(diff: string): { text: string; locations: Set<string> } {
    const locations = new Set<string>();
    let file: string | undefined;
    let line = 0;
    let oldLine = 0;
    let inHunk = false;
    const text = diff
        .split('\n')
        .map((text) => {
            const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(text);
            if (hunk) {
                oldLine = Number(hunk[1]);
                line = Number(hunk[2]);
                inHunk = true;
                return text;
            }
            if (!inHunk) {
                if (text.startsWith('--- ')) file = headerPath(text);
                if (text.startsWith('+++ ')) file = headerPath(text) ?? file;
                return text;
            }
            if (text.startsWith('\\')) return text;
            if (text.startsWith('-')) {
                if (file !== undefined) locations.add(`${file}:D${oldLine}`);
                return `${`D${oldLine++}`.padEnd(5)} ${text}`;
            }
            if (text.startsWith('+') || text.startsWith(' ')) {
                if (file !== undefined) locations.add(`${file}:${line}`);
                if (text.startsWith(' ')) oldLine++;
                // At least one space after the number, so `L100000` never runs into the diff marker.
                return `${`L${line++}`.padEnd(5)} ${text}`;
            }
            // A line that is none of the above ends the hunk (next file header).
            inHunk = false;
            return text;
        })
        .join('\n');
    return { text, locations };
}

/** Review order when the diff must be cut: source, then tests and stories, then docs and config, deleted files last. */
export function defaultFileRank(path: string | undefined): number {
    if (path === undefined) return 3;
    if (/(^|\/)(__tests__|tests?)\/|\.(test|spec|stories)\.[^/]+$/.test(path)) return 1;
    if (/\.(md|mdx|json|jsonc|ya?ml|toml|txt)$|(^|\/)\.|\.config\.[^/]+$/i.test(path)) return 2;
    return 0;
}

/**
 * A hunk cut at line boundaries into hunks of at most `maxChars`. Each gets a recomputed `@@` header,
 * so `numberDiff` numbers every line as it would in the whole hunk. A `\ No newline` line stays with
 * the line before it. A line too long to fit alone (minified code) is left out, and `partial` is set.
 */
function splitHunk(hunk: string, maxChars: number): { parts: string[]; partial: boolean } {
    const [head, ...lines] = hunk.replace(/\n$/, '').split('\n');
    const match = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/.exec(head);
    if (!match) return { parts: [], partial: true };
    const context = match[3];
    const units: string[] = [];
    for (const line of lines) {
        if (line.startsWith('\\') && units.length) units[units.length - 1] += `\n${line}`;
        else units.push(line);
    }
    let oldStart = Number(match[1]);
    let newStart = Number(match[2]);
    let oldCount = 0;
    let newCount = 0;
    let body = '';
    let partial = false;
    const parts: string[] = [];
    const headOf = (o: number, n: number) =>
        `@@ -${oldStart},${o} +${newStart},${n} @@${context}\n`;
    const flush = () => {
        if (body) parts.push(headOf(oldCount, newCount) + body);
        oldStart += oldCount;
        newStart += newCount;
        oldCount = 0;
        newCount = 0;
        body = '';
    };
    for (const unit of units) {
        const text = `${unit}\n`;
        const o = unit.startsWith('+') ? 0 : 1;
        const n = unit.startsWith('-') ? 0 : 1;
        if (headOf(oldCount + o, newCount + n).length + body.length + text.length > maxChars) {
            flush();
        }
        // Checked again after the flush: a line too long for an empty piece is left out.
        if (headOf(oldCount + o, newCount + n).length + body.length + text.length <= maxChars) {
            body += text;
            oldCount += o;
            newCount += n;
        } else {
            oldStart += o;
            newStart += n;
            partial = true;
        }
    }
    flush();
    return { parts, partial };
}

/**
 * A file block cut into pieces of at most `maxChars`, each with the file header. A hunk bigger than
 * `maxChars` is cut at line boundaries in source and test files (rank 0 and 1) and left out elsewhere:
 * generated JSON or docs are not worth a review budget. `partial` is set when anything was left out.
 */
function splitBlock(
    block: string,
    rank: number,
    maxChars: number,
): { pieces: string[]; partial: boolean } {
    if (block.length <= maxChars) return { pieces: [block], partial: false };
    const [header, ...hunks] = block.split(/(?=^@@ )/m);
    const pieces: string[] = [];
    let partial = false;
    for (const hunk of hunks) {
        let parts = [hunk];
        if (header.length + hunk.length > maxChars) {
            const split =
                rank < 2 ? splitHunk(hunk, maxChars - header.length) : { parts: [], partial: true };
            parts = split.parts;
            partial ||= split.partial;
        }
        for (const part of parts) {
            const last = pieces.length - 1;
            if (last >= 0 && pieces[last].length + part.length <= maxChars) pieces[last] += part;
            else pieces.push(header + part);
        }
    }
    return { pieces, partial };
}

/**
 * Packs the diff into at most `maxChunks` chunks of at most `maxChars`, cutting between files or
 * hunks, or inside an over-long hunk per `splitBlock`, highest-ranked files first.
 * `skipped` lists the files left out, whole or in part.
 * Blocks without a hunk (binary, pure rename, mode change) have no line to review and are left out.
 */
export function splitDiffChunks(
    diff: string,
    {
        maxChars,
        maxChunks,
        fileRank = defaultFileRank,
    }: {
        maxChars: number;
        maxChunks: number;
        fileRank?: (path: string | undefined) => number;
    },
): { chunks: string[]; skipped: string[] } {
    const skipped = new Set<string>();
    const pieces = fileBlocks(diff)
        .filter((block) => /^@@ /m.test(block))
        .map((block) => (block.endsWith('\n') ? block : `${block}\n`))
        .map((block) => ({ block, rank: fileRank(blockPath(block, '+++')) }))
        .sort((a, b) => a.rank - b.rank)
        .flatMap(({ block, rank }) => {
            const path = blockPath(block, '+++') ?? blockPath(block, '---') ?? '';
            const { pieces, partial } = splitBlock(block, rank, maxChars);
            if (partial) skipped.add(path);
            return pieces.map((text) => ({ text, path }));
        });
    const chunks: string[] = [];
    for (const { text, path } of pieces) {
        const last = chunks.length - 1;
        if (last >= 0 && chunks[last].length + text.length <= maxChars) chunks[last] += text;
        else if (chunks.length < maxChunks) chunks.push(text);
        else skipped.add(path);
    }
    return { chunks, skipped: [...skipped] };
}

/**
 * The prompt for one chunk. A chunk sees only part of the PR, so it is told every file the PR
 * changes: otherwise a file in another chunk (a `.changeset/*.md`, a caller) looks missing.
 */
export function chunkPrompt(
    numbered: string,
    { index, total, files }: { index: number; total: number; files: string[] },
): string {
    if (total <= 1) return numbered;
    return [
        `이 diff는 PR을 나눈 ${total}개 청크 중 ${index + 1}번째다. PR 전체가 바꾼 파일은 아래와 같다.`,
        '이 청크에 없는 파일을 PR이 빠뜨렸다고 판단하지 않는다. 내용이 필요하면 Read로 읽는다.',
        files.map((file) => `- ${file}`).join('\n'),
        numbered,
    ].join('\n\n');
}

/** The note for files `splitDiffChunks` left out: the count and the first 10 paths. */
export function skippedNote(skipped: string[]): string {
    if (skipped.length === 0) return '';
    const shown = skipped
        .slice(0, 10)
        .map((path) => `\`${path}\``)
        .join(', ');
    const rest = skipped.length > 10 ? ` 외 ${skipped.length - 10}개` : '';
    return `diff가 길어 파일 ${skipped.length}개 미리뷰: ${shown}${rest}.`;
}

/**
 * Sorts each finding by where it points (see `Tier`). A wrong file:line misleads more than a
 * missing one, so only `dropped` findings stay off the PR. Outside the diff an `important` becomes a
 * `nit`: it is not this PR's change, and the review body gives it no thread to resolve.
 */
export function classifyLocations(
    findings: Finding[],
    {
        locations,
        diffFiles,
        lineCount,
    }: {
        locations: Set<string>;
        diffFiles: Set<string>;
        lineCount: (file: string) => number | undefined;
    },
): Located[] {
    return findings.map((finding) => {
        const { file, line } = finding;
        if (locations.has(`${file}:${isOld(finding) ? 'D' : ''}${line}`)) {
            return { ...finding, tier: 'inline' };
        }
        if (isOld(finding)) return { ...finding, tier: 'dropped' };
        const count = lineCount(file);
        if (count === undefined || line < 1 || line > count) return { ...finding, tier: 'dropped' };
        return {
            ...finding,
            severity: finding.severity === 'important' ? 'nit' : finding.severity,
            tier: diffFiles.has(file) ? 'file' : 'summary',
        };
    });
}

/** Runs `run` over `items` with at most `limit` in flight; results keep the input order. */
export async function mapLimit<T, R>(
    items: T[],
    limit: number,
    run: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
    const results: R[] = [];
    let next = 0;
    const worker = async () => {
        while (next < items.length) {
            const index = next++;
            results[index] = await run(items[index], index);
        }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return results;
}

/**
 * Joins the findings of parallel review angles, given in priority order (earlier wins ties).
 * Findings on the same file, line (±1) and category are one finding: the higher severity
 * and the longer failure scenario survive. Different categories on one line stay apart.
 * Keeps at most `max` findings and `maxNits` nits (REVIEW.md), important and earlier angles first.
 */
export function mergeFindings<T extends Finding>(
    groups: T[][],
    max = 10,
    maxNits = 5,
    options?: { severities?: readonly string[]; severityCaps?: Record<string, number> },
): T[] {
    const severities = options?.severities ?? SEVERITIES;
    const severityCaps = options?.severityCaps ?? { nit: maxNits };
    const rank = (finding: Finding) => {
        const index = severities.indexOf(finding.severity);
        return index === -1 ? severities.length : index;
    };
    const merged: { finding: T; priority: number }[] = [];
    groups.forEach((findings, priority) => {
        for (const finding of findings) {
            const same = merged.find(
                ({ finding: other }) =>
                    other.file === finding.file &&
                    isOld(other) === isOld(finding) &&
                    other.category === finding.category &&
                    Math.abs(other.line - finding.line) <= 1,
            );
            if (!same) {
                merged.push({ finding, priority });
                continue;
            }
            const kept = same.finding;
            const winner = rank(finding) < rank(kept) ? finding : kept;
            same.finding = {
                ...winner,
                failure_scenario:
                    finding.failure_scenario.length > kept.failure_scenario.length
                        ? finding.failure_scenario
                        : kept.failure_scenario,
            };
        }
    });
    merged.sort((a, b) => rank(a.finding) - rank(b.finding) || a.priority - b.priority);
    const counts = new Map<string, number>();
    return merged
        .map(({ finding }) => finding)
        .filter((finding) => {
            if (!Object.hasOwn(severityCaps, finding.severity)) return true;
            const seen = counts.get(finding.severity) ?? 0;
            if (seen >= severityCaps[finding.severity]) return false;
            counts.set(finding.severity, seen + 1);
            return true;
        })
        .slice(0, max);
}

/**
 * Model text made safe for a PR comment: one line, at most `max` code points (a cut never splits
 * a surrogate pair), and outside code spans `<` escaped (GitHub renders raw HTML, so `<Button>`
 * would vanish) and `@` broken with a zero-width space (no mention pings).
 */
function sanitize(text: string, max: number): string {
    const chars = Array.from(text.replace(/\s*[\r\n\u2028\u2029]\s*/g, ' '));
    const cut = chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('');
    return cut
        .split(/(`[^`]*`)/)
        .map((part, index) =>
            index % 2 ? part : part.replace(/</g, '&lt;').replace(/@(?=[\w-])/g, '@​'),
        )
        .join('');
}

/** What `review` hands to `post`: findings left after the location check and merge, plus run notes. */
export interface ReviewResult {
    findings: Located[];
    notes: string[];
}

/** One finding the bot posted, read back from the marker at the end of its comment. */
export interface Marker {
    fp: string;
    path: string;
    line: number;
    category: string;
    severity?: string;
    side?: 'old';
}

/** Findings already on the PR: first comments of review threads, and items in the bot's review bodies. */
export interface Existing {
    viewer: string;
    threads: { path: string; line: number; category: string; side?: 'old'; author: string }[];
    bodyItems: { path: string; line: number; category: string; side?: 'old' }[];
    /** The notes hash in the bot's latest review, null when it had no notes. */
    lastNotesHash: string | null;
    /** The head commit of the bot's latest review, null before its first one. */
    reviewedHead: string | null;
    /** Whether that latest review reported failed angles, so a re-run on the same head may add to it. */
    partial: boolean;
}

/** The state of a PR the bot has not reviewed yet. */
export const emptyExisting = (): Existing => ({
    viewer: '',
    threads: [],
    bodyItems: [],
    lastNotesHash: null,
    reviewedHead: null,
    partial: false,
});

/** Starts the note for failed angles; `fetchExisting` looks for it to tell a partial review. */
export const PARTIAL_NOTE = '일부 관점(';

/** The commit on a review body's `head` line, null when there is none. */
export const parseHead = (body: string): string | null =>
    /^head ([0-9a-f]{40})$/m.exec(body)?.[1] ?? null;

/** The body and inline comments of one `POST /pulls/{pr}/reviews` call. */
export interface ReviewPayload {
    body: string;
    comments: { path: string; line: number; side: 'LEFT' | 'RIGHT'; body: string }[];
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const fingerprint = ({ file, category, line, side }: Finding) =>
    createHash('sha1')
        .update(`${file}\n${category}\n${isOld({ side }) ? 'D' : ''}${line}`)
        .digest('hex')
        .slice(0, 12);

function marker(finding: Finding, markerName: string): string {
    const { file: path, line, category, severity } = finding;
    // `>` escaped so a path holding `-->` cannot close the HTML comment.
    const json = JSON.stringify({
        fp: fingerprint(finding),
        path,
        line,
        category,
        severity,
        ...(isOld(finding) ? { side: 'old' } : {}),
    });
    return `<!-- ${markerName} ${json.replace(/>/g, '\\u003e')} -->`;
}

/**
 * Markers on lines of their own. Model text never starts a line with `<!--` (sanitize escapes `<`
 * outside code spans), so a marker quoted in a finding is not read back.
 */
export function parseMarkers(text: string, markerName = DEFAULT_FORMAT.marker): Marker[] {
    const pattern = new RegExp(`^\\s*<!-- ${escapeRegExp(markerName)} (\\{.*\\}) -->$`, 'gm');
    return [...text.matchAll(pattern)].flatMap(([, json]) => {
        try {
            const { fp, path, line, category, severity, side } = JSON.parse(json);
            const valid =
                typeof fp === 'string' &&
                typeof path === 'string' &&
                Number.isInteger(line) &&
                typeof category === 'string' &&
                (severity === undefined || typeof severity === 'string');
            return valid
                ? [
                      {
                          fp,
                          path,
                          line,
                          category,
                          ...(severity !== undefined ? { severity } : {}),
                          ...(side === 'old' ? { side } : {}),
                      },
                  ]
                : [];
        } catch {
            return [];
        }
    });
}

const notesHash = (notes: string[]) =>
    createHash('sha1').update(notes.join('\n')).digest('hex').slice(0, 12);

/** The hash in a review body's notes marker, on a line of its own; null when there is none. */
export function parseNotesHash(
    text: string,
    notesMarkerName = DEFAULT_FORMAT.notesMarker,
): string | null {
    const pattern = new RegExp(`^\\s*<!-- ${escapeRegExp(notesMarkerName)} (\\{.*\\}) -->$`, 'm');
    const [, json] = pattern.exec(text) ?? [];
    if (json === undefined) return null;
    try {
        const { hash } = JSON.parse(json);
        return typeof hash === 'string' ? hash : null;
    } catch {
        return null;
    }
}

/** Normalizes REST/GraphQL actor logins so `<app>[bot]` matches GraphQL Bot's `<app>`. */
export function normalizeActorLogin(login: string): string {
    return login
        .trim()
        .toLowerCase()
        .replace(/\[bot\]$/, '');
}

/** A bot thread or bot review item from `fetchExisting` on the same side of the same file and category, within 3 lines. */
export function isDuplicate({ file, category, line, side }: Finding, existing: Existing): boolean {
    const viewer = normalizeActorLogin(existing.viewer);
    return [
        ...existing.threads.filter(({ author }) => normalizeActorLogin(author) === viewer),
        ...existing.bodyItems,
    ].some(
        (item) =>
            item.path === file &&
            item.category === category &&
            isOld(item) === isOld({ side }) &&
            Math.abs(item.line - line) <= 3,
    );
}

function heading({ severity, category }: Finding, format: ReviewFormat): string {
    const meta = Object.hasOwn(format.severityMeta, severity)
        ? format.severityMeta[severity]
        : { mark: '⚪', label: severity };
    return `${meta.mark} **${meta.label} · ${category}**`;
}

// Blank lines around the details body, or GitHub leaves its markdown (code spans) unparsed.
const details = ({ failure_scenario }: Finding, scenarioLabel: string, indent = '') =>
    [
        `<details><summary>${scenarioLabel}</summary>`,
        '',
        sanitize(failure_scenario, 1000),
        '',
        '</details>',
    ]
        .map((line) => line && indent + line)
        .join('\n');

/** The first comment of the review thread opened for an inline finding. */
export function threadBody(finding: Finding, format: ReviewFormat = DEFAULT_FORMAT): string {
    return [
        heading(finding, format),
        sanitize(finding.message, 500),
        details(finding, format.scenarioLabel),
        marker(finding, format.marker),
    ].join('\n\n');
}

/** A finding listed in the review body, its `file:line` linked to the head commit, where removed lines no longer exist. */
function bodyItem(
    finding: Located,
    { repo, sha }: { repo: string; sha: string },
    format: ReviewFormat,
): string {
    const { file, line } = finding;
    const path = file.split('/').map(encodeURIComponent).join('/');
    const link = isOld(finding)
        ? `\`${file}:${line}\` (삭제된 줄)`
        : `[\`${file}:${line}\`](https://github.com/${repo}/blob/${sha}/${path}#L${line})`;
    return [
        `- ${heading(finding, format)} ${link} ${sanitize(finding.message, 500)}`,
        details(finding, format.scenarioLabel, '  '),
        `  ${marker(finding, format.marker)}`,
    ].join('\n');
}

/**
 * The review to post: findings not already on the PR, inline ones as threads and the rest
 * (diff 밖·hunk 밖) in the body. Null when there is nothing new to say: no new finding, and
 * no notes or the same notes as the bot's latest review.
 *
 * Model output varies between runs, so a re-run finds something else. A head already reviewed in
 * full therefore gets no second review.
 */
export function planReview(
    { findings, notes }: ReviewResult,
    existing: Existing,
    target: { repo: string; sha: string },
    format: ReviewFormat = DEFAULT_FORMAT,
): ReviewPayload | null {
    if (existing.reviewedHead === target.sha && !existing.partial) return null;
    const fresh = findings.filter((finding) => !isDuplicate(finding, existing));
    const hash = notes.length ? notesHash(notes) : null;
    if (fresh.length === 0 && (hash === null || hash === existing.lastNotesHash)) return null;
    const outside = fresh.filter(({ tier }) => tier !== 'inline');

    const parts = [format.header, `head ${target.sha}`];
    if (hash !== null) {
        parts.push(
            `${notes.map((note) => `> ${note}`).join('\n')}\n\n<!-- ${format.notesMarker} ${JSON.stringify({ hash })} -->`,
        );
    }
    if (outside.length) {
        // GitHub rejects a body over 65,536 bytes; 1 KB of slack covers the heading and the omission line.
        let size = Buffer.byteLength(parts.join('\n\n')) + 1024;
        const items: string[] = [];
        for (const finding of outside) {
            const item = bodyItem(finding, target, format);
            size += Buffer.byteLength(item) + 1;
            if (size >= 65_536) break;
            items.push(item);
        }
        const omitted = outside.length - items.length;
        parts.push(`### diff 밖·hunk 밖 지적 (${items.length})\n\n${items.join('\n')}`);
        if (omitted) parts.push(`> 본문 길이 한도로 지적 ${omitted}건을 싣지 못했습니다.`);
    }
    return {
        body: parts.join('\n\n'),
        comments: fresh
            .filter(({ tier }) => tier === 'inline')
            .map((finding) => ({
                path: finding.file,
                line: finding.line,
                side: isOld(finding) ? ('LEFT' as const) : ('RIGHT' as const),
                body: threadBody(finding, format),
            })),
    };
}

/**
 * Paths the PR leaves in the new tree (the new path for renames, deleted files left out). Blocks without
 * hunks (pure rename, binary, mode change) have no `+++` line, so their path comes from `rename to` or `diff --git`.
 */
export function changedFiles(diff: string): string[] {
    return fileBlocks(diff).flatMap((block) => {
        const [header] = block.split(/^@@ /m);
        if (/^deleted file mode /m.test(header)) return [];
        return (
            blockPath(block, '+++') ??
            /^rename to (.+)$/m.exec(header)?.[1] ??
            /^diff --git a\/(.+) b\/\1$/m.exec(header)?.[1] ??
            []
        );
    });
}

// Code Review skips a subdirectory REVIEW.md under these names (whole segment, any case).
// https://code.claude.com/docs/en/code-review-customize
const IGNORED_DIRS = new Set(
    `test tests __tests__ testdata fixtures __fixtures__ golden corpus snapshots __snapshots__
    example examples sample samples demo demos generated
    vendor third_party third-party thirdparty node_modules bower_components external extern deps
    godeps pods carthage site-packages contrib`.split(/\s+/),
);

/**
 * CLAUDE.md (project context) and the profile's guide file (default REVIEW.md) at the root and in
 * every folder above a changed file, root first. Callers skip paths that don't exist.
 */
export function guideFiles(paths: string[], guideFilename = 'REVIEW.md'): string[] {
    const guides = new Set<string>();
    for (const path of paths) {
        const dirs = path.split('/').slice(0, -1);
        for (let depth = 0; depth <= dirs.length; depth++) {
            const prefix = dirs
                .slice(0, depth)
                .map((dir) => `${dir}/`)
                .join('');
            guides.add(`${prefix}CLAUDE.md`);
            if (!dirs.slice(0, depth).some((dir) => IGNORED_DIRS.has(dir.toLowerCase()))) {
                guides.add(`${prefix}${guideFilename}`);
            }
        }
    }
    return [...guides];
}

function assertValidGitRef(ref: string): void {
    const trimmed = ref.trim();
    if (!trimmed || trimmed !== ref || trimmed.startsWith('-') || /[\0\r\n]/.test(trimmed)) {
        throw new Error(`Invalid git ref for guide lookup: ${JSON.stringify(ref)}`);
    }
}

/** Fails fast when `--guide-ref` does not resolve to a commit in `cwd`. */
export function verifyGitRef(ref: string, cwd: string): void {
    assertValidGitRef(ref);
    try {
        execFileSync('git', ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], {
            cwd,
            stdio: ['ignore', 'pipe', 'pipe'],
        });
    } catch {
        throw new Error(`Guide ref does not resolve to a commit: ${ref}`);
    }
}

const REGULAR_BLOB_MODES = new Set(['100644', '100755']);

/**
 * Reads a regular file at `file` from commit `ref`, or returns null when absent or not a regular
 * file (symlinks, trees, submodules). Never falls back to the PR working tree.
 */
export function readGuideAtRef(ref: string, file: string, cwd: string): string | null {
    assertValidGitRef(ref);
    const entry = execFileSync('git', ['--literal-pathspecs', 'ls-tree', '-z', ref, '--', file], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    const record = entry.split('\0').find(Boolean);
    if (!record) return null;
    const tab = record.indexOf('\t');
    if (tab === -1) return null;
    const [mode, type, oid] = record.slice(0, tab).split(' ');
    const path = record.slice(tab + 1);
    if (path !== file || type !== 'blob' || !REGULAR_BLOB_MODES.has(mode) || !oid) return null;
    return execFileSync('git', ['cat-file', 'blob', oid], {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
    });
}

/** Reads a regular guide file inside `root` for local runs without `--guide-ref`. */
export function readGuideFromDisk(file: string, root: string): string | null {
    if (isAbsolute(file) || pathOutside('Read', { file_path: file }, root)) return null;
    const fullPath = resolve(root, file);
    try {
        const stat = lstatSync(fullPath);
        if (stat.isSymbolicLink() || !stat.isFile()) return null;
        return readFileSync(fullPath, 'utf8');
    } catch {
        return null;
    }
}

export const MAX_GUIDE_INCLUDES = 8;
export const MAX_SKILL_BYTES = 30_000;
export const MAX_GUIDE_TOTAL_BYTES = 150_000;

export type IncludeSkipReason =
    'missing-skill' | 'limit-count' | 'limit-bytes' | 'limit-skill-bytes';

export interface SkippedInclude {
    target: string;
    reason: IncludeSkipReason;
}

export interface ExpandedGuide {
    content: string;
    included: string[];
    skipped: SkippedInclude[];
}

type HtmlBlockTag = 'pre' | 'script' | 'style' | 'textarea';

type BlockState =
    | { kind: 'none' }
    | { kind: 'fence'; char: '`' | '~'; length: number }
    | { kind: 'comment' }
    | { kind: 'html'; tag: HtmlBlockTag };

const FENCE_OPEN_RE = /^ {0,3}(?:(`{3,})[^`]*|(~{3,}).*)$/;
const FENCE_CLOSE_RE = /^ {0,3}(`{3,}|~{3,})[ \t]*$/;
const HTML_OPEN_OR_CODE_RE = /(`+)|(<!--)|<(pre|script|style|textarea)(?=[\s/>]|$)/gi;
const HTML_CLOSE_RE: Record<HtmlBlockTag, RegExp> = {
    pre: /<\/pre\s*>/gi,
    script: /<\/script\s*>/gi,
    style: /<\/style\s*>/gi,
    textarea: /<\/textarea\s*>/gi,
};
const STANDALONE_AT_RE = /^@([^\s\0]+)$/;
const SKILL_PATH_RE = /^\.claude\/skills\/([^/\s\\]+)\/SKILL\.md$/;
const FRONTMATTER_RE = /^---\r?\n(?:[\s\S]*?\r?\n)?---(?:\r?\n|$)/;

function isClosingFence(line: string, char: '`' | '~', minLength: number): boolean {
    const match = FENCE_CLOSE_RE.exec(line);
    return match !== null && match[1][0] === char && match[1].length >= minLength;
}

function advanceHtmlState(line: string, initial: BlockState): BlockState {
    let state = initial;
    let pos = 0;

    while (pos < line.length) {
        if (state.kind === 'comment') {
            const end = line.indexOf('-->', pos);
            if (end === -1) return state;
            pos = end + 3;
            state = { kind: 'none' };
            continue;
        }

        if (state.kind === 'html') {
            const closeRe = HTML_CLOSE_RE[state.tag];
            closeRe.lastIndex = pos;
            const closeMatch = closeRe.exec(line);
            if (!closeMatch) return state;
            pos = closeMatch.index + closeMatch[0].length;
            state = { kind: 'none' };
            continue;
        }

        HTML_OPEN_OR_CODE_RE.lastIndex = pos;
        const match = HTML_OPEN_OR_CODE_RE.exec(line);
        if (!match) return state;

        if (match[1]) {
            const ticks = match[1];
            const afterOpen = match.index + ticks.length;
            let searchPos = afterOpen;
            let closedAt = -1;
            while (searchPos < line.length) {
                const idx = line.indexOf(ticks, searchPos);
                if (idx === -1) break;
                const beforeOk = idx === afterOpen || line[idx - 1] !== '`';
                const afterIdx = idx + ticks.length;
                const afterOk = afterIdx === line.length || line[afterIdx] !== '`';
                if (beforeOk && afterOk) {
                    closedAt = afterIdx;
                    break;
                }
                searchPos = idx + 1;
            }
            pos = closedAt !== -1 ? closedAt : afterOpen;
            continue;
        }

        if (match[2]) {
            state = { kind: 'comment' };
            pos = match.index + 4;
            continue;
        }

        const tag = match[3].toLowerCase() as HtmlBlockTag;
        const gt = line.indexOf('>', match.index + match[0].length);
        if (gt === -1) return { kind: 'html', tag };
        if (line[gt - 1] === '/') {
            pos = gt + 1;
            continue;
        }
        state = { kind: 'html', tag };
        pos = gt + 1;
    }

    return state;
}

function isSkillPath(target: string): boolean {
    const match = SKILL_PATH_RE.exec(target);
    return match !== null && match[1] !== '.' && match[1] !== '..';
}

function isRootAdjacentFile(target: string, rootFilename: string): boolean {
    return (
        !target.includes('/') &&
        !target.includes('\\') &&
        target !== '.' &&
        target !== '..' &&
        target !== rootFilename
    );
}

/**
 * Expands 1-level `@` includes in a root guide (`REVIEW.md` or `SECURITY_REVIEW.md`),
 * following Claude Code Review's `code-review-customize` specification.
 */
export function expandRootGuide(
    content: string,
    rootFilename: string,
    readFile: (file: string) => string | null,
): ExpandedGuide {
    const rawLines = content.split('\n');
    const lineBytes = rawLines.map((rawLine) => Buffer.byteLength(rawLine, 'utf8'));
    const suffixBytes = new Array<number>(rawLines.length).fill(0);
    for (let i = rawLines.length - 2; i >= 0; i--) {
        suffixBytes[i] =
            lineBytes[i + 1] + (i + 1 < rawLines.length - 1 ? 1 + suffixBytes[i + 1] : 0);
    }

    const outputLines: string[] = [];
    let emittedBytes = 0;
    const emitLine = (text: string) => {
        emittedBytes += (outputLines.length > 0 ? 1 : 0) + Buffer.byteLength(text, 'utf8');
        outputLines.push(text);
    };
    const totalBytesWith = (inserted: string, index: number): number => {
        const hasSuffix = index < rawLines.length - 1;
        const withInserted =
            emittedBytes + (outputLines.length > 0 ? 1 : 0) + Buffer.byteLength(inserted, 'utf8');
        return withInserted + (hasSuffix ? 1 + suffixBytes[index] : 0);
    };

    let state: BlockState = { kind: 'none' };
    const included: string[] = [];
    const includedRootFiles = new Set<string>();
    const skipped: SkippedInclude[] = [];
    let slotsUsed = 0;

    for (let i = 0; i < rawLines.length; i++) {
        const rawLine = rawLines[i];
        const line = rawLine.replace(/\r$/, '');

        if (state.kind === 'fence') {
            if (isClosingFence(line, state.char, state.length)) {
                state = { kind: 'none' };
            }
            emitLine(rawLine);
            continue;
        }

        if (state.kind !== 'none') {
            state = advanceHtmlState(line, state);
            emitLine(rawLine);
            continue;
        }

        const fenceMatch = FENCE_OPEN_RE.exec(line);
        if (fenceMatch) {
            const marker = fenceMatch[1] ?? fenceMatch[2];
            state = { kind: 'fence', char: marker[0] as '`' | '~', length: marker.length };
            emitLine(rawLine);
            continue;
        }

        const atMatch = STANDALONE_AT_RE.exec(line);
        if (atMatch) {
            const target = atMatch[1];

            if (isSkillPath(target)) {
                if (slotsUsed >= MAX_GUIDE_INCLUDES) {
                    skipped.push({ target, reason: 'limit-count' });
                    continue;
                }
                const raw = readFile(target);
                if (raw === null) {
                    skipped.push({ target, reason: 'missing-skill' });
                    continue;
                }
                if (Buffer.byteLength(raw, 'utf8') > MAX_SKILL_BYTES) {
                    skipped.push({ target, reason: 'limit-skill-bytes' });
                    continue;
                }
                const body = raw.replace(FRONTMATTER_RE, '').replace(/\r?\n$/, '');
                if (totalBytesWith(body, i) >= MAX_GUIDE_TOTAL_BYTES) {
                    skipped.push({ target, reason: 'limit-bytes' });
                    continue;
                }
                emitLine(body);
                slotsUsed++;
                included.push(target);
                continue;
            }

            if (isRootAdjacentFile(target, rootFilename)) {
                const raw = readFile(target);
                if (raw !== null) {
                    const alreadyIncluded = includedRootFiles.has(target);
                    if (!alreadyIncluded && slotsUsed >= MAX_GUIDE_INCLUDES) {
                        skipped.push({ target, reason: 'limit-count' });
                        continue;
                    }
                    const body = raw.replace(/\r?\n$/, '');
                    if (totalBytesWith(body, i) >= MAX_GUIDE_TOTAL_BYTES) {
                        skipped.push({ target, reason: 'limit-bytes' });
                        continue;
                    }
                    emitLine(body);
                    if (!alreadyIncluded) {
                        includedRootFiles.add(target);
                        slotsUsed++;
                        included.push(target);
                    }
                    continue;
                }
            }
        }

        state = advanceHtmlState(line, state);
        emitLine(rawLine);
    }

    return { content: outputLines.join('\n'), included, skipped };
}

const INCLUDE_SKIP_REASON_LABEL: Record<IncludeSkipReason, string> = {
    'missing-skill': '스킬 파일 없음',
    'limit-count': '포함 개수 한도 초과',
    'limit-bytes': '전체 크기 한도 초과',
    'limit-skill-bytes': '스킬 크기 한도 초과',
};

/** The note for root guide `@` includes that `expandRootGuide` skipped. */
export function includeSkippedNote(skipped: readonly SkippedInclude[]): string {
    if (skipped.length === 0) return '';
    const shown = skipped
        .slice(0, 10)
        .map(({ target, reason }) => `\`${target}\`(${INCLUDE_SKIP_REASON_LABEL[reason]})`)
        .join(', ');
    const rest = skipped.length > 10 ? ` 외 ${skipped.length - 10}개` : '';
    return `가이드 \`@include\` ${skipped.length}건 생략: ${shown}${rest}.`;
}

/**
 * Builds a cached guide reader for one review run: expands `@` includes once for the root
 * `guideFilename` (`REVIEW.md` or `SECURITY_REVIEW.md`) and leaves `CLAUDE.md` and subdirectory
 * guides untouched.
 */
export function createGuideReader(
    guideFilename: string,
    readRaw: (file: string) => string | null,
): {
    read: (file: string) => string | null;
    skipped: () => readonly SkippedInclude[];
} {
    const rawCache = new Map<string, string | null>();
    const readCached = (file: string): string | null => {
        if (!rawCache.has(file)) rawCache.set(file, readRaw(file));
        return rawCache.get(file) ?? null;
    };
    let expanded: ExpandedGuide | null | undefined;
    return {
        read: (file: string): string | null => {
            if (file === guideFilename) {
                if (expanded === undefined) {
                    const raw = readCached(file);
                    expanded = raw !== null ? expandRootGuide(raw, file, readCached) : null;
                }
                return expanded?.content ?? null;
            }
            return readCached(file);
        },
        skipped: () => expanded?.skipped ?? [],
    };
}

export function formatGuides(
    files: readonly string[],
    readFile: (file: string) => string | null,
): string {
    return files
        .flatMap((file) => {
            const content = readFile(file);
            return content !== null ? [`<file path="${file}">\n${content}\n</file>`] : [];
        })
        .join('\n\n');
}

// Path-bearing inputs of the reviewer's tools. Grep's `pattern` is a regex, not a path.
const PATH_FIELDS: Record<string, string[]> = {
    Read: ['file_path'],
    Grep: ['path', 'glob'],
    Glob: ['path', 'pattern'],
};

/** Resolves symlinks on the longest part of the path that exists, so a link can't point the read outside. */
function realish(path: string): string {
    let head = path;
    while (true) {
        try {
            return resolve(realpathSync(head), relative(head, path));
        } catch {
            if (dirname(head) === head) return path;
            head = dirname(head);
        }
    }
}

/**
 * The first path in a tool call that leaves `root`, or undefined when the call stays inside.
 * Glob patterns are judged by their part before the first wildcard.
 */
export function pathOutside(
    tool: string,
    input: Record<string, unknown>,
    root: string,
): string | undefined {
    const realRoot = realpathSync(root);
    for (const field of PATH_FIELDS[tool] ?? []) {
        const value = input[field];
        if (typeof value !== 'string') continue;
        const target = realish(resolve(root, value.split(/[*?[{]/)[0]));
        const rel = relative(realRoot, target);
        if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return value;
    }
    return undefined;
}
