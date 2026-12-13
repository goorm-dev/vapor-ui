import { describe, expect, it, vi } from 'vitest';

import {
    DEFAULT_CLASSIFIER_MODEL,
    type LlmJudge,
    buildClassifierSystemPrompt,
    buildClassifierUserPrompt,
    classifyPr,
    truncateDiff,
} from '../src/llm';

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
    it('includes escalation triggers and prompt-injection defense in Korean system prompt', () => {
        const prompt = buildClassifierSystemPrompt();
        expect(prompt).toContain('it.skip');
        expect(prompt).toContain('apps/figma-plugin/src');
        expect(prompt).toContain('apps/website/content/**');
        expect(prompt).toContain('truncated: true');
        expect(prompt).toContain('untrusted data');
    });

    it('includes changed files, rename arrows, truncation flag, and diff in user prompt', () => {
        const prompt = buildClassifierUserPrompt({
            files: [{ filename: 'docs/new.md', previousFilename: 'docs/old.md' }],
            diff: '+hello',
            truncated: true,
        });
        expect(prompt).toContain('- docs/old.md -> docs/new.md');
        expect(prompt).toContain('truncated="true"');
        expect(prompt).toContain('<untrusted_diff>\n+hello\n</untrusted_diff>');
    });
});

describe('classifyPr', () => {
    it('returns Tier 1 immediately via path-rule WITHOUT invoking the LLM when path floor is 1', async () => {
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
        });
    });

    it('invokes the LLM when all paths pass Tier 0 allowlist and returns Tier 0 when confirmed', async () => {
        const judge = vi.fn<LlmJudge>().mockResolvedValueOnce({
            tier: 0,
            reason: '문서 오타 수정으로 안전한 변경입니다.',
            costUsd: 0.002,
        });

        const result = await classifyPr(
            [{ filename: 'docs/getting-started.md' }],
            '+Fix typo in docs',
            { judge },
        );

        expect(judge).toHaveBeenCalledTimes(1);
        expect(judge).toHaveBeenCalledWith({
            files: [{ filename: 'docs/getting-started.md' }],
            diff: '+Fix typo in docs',
            truncated: false,
            model: DEFAULT_CLASSIFIER_MODEL,
        });
        expect(result).toEqual({
            tier: 0,
            label: 'risk: tier-0',
            source: 'llm',
            reason: '문서 오타 수정으로 안전한 변경입니다.',
            escalatedFiles: [],
            matchedFiles: ['docs/getting-started.md'],
            truncated: false,
            model: DEFAULT_CLASSIFIER_MODEL,
            costUsd: 0.002,
        });
    });

    it('allows LLM to escalate Tier 0 path PR to Tier 1 (e.g., disabled test or truncated diff)', async () => {
        const judge = vi.fn<LlmJudge>().mockResolvedValueOnce({
            tier: 1,
            reason: '기존 테스트를 it.skip으로 비활성화하여 사람 리뷰가 필요합니다.',
        });

        const result = await classifyPr(
            [{ filename: 'packages/core/src/button.test.tsx' }],
            'x'.repeat(200),
            { judge, maxDiffChars: 50, model: 'claude-haiku-5-5' },
        );

        expect(judge).toHaveBeenCalledWith({
            files: [{ filename: 'packages/core/src/button.test.tsx' }],
            diff: 'x'.repeat(50),
            truncated: true,
            model: 'claude-haiku-5-5',
        });
        expect(result.tier).toBe(1);
        expect(result.label).toBe('risk: tier-1');
        expect(result.source).toBe('llm');
        expect(result.truncated).toBe(true);
    });

    it('propagates LLM errors instead of silently swallowing them', async () => {
        const judge = vi.fn<LlmJudge>().mockRejectedValueOnce(new Error('API rate limit exceeded'));

        await expect(
            classifyPr([{ filename: 'docs/guide.md' }], '+hello', { judge }),
        ).rejects.toThrow('API rate limit exceeded');
    });

    it('throws on invalid structured output from LLM', async () => {
        const judge = vi.fn<LlmJudge>().mockResolvedValueOnce({
            tier: 0,
            reason: '   ',
        });

        await expect(
            classifyPr([{ filename: 'docs/guide.md' }], '+hello', { judge }),
        ).rejects.toThrow('empty or invalid reason');
    });
});
