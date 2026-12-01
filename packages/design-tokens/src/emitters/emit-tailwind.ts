import type { Token, TokenModel } from '../model/token-model';

const INDENT = '    ';

const TYPOGRAPHY_MAP: Record<string, string> = {
    fontSize: 'text',
    fontWeight: 'font-weight',
    lineHeight: 'leading',
    letterSpacing: 'tracking',
    fontFamily: 'font',
};

/** Tailwind theme key for a token, or undefined when the preset skips it. */
function tailwindName(token: Token, spaceKeys: Set<string>): string | undefined {
    const [type, group, ...rest] = token.path;
    const key = rest.join('-');
    switch (token.category) {
        case 'primitive-color':
        case 'semantic-color':
            return token.path.join('-');
        case 'legacy-color':
            return undefined;
        case 'size':
            if (group === 'borderRadius') return `radius-${key}`;
            // space wins over dimension on a shared key
            if (group === 'dimension' && spaceKeys.has(key)) return undefined;
            return `spacing-${key}`;
        case 'shadow':
            return `shadow-${[group, ...rest].join('-')}`;
        case 'typography':
            if (!TYPOGRAPHY_MAP[group]) throw new Error(`no Tailwind key for ${token.name}`);
            return `${TYPOGRAPHY_MAP[group]}-${key}`;
        default:
            throw new Error(`unhandled token category for ${token.name} (${type})`);
    }
}

const ORDER: Token['category'][] = [
    'primitive-color',
    'semantic-color',
    'size',
    'shadow',
    'typography',
];

export function emitTailwind(model: TokenModel): string {
    const spaceKeys = new Set(
        model.filter((t) => t.path[1] === 'space').map((t) => t.path.slice(2).join('-')),
    );
    const sizeRank = (t: Token) => ['space', 'dimension', 'borderRadius'].indexOf(t.path[1]);
    const lines = ORDER.flatMap((category) =>
        model
            .filter((t) => t.category === category)
            .sort((a, b) => (category === 'size' ? sizeRank(a) - sizeRank(b) : 0))
            .flatMap((t) => {
                const name = tailwindName(t, spaceKeys);
                return name ? [`${INDENT}--${name}: var(${t.name});`] : [];
            }),
    );
    return `@theme {\n${lines.join('\n')}\n}\n`;
}
