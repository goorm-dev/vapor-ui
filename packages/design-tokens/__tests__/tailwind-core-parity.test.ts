import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { compile } from 'tailwindcss';
import { beforeAll, describe, expect, it } from 'vitest';

import { emitTailwind } from '~/emitters/emit-tailwind';
import { LEGACY_ALIASES } from '~/inputs/legacy-aliases';
import { buildTokenModel } from '~/model/token-model';
import { loadRaws } from '~/scripts/load-raws';

/**
 * The fixture is `@vapor-ui/core`'s `tailwind.css` as core built it before design-tokens took
 * over the preset (core `dist/styles/tailwind-preset.css.ts.vanilla.css`). Core users must keep
 * every class it generated, with the same declarations.
 */
const FIXTURE = readFileSync(
    path.join(import.meta.dirname, 'fixtures/core-tailwind-preset.css'),
    'utf8',
);

const require = createRequire(import.meta.url);

/** Utilities that read each `@theme` namespace, enough to prove every theme key resolves. */
const NAMESPACE_UTILITIES: Record<string, string[]> = {
    color: ['bg', 'text', 'border'],
    spacing: ['p', 'gap'],
    radius: ['rounded'],
    font: ['font'],
    text: ['text'],
    'font-weight': ['font'],
    leading: ['leading'],
    tracking: ['tracking'],
    shadow: ['shadow'],
};

function candidates(preset: string): string[] {
    const fromTheme = [...preset.matchAll(/^\s*--([a-z-]+?)-v-([\w-]+)\s*:/gm)].flatMap(
        ([, namespace, key]) => {
            const utilities = NAMESPACE_UTILITIES[namespace];
            if (!utilities) throw new Error(`no utility for --${namespace}-v-${key}`);
            return utilities.map((u) => `${u}-v-${key}`);
        },
    );
    const fromUtility = [...preset.matchAll(/@utility ([\w-]+)/g)].map((m) => m[1]);
    return [...new Set([...fromTheme, ...fromUtility])];
}

async function build(preset: string, classes: string[]): Promise<string> {
    const input = `@import 'tailwindcss/theme.css';\n${preset}\n@tailwind utilities;\n`;
    const compiler = await compile(input, {
        base: import.meta.dirname,
        loadStylesheet: async (id, base) => {
            const file = require.resolve(id, { paths: [base] });
            return { path: file, base: path.dirname(file), content: readFileSync(file, 'utf8') };
        },
    });
    return compiler.build(classes);
}

/**
 * Declarations of every single-class rule in `css`, with each `var(--…-v-…)` replaced by its
 * compiled `@theme` value, so it does not matter whether a preset declares a color in `@theme`
 * or in a `@utility`.
 */
function declarationsByClass(css: string): Map<string, string[]> {
    const theme = new Map<string, string>();
    const rules = new Map<string, string[]>();
    for (const [, selector, body] of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
        const declarations = body
            .split(';')
            .map((d) => d.trim())
            .filter(Boolean);
        const sel = selector.trim();
        if (sel === ':root, :host') {
            for (const d of declarations) {
                const i = d.indexOf(':');
                theme.set(d.slice(0, i).trim(), d.slice(i + 1).trim());
            }
        } else if (/^\.[\w-]+$/.test(sel)) {
            rules.set(sel.slice(1), declarations);
        }
    }
    const resolve = (value: string): string =>
        value.replace(/var\((--[\w-]+-v-[\w-]+)\)/g, (ref, name: string) =>
            theme.has(name) ? resolve(theme.get(name)!) : ref,
        );
    return new Map([...rules].map(([cls, decls]) => [cls, decls.map(resolve)]));
}

describe('design-tokens Tailwind preset vs the core preset it replaces', () => {
    const emitted = emitTailwind(buildTokenModel(loadRaws(), LEGACY_ALIASES));
    const fixtureClasses = candidates(FIXTURE);
    const emittedClasses = candidates(emitted);
    let before: Map<string, string[]>;
    let after: Map<string, string[]>;

    beforeAll(async () => {
        before = declarationsByClass(await build(FIXTURE, fixtureClasses));
        after = declarationsByClass(await build(emitted, fixtureClasses));
    });

    it('the fixture generates every class it defines', () => {
        expect(fixtureClasses.filter((c) => !before.has(c))).toEqual([]);
    });

    // The preset still uses the unprefixed scheme; the next commit flips this to `it`.
    it.fails('generates every core class with the same declarations', () => {
        const diff = fixtureClasses
            .filter((c) => JSON.stringify(before.get(c)) !== JSON.stringify(after.get(c)))
            .map((c) => ({ class: c, core: before.get(c), designTokens: after.get(c) }));
        expect(diff).toEqual([]);
    });

    it('adds no class beyond the core preset except shadow-v-*', () => {
        const added = emittedClasses.filter(
            (c) => !fixtureClasses.includes(c) && !c.startsWith('shadow-v-'),
        );
        expect(added).toEqual([]);
    });
});
