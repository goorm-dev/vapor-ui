import { query } from '@anthropic-ai/claude-agent-sdk';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

import { type Angle, budgetUsd } from './angles';
import { post } from './github';
import { type ReviewProfile, parseProfile } from './profiles';
import {
    type Finding,
    PARTIAL_NOTE,
    type ReviewResult,
    SIDES,
    changedFiles,
    chunkPrompt,
    classifyLocations,
    createGuideReader,
    emptyExisting,
    formatGuides,
    guideFiles,
    includeSkippedNote,
    mapLimit,
    mergeFindings,
    numberDiff,
    pathOutside,
    planReview,
    readGuideAtRef,
    readGuideFromDisk,
    skippedNote,
    splitDiffChunks,
    verifyGitRef,
} from './review';

// One review call sees at most MAX_CHUNK_CHARS of diff; files past MAX_CHUNKS chunks are listed as unreviewed.
const MAX_CHUNK_CHARS = 30_000;
const MAX_CHUNKS = 8;
const CHUNK_CONCURRENCY = 2;
// Under the job's 15-minute timeout, so a stuck review fails with its own error instead of a killed runner.
const TIMEOUT_MS = 14 * 60_000;
const ROOT = fileURLToPath(new URL('../../../', import.meta.url));

const buildSchema = (profile: ReviewProfile) => ({
    type: 'object',
    properties: {
        findings: {
            type: 'array',
            items: {
                type: 'object',
                properties: {
                    category: { type: 'string', enum: [...profile.categories] },
                    severity: { type: 'string', enum: [...profile.severities] },
                    file: { type: 'string' },
                    line: { type: 'integer' },
                    side: { type: 'string', enum: [...SIDES] },
                    failure_scenario: { type: 'string' },
                    message: { type: 'string' },
                },
                required: [
                    'category',
                    'severity',
                    'file',
                    'line',
                    'side',
                    'failure_scenario',
                    'message',
                ],
                additionalProperties: false,
            },
        },
    },
    required: ['findings'],
    additionalProperties: false,
});

function timeoutController(ms: number): AbortController {
    const controller = new AbortController();
    setTimeout(
        () => controller.abort(new Error(`Claude review timed out after ${ms / 60_000} minutes`)),
        ms,
    ).unref();
    return controller;
}

async function review(
    angle: Angle,
    numbered: string,
    guides: string,
    abortController: AbortController,
    profile: ReviewProfile,
    schema: Record<string, unknown>,
    workspaceRoot: string,
): Promise<{ findings: Finding[]; cost: number }> {
    for await (const message of query({
        prompt: numbered,
        options: {
            model: angle.model,
            effort: angle.effort,
            maxBudgetUsd: angle.maxBudgetUsd,
            abortController,
            systemPrompt: profile.systemPrompt(angle, guides),
            cwd: workspaceRoot,
            tools: angle.tools,
            // The PR text can steer the agent, so every read stays inside the checkout:
            // outside it sit the runner's env (/proc/self/environ) and the OAuth token.
            hooks: {
                PreToolUse: [
                    {
                        hooks: [
                            async (input) => {
                                const outside =
                                    input.hook_event_name === 'PreToolUse'
                                        ? pathOutside(
                                              input.tool_name,
                                              input.tool_input as Record<string, unknown>,
                                              workspaceRoot,
                                          )
                                        : undefined;
                                if (!outside) return {};
                                return {
                                    hookSpecificOutput: {
                                        hookEventName: 'PreToolUse',
                                        permissionDecision: 'deny',
                                        permissionDecisionReason: `${outside} is outside the repository.`,
                                    },
                                };
                            },
                        ],
                    },
                ],
            },
            settingSources: [],
            persistSession: false,
            // Without these, the account's claude.ai connectors join after the first turn and their
            // tool list rewrites the cached prefix on every turn (~250k cache-write tokens per turn).
            strictMcpConfig: true,
            settings: { disableClaudeAiConnectors: true },
            outputFormat: { type: 'json_schema', schema },
        },
    })) {
        if (message.type !== 'result') continue;
        if (message.subtype === 'success' && !message.is_error && message.structured_output) {
            const { findings } = message.structured_output as { findings?: unknown };
            if (!Array.isArray(findings)) {
                throw new Error('Claude review failed: structured output has no findings array');
            }
            return { findings: findings as Finding[], cost: message.total_cost_usd };
        }
        // API failures (bad key, unknown model, rate limit) arrive as subtype 'success' with is_error and the cause in `result`.
        const cause =
            message.subtype === 'success'
                ? message.result || 'no structured output'
                : message.errors.join('; ');
        throw new Error(`Claude review failed (${message.subtype}): ${cause}`);
    }
    throw new Error('Claude returned no result');
}

