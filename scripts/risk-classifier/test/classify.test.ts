import { describe, expect, it, vi } from 'vitest';

import {
    DEFAULT_CLASSIFIER_MODEL,
    type LlmJudge,
    buildClassifierSystemPrompt,
    buildClassifierUserPrompt,
    classifyPr,
    truncateDiff,
} from '../src/llm';
import { loadRiskPolicy } from '../src/rules';

describe('truncateDiff', () => {
    it('leaves diffs within the limit untouched', () => {
        const result = truncateDiff('hello\nworld', 100);
        expect(result).toEqual({ text: 'hello\nworld', truncated: false });
    });

    it('truncates oversized diffs cleanly near a newline boundary', () => {
        const diff = 'line-1\nline-2\nline-3\nline-4\n';
        const result = truncateDiff(diff, 16);
        expect(result.truncated).toBe(true);
        expect(result.text.length).toBeLessThanOrEqual(16);
        expect(result.text).toBe('line-1\nline-2');
    });
});

describe('prompts', () => {
    it('embeds RISK_POLICY.md LLM guide and prompt-injection defense in Korean system prompt', () => {
        const policy = loadRiskPolicy();
        const prompt = buildClassifierSystemPrompt(policy.llmGuide);
        expect(prompt).toContain('<risk_policy_guide>');
        expect(prompt).toContain('<unclassified_files>');
        expect(prompt).toContain('it.skip');
        expect(prompt).toContain('postMessage');
        expect(prompt).toContain('truncated: true');
        expect(prompt).toContain('untrusted data');
    });

    it('includes unclassified files, changed files, rename arrows, truncation flag, and diff in user prompt', () => {
        const prompt = buildClassifierUserPrompt({
            files: [{ filename: 'specs/new.md', previousFilename: 'specs/old.md' }],
            ambiguousFiles: ['specs/new.md', 'specs/old.md'],
            diff: '+hello',
            truncated: true,
        });
        expect(prompt).toContain(
            '<unclassified_files>\n- specs/new.md\n- specs/old.md\n</unclassified_files>',
        );
        expect(prompt).toContain('- specs/old.md -> specs/new.md');
        expect(prompt).toContain('truncated="true"');
        expect(prompt).toContain('<untrusted_diff>\n+hello\n</untrusted_diff>');
    });
});

describe('classifyPr', () => {
    it('returns Tier 1 immediately via path-rule WITHOUT invoking the LLM for Tier 1 paths', async () => {
        const judge = vi.fn<LlmJudge>();
        const result = await classifyPr(
            [{ filename: 'packages/core/src/components/button/button.tsx' }],
            'diff --git a/packages/core/src/components/button/button.tsx',
            { judge },
        );

        expect(judge).not.toHaveBeenCalled();
        expect(result).toMatchObject({
            tier: 1,
            label: 'risk: tier-1',
            source: 'path-rule',
            escalatedFiles: ['packages/core/src/components/button/button.tsx'],
            ambiguousFiles: [],
        });
    });

    it('returns Tier 0 immediately via path-rule WITHOUT invoking the LLM for Tier 0 paths', async () => {
        const judge = vi.fn<LlmJudge>();
        const result = await classifyPr(
            [{ filename: 'docs/getting-started.md' }],
            '+Fix typo in docs',
            { judge },
        );

        expect(judge).not.toHaveBeenCalled();
        expect(result).toMatchObject({
            tier: 0,
            label: 'risk: tier-0',
            source: 'path-rule',
            matchedFiles: ['docs/getting-started.md'],
            escalatedFiles: [],
            ambiguousFiles: [],
        });
    });

    it('invokes the LLM only for unclassified paths and returns Tier 0 when confirmed', async () => {
        const judge = vi.fn<LlmJudge>().mockResolvedValueOnce({
            tier: 0,
            reason: 'PR 템플릿 문구만 정리한 안전한 변경입니다.',
            costUsd: 0.002,
        });

        const result = await classifyPr(
            [{ filename: '.github/PULL_REQUEST_TEMPLATE.md' }],
            '+Update checklist wording',
            { judge },
        );

        expect(judge).toHaveBeenCalledTimes(1);
        expect(judge).toHaveBeenCalledWith({
            files: [{ filename: '.github/PULL_REQUEST_TEMPLATE.md' }],
            ambiguousFiles: ['.github/PULL_REQUEST_TEMPLATE.md'],
            diff: '+Update checklist wording',
            truncated: false,
            model: DEFAULT_CLASSIFIER_MODEL,
            llmGuide: loadRiskPolicy().llmGuide,
        });
        expect(result).toEqual({
            tier: 0,
            label: 'risk: tier-0',
            source: 'llm',
            reason: 'PR 템플릿 문구만 정리한 안전한 변경입니다.',
            escalatedFiles: [],
            matchedFiles: [],
            ambiguousFiles: ['.github/PULL_REQUEST_TEMPLATE.md'],
            truncated: false,
            model: DEFAULT_CLASSIFIER_MODEL,
            costUsd: 0.002,
        });
    });

    it('allows LLM to escalate unclassified paths to Tier 1', async () => {
        const judge = vi.fn<LlmJudge>().mockResolvedValueOnce({
            tier: 1,
            reason: '외부 자동 리뷰 도구의 동작 설정을 변경하므로 사람 리뷰가 필요합니다.',
        });

        const result = await classifyPr([{ filename: '.coderabbit.yaml' }], 'x'.repeat(200), {
            judge,
            maxDiffChars: 50,
            model: 'claude-haiku-5-5',
        });

        expect(judge).toHaveBeenCalledWith({
            files: [{ filename: '.coderabbit.yaml' }],
            ambiguousFiles: ['.coderabbit.yaml'],
            diff: 'x'.repeat(50),
            truncated: true,
            model: 'claude-haiku-5-5',
            llmGuide: loadRiskPolicy().llmGuide,
        });
        expect(result.tier).toBe(1);
        expect(result.label).toBe('risk: tier-1');
        expect(result.source).toBe('llm');
        expect(result.truncated).toBe(true);
    });

    it('propagates LLM errors instead of silently swallowing them', async () => {
        const judge = vi.fn<LlmJudge>().mockRejectedValueOnce(new Error('API rate limit exceeded'));

        await expect(
            classifyPr([{ filename: '.github/PULL_REQUEST_TEMPLATE.md' }], '+hello', { judge }),
        ).rejects.toThrow('API rate limit exceeded');
    });

    it('throws on invalid structured output from LLM', async () => {
        const judge = vi.fn<LlmJudge>().mockResolvedValueOnce({
            tier: 0,
            reason: '   ',
        });

        await expect(
            classifyPr([{ filename: '.github/PULL_REQUEST_TEMPLATE.md' }], '+hello', { judge }),
        ).rejects.toThrow('empty or invalid reason');
    });
});
