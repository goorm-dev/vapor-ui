// @vitest-environment node
import { createCompiler } from '@vanilla-extract/compiler';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const THEMES = path.resolve(__dirname, 'themes.css.ts');
/**
 * The CSS that `@vapor-ui/design-tokens/css` ships. Core reads design-tokens from its build, as
 * its `values` do, so rebuild design-tokens after editing raws; `turbo run test` builds it first.
 */
const TOKENS_CSS = createRequire(__filename).resolve('@vapor-ui/design-tokens/css');
const SELECTORS = {
    light: ":root, [data-vapor-theme='light']",
    dark: "[data-vapor-theme='dark']",
};

/** Custom property names declared in each innermost rule, keyed by its selector. */
function declaredNames(css: string): Map<string, string[]> {
    const out = new Map<string, string[]>();
    for (const [, selector, body] of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
        const names = [...body.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]);
        out.set(selector.trim().replace(/\s+/g, ' '), names.sort());
    }
    return out;
}

async function compileThemes(): Promise<string> {
    const cssByFile = new Map<string, string>();
    const compiler = createCompiler({
        root: path.resolve(__dirname, '../..'),
        enableFileWatcher: false,
        cssImportSpecifier: (filePath, css) => {
            cssByFile.set(filePath, css);
            return `${filePath}.vanilla.css`;
        },
    });
    try {
        await compiler.processVanillaFile(THEMES);
        const css = cssByFile.get(THEMES);
        if (css === undefined) throw new Error(`no CSS for ${THEMES} in ${[...cssByFile.keys()]}`);
        return css;
    } finally {
        await compiler.close();
    }
}

describe('core theme CSS and @vapor-ui/design-tokens', () => {
    it('declare the same variable names per theme block', async () => {
        const core = declaredNames(await compileThemes());
        const tokens = declaredNames(readFileSync(TOKENS_CSS, 'utf8'));

        for (const selector of Object.values(SELECTORS)) {
            expect(core.get(selector)?.length).toBeGreaterThan(0);
            expect(core.get(selector)).toEqual(tokens.get(selector));
        }
    });

    it('ship the scale and radius factor @property rules', async () => {
        const css = await compileThemes();

        expect(css).toContain('@property --vapor-scale-factor');
        expect(css).toContain('@property --vapor-radius-factor');
    });
});