/** Reviews the diff at `diffPath`: findings that passed the location check, merged, plus run notes. */
async function reviewDiff(
    diffPath: string,
    profile: ReviewProfile,
    guideRef?: string,
    workspaceRoot: string = ROOT,
): Promise<ReviewResult> {
    const full = readFileSync(diffPath, 'utf8');
    const { chunks, skipped } = splitDiffChunks(full, {
        maxChars: MAX_CHUNK_CHARS,
        maxChunks: MAX_CHUNKS,
        fileRank: profile.fileRank,
    });
    // Nothing to review posts nothing: a note here would add a review to the PR on every push.
    if (chunks.length === 0) return { findings: [], notes: [] };
    if (guideRef !== undefined) verifyGitRef(guideRef, ROOT);
    // One deadline for the whole run, shared by every call.
    const abortController = timeoutController(TIMEOUT_MS);
    const schema = buildSchema(profile);
    const guideReader = createGuideReader(profile.guideFilename, (file) =>
        guideRef !== undefined
            ? readGuideAtRef(guideRef, file, ROOT)
            : readGuideFromDisk(file, ROOT),
    );
    const guideText = (chunk: string, name?: string) =>
        formatGuides(
            guideFiles(changedFiles(chunk), profile.guideFilename).filter(
                (file) => !name || basename(file) === name,
            ),
            guideReader.read,
        );

    const guidesFor = (diff: string) => ({
        review: guideText(diff, profile.guideFilename),
        all: guideText(diff),
    });
    const run = async (angle: Angle, tag: string, prompt: string, guides: string) => {
        const start = Date.now();
        const result = await review(
            { ...angle, maxBudgetUsd: budgetUsd(angle, chunks.length) },
            prompt,
            guides,
            abortController,
            profile,
            schema,
            workspaceRoot,
        );
        console.error(
            `[${tag}] ${result.findings.length} findings, $${result.cost.toFixed(4)}, ${Math.round((Date.now() - start) / 1000)}s`,
        );
        return result;
    };

    const numbered = chunks.map((chunk) => numberDiff(chunk));
    const locations = new Set(numbered.flatMap(({ locations: seen }) => [...seen]));
    const files = changedFiles(full);
    const chunkRuns = mapLimit(numbered, CHUNK_CONCURRENCY, async ({ text }, index) => {
        const prompt = chunkPrompt(text, { index, total: chunks.length, files });
        const guides = guidesFor(chunks[index]);
        const angles = profile.angles.filter(
            (angle) => angle.scope === 'chunk' && !angle.skip?.(text),
        );
        const tag = (angle: Angle) => `chunk ${index + 1}/${chunks.length} ${angle.id}`;
        const results = await Promise.allSettled(
            angles.map((angle) => run(angle, tag(angle), prompt, guides[angle.guides])),
        );
        return angles.map((angle, i) => ({
            angle,
            tag: tag(angle),
            name: chunks.length > 1 ? `청크 ${index + 1} ${angle.id}` : angle.id,
            result: results[i],
        }));
    });
    // A `pr` angle sees every chunk at once, so a change in one chunk meets its callers in another.
    const joined = numbered.map(({ text }) => text).join('\n');
    const prGuides = guidesFor(full);
    const prAngles = profile.angles.filter(
        (angle) => angle.scope === 'pr' && !angle.skip?.(joined),
    );
    const prRuns = Promise.allSettled(
        prAngles.map((angle) => run(angle, `pr ${angle.id}`, joined, prGuides[angle.guides])),
    ).then((results) =>
        prAngles.map((angle, i) => ({
            angle,
            tag: `pr ${angle.id}`,
            name: angle.id,
            result: results[i],
        })),
    );

    const [perChunk, perPr] = await Promise.all([chunkRuns, prRuns]);
    const all = [...perChunk.flat(), ...perPr];
    const failed = all.filter(({ tag, result }) => {
        if (result.status === 'fulfilled') return false;
        console.error(`[${tag}] failed:`, result.reason);
        return true;
    });
    if (all.length > 0 && failed.length === all.length) throw new Error('Every review run failed');

    const lineCount = (file: string) => {
        const path = resolve(workspaceRoot, file);
        if (isAbsolute(file) || pathOutside('Read', { file_path: file }, workspaceRoot))
            return undefined;
        if (!existsSync(path) || !statSync(path).isFile()) return undefined;
        const text = readFileSync(path, 'utf8');
        return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
    };
    const context = { locations, diffFiles: new Set(changedFiles(full)), lineCount };
    let dropped = 0;
    let cost = 0;
    const groups = profile.angles.map((angle) => {
        const findings = all.flatMap(({ angle: ran, result }) => {
            if (ran !== angle || result.status !== 'fulfilled') return [];
            cost += result.value.cost;
            return result.value.findings;
        });
        const located = classifyLocations(findings, context);
        const kept = located.filter(({ tier }) => tier !== 'dropped');
        dropped += located.length - kept.length;
        return kept;
    });
    const findings = mergeFindings(groups, profile.maxFindings, undefined, {
        severities: profile.severities,
        severityCaps: profile.severityCaps,
    });
    console.error(
        `${chunks.length} chunks, ${findings.length} merged findings, ${dropped} dropped, $${cost.toFixed(4)}`,
    );
    const failedNames = [...new Set(failed.map(({ name }) => name))];
    const notes = [
        skippedNote(skipped),
        includeSkippedNote(guideReader.skipped()),
        failedNames.length
            ? `${PARTIAL_NOTE}${failedNames.join(', ')})의 리뷰가 실패해 결과에서 빠졌습니다.`
            : '',
        dropped ? `위치를 확인할 수 없는 지적 ${dropped}건 제외.` : '',
    ].filter(Boolean);
    return { findings, notes };
}

