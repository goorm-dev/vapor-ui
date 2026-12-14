import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

import { type GateDecision, evaluateGate, getLatestDecisiveReviews } from './gate';
import {
    createGitHubApi,
    ensureRiskLabels,
    fetchCodeownersAtRef,
    fetchFileAtRef,
    fetchPr,
    fetchPrDiff,
    fetchPrFiles,
    fetchPrReviews,
    hasWritePermission,
    listOpenPrs,
    syncRiskLabel,
} from './github';
import { type ClassificationResult, classifyPr } from './llm';
import {
    type ChangedFile,
    POLICY_FILENAME,
    RISK_LABELS,
    evaluatePaths,
    isBotActor,
    loadRiskPolicy,
    parseCodeowners,
    parseGitNameStatusZ,
    parseRiskPolicy,
} from './rules';

const WRITE_ASSOCIATIONS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

const USAGE = `Usage:
  risk-classifier classify (--files <json-file> | --name-status-z <path>) --diff <diff-file> [--policy <path>] [--out <json-file>] [--model <model>]
  risk-classifier apply-label <classification-json> --repo <owner/repo> --pr <n> [--summary <path>] [--dry-run]
  risk-classifier gate --repo <owner/repo> --pr <n> [--codeowners <path>] [--policy <path>] [--summary <path>]
  risk-classifier audit --repo <owner/repo> [--policy <path>] [--apply] [--concurrency <n>] [--out <path>] [--model <model>]`;

function requireRepo(repo: string | undefined): string {
    if (!repo || !repo.includes('/')) {
        throw new Error(`Invalid or missing --repo <owner/repo>\n${USAGE}`);
    }
    return repo;
}

function requirePrNumber(raw: string | undefined): number {
    const pr = Number(raw);
    if (!Number.isInteger(pr) || pr <= 0) {
        throw new Error(`Invalid or missing --pr <n>\n${USAGE}`);
    }
    return pr;
}

function requireGitHubToken(): string {
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
        throw new Error('GITHUB_TOKEN is not set');
    }
    return token;
}

function escapeMarkdownCell(value: string): string {
    return value.replace(/\r?\n/g, ' ').replace(/\|/g, '\\|').trim();
}

function appendSummary(summaryPath: string | undefined, content: string): void {
    if (!summaryPath) return;
    appendFileSync(summaryPath, `${content}\n`, 'utf8');
}

function formatClassificationSummary(
    pr: number,
    result: ClassificationResult,
    syncNote: string,
): string {
    const lines = [
        `### Risk Classifier (PR #${pr})`,
        '',
        '| Field | Value |',
        '| --- | --- |',
        `| Label | \`${result.label}\` |`,
        `| Source | \`${result.source}\` |`,
        `| Reason | ${escapeMarkdownCell(result.reason)} |`,
        `| Sync | ${escapeMarkdownCell(syncNote)} |`,
    ];

    if (result.model) {
        lines.push(`| Model | \`${result.model}\` |`);
    }
    if (result.chunks !== undefined) {
        lines.push(`| Chunks | \`${result.chunks}\` |`);
    }
    if (result.skippedFiles && result.skippedFiles.length > 0) {
        const preview = result.skippedFiles
            .slice(0, 10)
            .map((file) => `\`${file}\``)
            .join(', ');
        const suffix =
            result.skippedFiles.length > 10 ? ` (+${result.skippedFiles.length - 10} more)` : '';
        lines.push(`| Skipped files | ${preview}${suffix} |`);
    }
    if (result.ambiguousFiles.length > 0) {
        const preview = result.ambiguousFiles
            .slice(0, 10)
            .map((file) => `\`${file}\``)
            .join(', ');
        const suffix =
            result.ambiguousFiles.length > 10
                ? ` (+${result.ambiguousFiles.length - 10} more)`
                : '';
        lines.push(`| Unclassified files | ${preview}${suffix} |`);
    }
    if (result.escalatedFiles.length > 0) {
        const preview = result.escalatedFiles
            .slice(0, 10)
            .map((file) => `\`${file}\``)
            .join(', ');
        const suffix =
            result.escalatedFiles.length > 10
                ? ` (+${result.escalatedFiles.length - 10} more)`
                : '';
        lines.push(`| Escalated files | ${preview}${suffix} |`);
    }

    lines.push('');
    return lines.join('\n');
}

