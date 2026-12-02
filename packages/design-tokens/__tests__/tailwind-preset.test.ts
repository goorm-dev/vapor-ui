import { describe, expect, it } from 'vitest';

import { emitCss } from '~/emitters/emit-css';
import { emitTailwind } from '~/emitters/emit-tailwind';
import { LEGACY_ALIASES } from '~/inputs/legacy-aliases';
import { buildTokenModel } from '~/model/token-model';
import { loadRaws } from '~/scripts/load-raws';

const VAR_REF_RE = /var\(--vapor-([A-Za-z0-9-]+)\)/g;
const VAR_DECL_RE = /^\s*(--vapor-[A-Za-z0-9-]+)\s*:/gm;

describe('emit-tailwind preset', () => {
    const model = buildTokenModel(loadRaws(), LEGACY_ALIASES);
    const tailwind = emitTailwind(model);
    const css = emitCss(model);

    it('wraps output in a @theme block', () => {
        expect(tailwind).toMatch(/^@theme \{\n/);
        expect(tailwind.trimEnd()).toMatch(/\}$/);
    });

    it('references only vapor vars declared by emit-css (no dangling references)', () => {
        const declared = new Set<string>();
        for (const m of css.matchAll(VAR_DECL_RE)) declared.add(m[1]);

        const dangling: string[] = [];
        for (const m of tailwind.matchAll(VAR_REF_RE)) {
            const name = `--vapor-${m[1]}`;
            if (!declared.has(name)) dangling.push(name);
        }
        expect(dangling).toEqual([]);
    });

    it('maps size.space to --spacing-v-* without leading zeros, and leaves size.dimension out', () => {
        const spacing = [...tailwind.matchAll(/--spacing-v-([A-Za-z0-9]+)\s*:\s*([^;]+);/g)];
        expect(spacing.map((m) => m[1])).toEqual(
            expect.arrayContaining(['0', '25', '50', '75', '100', '900']),
        );
        expect(spacing.every((m) => m[2].startsWith('var(--vapor-size-space-'))).toBe(true);
    });

    it('maps shadow to --shadow-v-*', () => {
        expect(tailwind).toContain('--shadow-v-sm: var(--vapor-shadow-sm);');
    });

    it('writes semantic colors as @utility rules and adds text-v-logo', () => {
        expect(tailwind).toContain(
            '@utility bg-v-primary {\n    background-color: var(--vapor-color-background-primary);\n}',
        );
        expect(tailwind).toContain(
            '@utility text-v-logo {\n    color: var(--vapor-color-foreground-normal);\n}',
        );
        expect(tailwind).not.toMatch(/--color-v-background/);
    });
});