const USAGE = `Usage:
  ai-code-review review <diff-file> [--profile code|security] [--guide-ref <ref>] [--workspace <dir>] [--out <json>]
  ai-code-review post <review-json> [--profile code|security] --repo <owner/repo> --pr <n> --sha <head-sha> [--dry-run]`;

async function main() {
    const { positionals, values } = parseArgs({
        allowPositionals: true,
        options: {
            profile: { type: 'string' },
            'guide-ref': { type: 'string' },
            workspace: { type: 'string' },
            out: { type: 'string' },
            repo: { type: 'string' },
            pr: { type: 'string' },
            sha: { type: 'string' },
            'dry-run': { type: 'boolean' },
        },
    });
    const [command, input] = positionals;
    if (!input) throw new Error(USAGE);
    const profile = parseProfile(values.profile);

    if (command === 'review') {
        const workspaceRoot = values.workspace ? resolve(values.workspace) : ROOT;
        if (!existsSync(workspaceRoot) || !statSync(workspaceRoot).isDirectory()) {
            throw new Error(`Invalid --workspace directory: ${workspaceRoot}`);
        }
        const json = JSON.stringify(
            await reviewDiff(input, profile, values['guide-ref'], workspaceRoot),
            null,
            2,
        );
        if (values.out) writeFileSync(values.out, json);
        else process.stdout.write(json);
        return;
    }
    if (command === 'post') {
        const { repo, sha } = values;
        const pr = Number(values.pr);
        if (!repo?.includes('/') || !sha || !Number.isInteger(pr) || pr <= 0)
            throw new Error(USAGE);
        const result = JSON.parse(readFileSync(input, 'utf8')) as ReviewResult;
        if (values['dry-run']) {
            process.stdout.write(
                JSON.stringify(
                    planReview(result, emptyExisting(), { repo, sha }, profile),
                    null,
                    2,
                ),
            );
            return;
        }
        const { GITHUB_TOKEN: token, GITHUB_API_URL, GITHUB_GRAPHQL_URL } = process.env;
        if (!token) throw new Error('GITHUB_TOKEN is not set');
        await post(
            result,
            { repo, pr, sha },
            {
                token,
                apiUrl: GITHUB_API_URL ?? 'https://api.github.com',
                graphqlUrl: GITHUB_GRAPHQL_URL ?? 'https://api.github.com/graphql',
            },
            profile,
        );
        return;
    }
    throw new Error(USAGE);
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