function formatGateSummary(pr: number, headSha: string, decision: GateDecision): string {
    const badge = decision.passed ? 'PASS' : 'BLOCKED';
    const tierText = decision.tier === null ? 'N/A (bot)' : `Tier ${decision.tier}`;
    const lines = [
        `### Approval Policy Gate (PR #${pr})`,
        '',
        '| Field | Value |',
        '| --- | --- |',
        `| Result | **${badge}** (\`${decision.status}\`) |`,
        `| Effective Tier | ${tierText}${decision.tierSource ? ` (\`${decision.tierSource}\`)` : ''} |`,
        `| Head SHA | \`${headSha.slice(0, 7)}\` |`,
        `| Approvers | ${decision.approvers.length ? decision.approvers.map((u) => `@${u}`).join(', ') : '-'} |`,
        `| Blocking Reviewers | ${decision.blockingReviewers.length ? decision.blockingReviewers.map((u) => `@${u}`).join(', ') : '-'} |`,
        `| Reason | ${escapeMarkdownCell(decision.reason)} |`,
        '',
    ];
    return lines.join('\n');
}

async function mapWithConcurrency<T, R>(
    items: readonly T[],
    concurrency: number,
    worker: (item: T) => Promise<R>,
): Promise<R[]> {
    const results = new Array<R>(items.length);
    let nextIndex = 0;

    const run = async () => {
        while (nextIndex < items.length) {
            const current = nextIndex++;
            results[current] = await worker(items[current]);
        }
    };

    const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => run());
    await Promise.all(workers);
    return results;
}

async function runClassify(values: {
    files?: string;
    'name-status-z'?: string;
    diff?: string;
    policy?: string;
    out?: string;
    model?: string;
}): Promise<void> {
    if ((!values.files && !values['name-status-z']) || !values.diff) {
        throw new Error(`Missing --files/--name-status-z or --diff\n${USAGE}`);
    }

    let files: ChangedFile[];
    if (values['name-status-z']) {
        files = parseGitNameStatusZ(readFileSync(values['name-status-z'], 'utf8'));
    } else {
        const rawFiles = JSON.parse(readFileSync(values.files!, 'utf8')) as unknown;
        if (!Array.isArray(rawFiles)) {
            throw new Error(`Expected JSON array in ${values.files}`);
        }
        files = rawFiles as ChangedFile[];
    }
    const diff = readFileSync(values.diff, 'utf8');
    const policy = loadRiskPolicy(values.policy);

    const result = await classifyPr(files, diff, {
        policy,
        ...(values.model ? { model: values.model } : {}),
    });

    const json = `${JSON.stringify(result, null, 2)}\n`;
    if (values.out) {
        writeFileSync(values.out, json, 'utf8');
    } else {
        process.stdout.write(json);
    }
}

async function runApplyLabel(
    inputPath: string | undefined,
    values: { repo?: string; pr?: string; summary?: string; 'dry-run'?: boolean },
): Promise<void> {
    if (!inputPath) {
        throw new Error(`Missing <classification-json>\n${USAGE}`);
    }
    const repo = requireRepo(values.repo);
    const pr = requirePrNumber(values.pr);

    const result = JSON.parse(readFileSync(inputPath, 'utf8')) as ClassificationResult;
    if (result.tier !== 0 && result.tier !== 1) {
        throw new Error(`Invalid classification tier in ${inputPath}: ${String(result.tier)}`);
    }

    if (values['dry-run']) {
        const note = `dry-run (would apply ${RISK_LABELS[result.tier]})`;
        console.error(`[dry-run] PR #${pr}: ${result.label} (${result.source}) — ${result.reason}`);
        appendSummary(values.summary, formatClassificationSummary(pr, result, note));
        return;
    }

    const api = createGitHubApi(requireGitHubToken());
    await ensureRiskLabels(repo, api);
    const prInfo = await fetchPr(repo, pr, api);
    const sync = await syncRiskLabel(repo, pr, result.tier, prInfo.labels, api);

    const actions: string[] = [];
    if (sync.added) actions.push(`added \`${sync.added}\``);
    if (sync.removed.length > 0) {
        actions.push(`removed ${sync.removed.map((label) => `\`${label}\``).join(', ')}`);
    }
    const syncNote = actions.length > 0 ? actions.join(', ') : 'no change (already up to date)';

    console.error(`PR #${pr}: ${result.label} (${result.source}) — ${syncNote}`);
    appendSummary(values.summary, formatClassificationSummary(pr, result, syncNote));
}

