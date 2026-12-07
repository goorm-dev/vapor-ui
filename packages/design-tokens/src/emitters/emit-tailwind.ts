import type { Token, TokenModel } from '../model/token-model';

const INDENT = '    ';

/** `@theme` namespaces in output order. Every key is prefixed `v-` (`--color-v-gray-100`). */
const THEME_ORDER = [
    'color',
    'spacing',
    'radius',
    'font',
    'text',
    'font-weight',
    'leading',
    'tracking',
    'shadow',
] as const;

type ThemeNamespace = (typeof THEME_ORDER)[number];

/** Size and typography groups that reach `@theme`. `size.dimension` is left out on purpose. */
const GROUP_NAMESPACE: Record<string, ThemeNamespace> = {
    space: 'spacing',
    borderRadius: 'radius',
    fontFamily: 'font',
    fontSize: 'text',
    fontWeight: 'font-weight',
    lineHeight: 'leading',
    letterSpacing: 'tracking',
};

/** Semantic color roles become `@utility` rules, not `@theme` colors. */
const ROLE_UTILITY: Record<string, { prefix: string; property: string }> = {
    background: { prefix: 'bg', property: 'background-color' },
    foreground: { prefix: 'text', property: 'color' },
    border: { prefix: 'border', property: 'border-color' },
};

/** Tailwind-only utility names that point at an existing token: `text-v-logo` → `foreground.normal`. */
const UTILITY_ALIASES: Record<string, Record<string, string>> = {
    foreground: { logo: 'normal' },
};

/** `000` → `0`, `025` → `25`; names keep their segments as they are. */
function themeKey(segments: readonly string[]): string {
    return segments.map((s) => s.replace(/^0+(?=\d)/, '')).join('-');
}

function themeEntry(token: Token): { namespace: ThemeNamespace; key: string } | undefined {
    const [, group, ...rest] = token.path;
    switch (token.category) {
        case 'primitive-color':
            return { namespace: 'color', key: themeKey(token.path.slice(1)) };
        case 'shadow':
            return { namespace: 'shadow', key: themeKey(token.path.slice(1)) };
        case 'size':
            if (group === 'dimension') return undefined;
            if (!GROUP_NAMESPACE[group]) throw new Error(`no Tailwind key for ${token.name}`);
            return { namespace: GROUP_NAMESPACE[group], key: themeKey(rest) };
        case 'typography':
            if (!GROUP_NAMESPACE[group]) throw new Error(`no Tailwind key for ${token.name}`);
            return { namespace: GROUP_NAMESPACE[group], key: themeKey(rest) };
        case 'semantic-color':
        case 'legacy-color':
            return undefined;
        default:
            throw new Error(`unhandled token category for ${token.name}`);
    }
}

function utility(name: string, property: string, tokenName: string): string {
    return `@utility ${name} {\n${INDENT}${property}: var(${tokenName});\n}`;
}

function colorUtility(token: Token): string {
    const [, role, name] = token.path;
    const target = ROLE_UTILITY[role];
    if (!target) throw new Error(`no Tailwind utility for ${token.name}`);
    return utility(`${target.prefix}-v-${name}`, target.property, token.name);
}

function aliasUtilities(model: TokenModel): string[] {
    return Object.entries(UTILITY_ALIASES).flatMap(([role, aliases]) =>
        Object.entries(aliases).map(([alias, name]) => {
            const token = model.find((t) => t.path[1] === role && t.path[2] === name);
            if (!token) throw new Error(`Tailwind alias ${alias}: no ${role} ${name}`);
            const { prefix, property } = ROLE_UTILITY[role];
            return utility(`${prefix}-v-${alias}`, property, token.name);
        }),
    );
}

export function emitTailwind(model: TokenModel): string {
    const theme = model
        .flatMap((t) => {
            const entry = themeEntry(t);
            return entry ? [{ ...entry, token: t }] : [];
        })
        // stable sort: tokens keep model order within a namespace
        .sort((a, b) => THEME_ORDER.indexOf(a.namespace) - THEME_ORDER.indexOf(b.namespace))
        .map(
            ({ namespace, key, token }) => `${INDENT}--${namespace}-v-${key}: var(${token.name});`,
        );

    const utilities = [
        ...model
            .filter((t) => t.category === 'semantic-color' || t.category === 'legacy-color')
            .map(colorUtility),
        ...aliasUtilities(model),
    ];

    return `@theme {\n${theme.join('\n')}\n}\n${utilities.join('\n')}\n`;
}
