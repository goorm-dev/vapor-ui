import { describe, expect, it } from 'vitest';

import { emitCss } from '~/emitters/emit-css';
import { vars } from '~/index';
import { LEGACY_ALIASES } from '~/inputs/legacy-aliases';
import { buildTokenModel } from '~/model/token-model';
import { loadRaws } from '~/scripts/load-raws';

import { expectedDarkVarNames, expectedLightVarNames } from './expected-core-names';

const VAR_DECL_RE = /^\s*(--vapor-[A-Za-z0-9-]+)\s*:/gm;

interface Blocks {
    light: Set<string>;
    dark: Set<string>;
}

function splitBlocks(css: string): Blocks {
    const lightMatch = css.match(/:root,\s*\[data-vapor-theme='light'\]\s*\{([\s\S]*?)\n\s*\}/);
    const darkMatch = css.match(/\[data-vapor-theme='dark'\]\s*\{([\s\S]*?)\n\s*\}/);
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
    const css = emitCss(buildTokenModel(loadRaws(), LEGACY_ALIASES));
    const emitted = splitBlocks(css);

    it('emits no CSS variable names that core does not declare (light)', () => {
        expect(diff(emitted.light, expectedLightVarNames)).toEqual([]);
    });
    it('emits no CSS variable names that core does not declare (dark)', () => {
        expect(diff(emitted.dark, expectedDarkVarNames)).toEqual([]);
    });
    it('covers every core-declared CSS variable (light)', () => {
        expect(diff(expectedLightVarNames, emitted.light)).toEqual([]);
    });
    it('covers every core-declared CSS variable (dark)', () => {
        expect(diff(expectedDarkVarNames, emitted.dark)).toEqual([]);
    });
    it('public vars object mirrors emit-css light names 1:1', () => {
        const leaves = (node: unknown): string[] =>
            typeof node === 'string' ? [node] : Object.values(node as object).flatMap(leaves);
        const jsNames = new Set(leaves(vars).map((v) => v.replace(/^var\((.+)\)$/, '$1')));
        expect(diff(jsNames, emitted.light)).toEqual([]);
        expect(diff(emitted.light, jsNames)).toEqual([]);
    });
});