async function runGate(values: {
    repo?: string;
    pr?: string;
    codeowners?: string;
    policy?: string;
    summary?: string;
}): Promise<void> {
    const repo = requireRepo(values.repo);
    const pr = requirePrNumber(values.pr);
    const api = createGitHubApi(requireGitHubToken());

    const prInfo = await fetchPr(repo, pr, api);

    if (isBotActor(prInfo.author, prInfo.authorIsBot)) {
        const decision = evaluateGate({
            author: prInfo.author,
            authorIsBot: prInfo.authorIsBot,
            headSha: prInfo.headSha,
            labels: prInfo.labels,
            changedFiles: [],
            reviews: [],
            codeowners: new Set(),
            writePermissionUsers: new Set(),
        });
        console.log(JSON.stringify(decision, null, 2));
        appendSummary(values.summary, formatGateSummary(pr, prInfo.headSha, decision));
        return;
    }

    const [changedFiles, reviews, codeownersContent, remotePolicyContent] = await Promise.all([
        fetchPrFiles(repo, pr, api),
        fetchPrReviews(repo, pr, api),
        values.codeowners
            ? Promise.resolve(readFileSync(values.codeowners, 'utf8'))
            : fetchCodeownersAtRef(repo, prInfo.baseSha, api),
        values.policy
            ? Promise.resolve<string | null>(null)
            : fetchFileAtRef(repo, POLICY_FILENAME, prInfo.baseSha, api),
    ]);

    const policy =
        remotePolicyContent !== null
            ? parseRiskPolicy(remotePolicyContent)
            : loadRiskPolicy(values.policy);

    const codeowners = parseCodeowners(codeownersContent);
    const latestDecisive = getLatestDecisiveReviews(reviews, prInfo.author);
    const changesRequestedEntries = [...latestDecisive.entries()].filter(
        ([, review]) => review.state === 'CHANGES_REQUESTED',
    );

    const writePermissionUsers = new Set<string>();
    await Promise.all(
        changesRequestedEntries.map(async ([reviewer, review]) => {
            if (codeowners.has(reviewer)) {
                writePermissionUsers.add(reviewer);
                return;
            }
            const permitted = await hasWritePermission(repo, reviewer, api);
            if (
                permitted === true ||
                (permitted === null && WRITE_ASSOCIATIONS.has(review.authorAssociation ?? ''))
            ) {
                writePermissionUsers.add(reviewer);
            }
        }),
    );

    const decision = evaluateGate({
        author: prInfo.author,
        authorIsBot: prInfo.authorIsBot,
        headSha: prInfo.headSha,
        labels: prInfo.labels,
        changedFiles,
        reviews,
        codeowners,
        writePermissionUsers,
        policy,
    });

    console.log(JSON.stringify(decision, null, 2));
    appendSummary(values.summary, formatGateSummary(pr, prInfo.headSha, decision));

    if (!decision.passed) {
        console.error(`Approval Policy Gate BLOCKED: ${decision.reason}`);
        process.exitCode = 1;
    }
}

interface AuditRow {
    prNumber: number;
    state: 'Draft' | 'Open';
    baseRef: string;
    author: string;
    title: string;
    pathDecision: 'tier-0' | 'tier-1' | 'llm' | 'error';
    source: string;
    finalLabel: string;
    reason: string;
    failed?: boolean;
}

