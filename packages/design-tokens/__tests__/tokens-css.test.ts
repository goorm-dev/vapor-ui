import { describe, expect, it } from 'vitest';

import { emitCss } from '~/emitters/emit-css';
import { LEGACY_ALIASES } from '~/inputs/legacy-aliases';
import { buildTokenModel } from '~/model/token-model';
import { loadRaws } from '~/scripts/load-raws';

interface Rule {
    prelude: string;
    body?: string;
}

/** Top-level statements and blocks, split by brace depth. Enough for emitCss output. */
function topLevelRules(css: string): Rule[] {
    const rules: Rule[] = [];
    let depth = 0;
    let start = 0;
    let bodyStart = 0;
    for (let i = 0; i < css.length; i++) {
        const ch = css[i];
        if (ch === '{' && depth++ === 0) bodyStart = i + 1;
        else if (ch === '}' && --depth === 0) {
            const prelude = css.slice(start, bodyStart - 1).trim();
            rules.push({ prelude, body: css.slice(bodyStart, i) });
            start = i + 1;
        } else if (ch === ';' && depth === 0) {
            rules.push({ prelude: css.slice(start, i + 1).trim() });
            start = i + 1;
        }
    }
    expect(depth).toBe(0);
    expect(css.slice(start).trim()).toBe('');
    return rules;
}

const declaredNames = (block: string) =>
    [...block.matchAll(/^\s*(--vapor-[\w-]+)\s*:/gm)].map((m) => m[1]);

describe('tokens.css', () => {
    const css = emitCss(buildTokenModel(loadRaws(), LEGACY_ALIASES));
    const rules = topLevelRules(css);

    it('declares the vapor layer order first, matching @vapor-ui/core', () => {
        expect(rules[0]).toEqual({
            prelude: '@layer vapor.theme, vapor.reset, vapor.components, vapor.utilities;',
        });
    });

    it('registers both factor properties outside any layer', () => {
        for (const name of ['--vapor-scale-factor', '--vapor-radius-factor']) {
            const matches = rules.filter((r) => r.prelude === `@property ${name}`);
            expect(matches).toHaveLength(1);
            const descriptors = matches[0].body!.replace(/\s+/g, ' ').trim();
            expect(descriptors).toBe("syntax: '<number>'; inherits: true; initial-value: 1;");
        }
        expect(rules.filter((r) => r.prelude.startsWith('@property'))).toHaveLength(2);
    });

    it('puts every theme declaration inside @layer vapor.theme', () => {
        const blocks = rules.filter(
            (r) => r.body !== undefined && !r.prelude.startsWith('@property'),
        );
        expect(blocks.map((r) => r.prelude)).toEqual(['@layer vapor.theme']);

        const themes = topLevelRules(blocks[0].body!);
        expect(themes.map((r) => r.prelude.replace(/\s+/g, ' '))).toEqual([
            ":root, [data-vapor-theme='light']",
            "[data-vapor-theme='dark']",
        ]);
    });

    it('declares each variable once per theme block', () => {
        const layer = rules.find((r) => r.prelude === '@layer vapor.theme')!;
        for (const { body } of topLevelRules(layer.body!)) {
            const names = declaredNames(body!);
            expect(names.length).toBeGreaterThan(0);
            expect(names.length).toBe(new Set(names).size);
        }
    });
});
