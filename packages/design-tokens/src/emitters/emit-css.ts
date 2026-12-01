import type { TokenModel } from '../model/token-model';

const INDENT = '    ';

function formatBlock(selector: string, lines: string[]): string {
    return `${selector} {\n${lines.join('\n')}\n}`;
}

export function emitCss(model: TokenModel): string {
    const light = model.map((t) => `${INDENT}${t.name}: ${t.light};`);
    const dark = model
        .filter((t) => t.dark !== undefined)
        .map((t) => `${INDENT}${t.name}: ${t.dark};`);

    return (
        [
            formatBlock(":root,\n[data-vapor-theme='light']", light),
            formatBlock("[data-vapor-theme='dark']", dark),
        ].join('\n\n') + '\n'
    );
}
