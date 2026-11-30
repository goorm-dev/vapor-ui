import { describe, expect, it } from 'vitest';

import { emitCss } from '~/emitters/emit-css';
import { emitJs } from '~/emitters/emit-js';
import { EXTRA_TOKENS } from '~/inputs/raws-meta';
import { loadRaws } from '~/scripts/load-raws';

import { expectedDarkVarNames, expectedLightVarNames } from './expected-core-names';
import { KNOWN_PHASE_B_GAPS_DARK, KNOWN_PHASE_B_GAPS_LIGHT } from './known-phase-b-gaps';

const VAR_DECL_RE = /^\s*(--vapor-[A-Za-z0-9-]+)\s*:/gm;

interface Blocks {
    light: Set<string>;
    dark: Set<string>;
}

function splitBlocks(css: string): Blocks {
    const lightMatch = css.match(
        /:root,\s*\[data-vapor-theme='light'\]\s*\{([\s\S]*?)\n\}/,
    );
    const darkMatch = css.match(/\[data-vapor-theme='dark'\]\s*\{([\s\S]*?)\n\}/);
    if (!lightMatch || !darkMatch) {
        throw new Error('emitCss did not produce the expected light + dark blocks');
    }
    return {
        light: extractNames(lightMatch[1]),
        dark: extractNames(darkMatch[1]),
    };
}

function extractNames(block: string): Set<string> {
    const names = new Set<string>();
    for (const match of block.matchAll(VAR_DECL_RE)) {
        names.add(match[1]);
    }
    return names;
}

function diff(a: Set<string>, b: Set<string>): string[] {
    return [...a].filter((x) => !b.has(x)).sort();
}

describe('emit-css parity with @vapor-ui/core', () => {
    const css = emitCss(loadRaws(), EXTRA_TOKENS);
    const emitted = splitBlocks(css);

    it('emits no CSS variable names that core does not declare (light)', () => {
        expect(diff(emitted.light, expectedLightVarNames)).toEqual([]);
    });
    it('emits no CSS variable names that core does not declare (dark)', () => {
        expect(diff(emitted.dark, expectedDarkVarNames)).toEqual([]);
    });
    it('covers every core-declared CSS variable (light)', () => {
        expect(diff(expectedLightVarNames, emitted.light)).toEqual(
            [...KNOWN_PHASE_B_GAPS_LIGHT].sort(),
        );
    });
    it('covers every core-declared CSS variable (dark)', () => {
        expect(diff(expectedDarkVarNames, emitted.dark)).toEqual(
            [...KNOWN_PHASE_B_GAPS_DARK].sort(),
        );
    });
    it('emit-js vars object mirrors emit-css light names 1:1', () => {
        const js = emitJs(loadRaws(), EXTRA_TOKENS);
        const varsSection = extractConstSource(js.code, 'vars');
        const varsRe = /"var\(--vapor-([^)]+)\)"/g;
        const jsNames = new Set<string>();
        for (const match of varsSection.matchAll(varsRe)) {
            jsNames.add(`--vapor-${match[1]}`);
        }
        expect(diff(jsNames, emitted.light)).toEqual([]);
        expect(diff(emitted.light, jsNames)).toEqual([]);
    });
});

function extractConstSource(code: string, name: string): string {
    const re = new RegExp(`export const ${name} =([\\s\\S]*?)^};`, 'm');
    const match = code.match(re);
    if (!match) throw new Error(`could not find const ${name} in emit-js output`);
    return match[1];
}
