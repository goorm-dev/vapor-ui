import { format, resolveConfig } from 'prettier';

import type { Token, TokenModel } from '../model/token-model';

type ValuesTree = Record<string, unknown>;

/** Nest tokens by `path.slice(drop)`, keeping model order. */
function nest(tokens: readonly Token[], drop: number, pick: (t: Token) => string): ValuesTree {
    const out: ValuesTree = {};
    for (const token of tokens) {
        const keys = token.path.slice(drop);
        let node = out;
        for (const key of keys.slice(0, -1)) node = (node[key] ??= {}) as ValuesTree;
        node[keys[keys.length - 1]] = pick(token);
    }
    return out;
}

const light = (t: Token) => t.light;
const dark = (t: Token) => {
    if (t.dark === undefined) throw new Error(`${t.name} has no dark value`);
    return t.dark;
};
const cssVar = (t: Token) => `var(${t.name})`;

function buildTree(model: TokenModel, pick: (t: Token) => string): ValuesTree {
    const under = (...prefix: string[]) =>
        model.filter((t) => prefix.every((segment, i) => t.path[i] === segment));
    return {
        color: nest(
            model.filter((t) => t.path[0] === 'color'),
            1,
            pick,
        ),
        space: nest(under('size', 'space'), 2, pick),
        dimension: nest(under('size', 'dimension'), 2, pick),
        borderRadius: nest(under('size', 'borderRadius'), 2, pick),
        shadow: nest(under('shadow'), 1, pick),
        typography: nest(under('typography'), 1, pick),
    };
}

const BASIC_PALETTE_NAMES = [
    'black',
    'white',
    'canvas',
    'red',
    'pink',
    'grape',
    'violet',
    'blue',
    'cobalt',
    'cyan',
    'green',
    'lime',
    'yellow',
    'orange',
    'gray',
] as const;

function buildBasicColors(model: TokenModel, pick: (t: Token) => string): ValuesTree {
    const nested = nest(
        model.filter((t) => t.category === 'primitive-color'),
        1,
        pick,
    );
    const out: ValuesTree = {};
    for (const palette of BASIC_PALETTE_NAMES) {
        if (nested[palette] !== undefined) out[palette] = nested[palette];
    }
    return out;
}

function buildSemanticColors(model: TokenModel, pick: (t: Token) => string): ValuesTree {
    return nest(
        model.filter((t) => t.category === 'semantic-color' || t.category === 'legacy-color'),
        1,
        pick,
    );
}

const HEADER =
    '// Generated from raws by `pnpm generate:api` in @vapor-ui/design-tokens. Do not edit.';

const constant = (name: string, value: unknown) =>
    `export const ${name} = ${JSON.stringify(value)} as const;`;

/**
 * Source of `src/generated/tokens.ts`, Prettier-formatted with the repo config.
 * `filepath` locates that config and picks the TypeScript parser.
 */
export async function emitTs(model: TokenModel, filepath: string): Promise<string> {
    const lightBasicColors = buildBasicColors(model, light);
    const source = [
        HEADER,
        constant('values', buildTree(model, light)),
        constant('vars', buildTree(model, cssVar)),
        constant('BASE_BASIC_COLORS', {
            black: lightBasicColors.black,
            white: lightBasicColors.white,
        }),
        constant('LIGHT_BASIC_COLORS', lightBasicColors),
        constant('DARK_BASIC_COLORS', buildBasicColors(model, dark)),
        constant('LIGHT_SEMANTIC_COLORS', buildSemanticColors(model, light)),
        constant('DARK_SEMANTIC_COLORS', buildSemanticColors(model, dark)),
        '/**\n' +
            ' * @deprecated Migration shim. Phase B raws regen fills in bare/weak/strong\n' +
            ' * semantic keys, staticWhite/Black, canvas role tokens, and gray-025.\n' +
            ' */\n' +
            'export type BasicColorPalette = typeof LIGHT_BASIC_COLORS;',
    ].join('\n\n');

    const config = await resolveConfig(filepath);
    return format(source, { ...config, filepath });
}
