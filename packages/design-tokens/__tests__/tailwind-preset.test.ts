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

    it('unions size.space + size.dimension into --spacing-*', () => {
        const spacingKeys = [...tailwind.matchAll(/--spacing-([A-Za-z0-9]+)\s*:/g)].map(
            (m) => m[1],
        );
        expect(spacingKeys).toContain('000');
        expect(spacingKeys).toContain('900');
        expect(spacingKeys).toContain('025');
    });
});
