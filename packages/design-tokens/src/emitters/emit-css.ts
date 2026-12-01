import type { TokenModel } from '../model/token-model';

const INDENT = '    ';

/** Same order `@vapor-ui/core` declares in `styles/layers.css.ts`. */
const LAYER_ORDER = '@layer vapor.theme, vapor.reset, vapor.components, vapor.utilities;';

/** Mirrors `@vapor-ui/core` `styles/variables.css.ts`. `@property` is invalid inside `@layer`. */
const FACTOR_PROPERTIES = ['--vapor-scale-factor', '--vapor-radius-factor'].map(
    (name) => `@property ${name} {
    syntax: '<number>';
    inherits: true;
    initial-value: 1;
}`,
);

function formatBlock(selector: string, lines: string[]): string {
    return `${selector} {\n${lines.join('\n')}\n}`;
}

function indent(block: string): string {
    return block.replace(/^(?=.)/gm, INDENT);
}

export function emitCss(model: TokenModel): string {
    const light = model.map((t) => `${INDENT}${t.name}: ${t.light};`);
    const dark = model
        .filter((t) => t.dark !== undefined)
        .map((t) => `${INDENT}${t.name}: ${t.dark};`);

    const themes = [
        formatBlock(":root,\n[data-vapor-theme='light']", light),
        formatBlock("[data-vapor-theme='dark']", dark),
    ].join('\n\n');

    return (
        [LAYER_ORDER, ...FACTOR_PROPERTIES, `@layer vapor.theme {\n${indent(themes)}\n}`].join(
            '\n\n',
        ) + '\n'
    );
}