async function runAudit(values: {
    repo?: string;
    policy?: string;
    apply?: boolean;
    concurrency?: string;
    out?: string;
    model?: string;
}): Promise<void> {
    const repo = requireRepo(values.repo);
    const concurrency = values.concurrency ? Number(values.concurrency) : 4;
    if (!Number.isInteger(concurrency) || concurrency <= 0) {
        throw new Error(`Invalid --concurrency value: ${values.concurrency}`);
    }

    const apply = Boolean(values.apply);
    const policy = loadRiskPolicy(values.policy);
    const api = createGitHubApi(requireGitHubToken());
    const openPrs = await listOpenPrs(repo, api);

    const botPrs = openPrs.filter((pr) => isBotActor(pr.author, pr.authorIsBot));
    const humanPrs = openPrs.filter((pr) => !isBotActor(pr.author, pr.authorIsBot));

    if (apply) {
        await ensureRiskLabels(repo, api);
    }

    const rows = await mapWithConcurrency<(typeof humanPrs)[number], AuditRow>(
        humanPrs,
        concurrency,
        async (pr) => {
            try {
                const files = await fetchPrFiles(repo, pr.number, api);
                const pathEval = evaluatePaths(files, policy);
                const diff =
                    pathEval.decision === 'llm' ? await fetchPrDiff(repo, pr.number, api) : '';
                const classification = await classifyPr(files, diff, {
                    policy,
                    ...(values.model ? { model: values.model } : {}),
                });

                if (apply) {
                    await syncRiskLabel(repo, pr.number, classification.tier, pr.labels, api);
                }

                return {
                    prNumber: pr.number,
                    state: pr.isDraft ? 'Draft' : 'Open',
                    baseRef: pr.baseRef,
                    author: pr.author,
                    title: pr.title,
                    pathDecision: pathEval.decision,
                    source: classification.source,
                    finalLabel: classification.label,
                    reason: classification.reason,
                };
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                return {
                    prNumber: pr.number,
                    state: pr.isDraft ? 'Draft' : 'Open',
                    baseRef: pr.baseRef,
                    author: pr.author,
                    title: pr.title,
                    pathDecision: 'error',
                    source: 'error',
                    finalLabel: 'ERROR',
                    reason: message,
                    failed: true,
                };
            }
        },
    );

    const tier0Count = rows.filter((row) => row.finalLabel === RISK_LABELS[0]).length;
    const tier1Count = rows.filter((row) => row.finalLabel === RISK_LABELS[1]).length;
    const pathRuleCount = rows.filter((row) => row.source === 'path-rule').length;
    const llmCount = rows.filter((row) => row.source === 'llm').length;
    const errorCount = rows.filter((row) => row.failed).length;

    const lines = [
        `# Risk Classifier Audit (${repo})`,
        '',
        `- Mode: **${apply ? 'apply' : 'dry-run'}**`,
        `- Open PRs: **${openPrs.length}** (Excluded bot PRs: **${botPrs.length}**, Evaluated: **${humanPrs.length}**)`,
        `- Results: Tier 0 = **${tier0Count}**, Tier 1 = **${tier1Count}**, Errors = **${errorCount}**`,
        `- Classification Source: path-rule = **${pathRuleCount}**, llm = **${llmCount}**`,
        '',
        '| PR | State | Base | Author | Title | Path Rule | Source | Final Label | Reason |',
        '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
        ...rows.map(
            (row) =>
                `| #${row.prNumber} | ${row.state} | \`${escapeMarkdownCell(row.baseRef)}\` | @${escapeMarkdownCell(row.author)} | ${escapeMarkdownCell(row.title)} | ${row.pathDecision} | ${row.source} | \`${row.finalLabel}\` | ${escapeMarkdownCell(row.reason)} |`,
        ),
        '',
    ];

    const report = lines.join('\n');
    if (values.out) {
        writeFileSync(values.out, report, 'utf8');
    }
    process.stdout.write(report);

    if (errorCount > 0) {
        process.exitCode = 1;
    }
}

async function main(): Promise<void> {
    const { positionals, values } = parseArgs({
        allowPositionals: true,
        options: {
            files: { type: 'string' },
            'name-status-z': { type: 'string' },
            diff: { type: 'string' },
            out: { type: 'string' },
            model: { type: 'string' },
            repo: { type: 'string' },
            pr: { type: 'string' },
            summary: { type: 'string' },
            codeowners: { type: 'string' },
            policy: { type: 'string' },
            concurrency: { type: 'string' },
            'dry-run': { type: 'boolean' },
            apply: { type: 'boolean' },
        },
    });

    const [command, positionalArg] = positionals;

    switch (command) {
        case 'classify':
            await runClassify(values);
            return;
        case 'apply-label':
            await runApplyLabel(positionalArg, values);
            return;
        case 'gate':
            await runGate(values);
            return;
        case 'audit':
            await runAudit(values);
            return;
        default:
            throw new Error(USAGE);
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
