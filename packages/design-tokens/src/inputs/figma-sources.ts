/**
 * What `pnpm generate` reads from Figma. Only these collections, modes and
 * name prefixes become raws; everything else in the files is ignored. CSS names
 * come from the variable names by rule, not from codeSyntax.
 */
export const FIGMA_SOURCES = {
    files: {
        foundation: 'GrYPCNbSqF8WUvJ6238yb0',
        primitives: 'ujOg3BMgdL6jjXzfiAVFZE',
    },
    /**
     * Primitives file, single mode. `light/…` fills the light raws, `dark/…`
     * the dark raws, `base/…` both. Every variable becomes `--vapor-color-<last segment>`.
     */
    primitives: { collection: '⚙️Primitives' },
    /**
     * Primitives that Figma stores as literals but CSS emits as a reference to
     * another primitive of the same theme, keyed by CSS name after
     * `--vapor-color-`. Extraction fails when the Figma literal differs from the
     * referenced primitive.
     */
    primitiveRefs: {
        canvas: { light: 'gray-000', dark: 'gray-025' },
    } as Record<string, Partial<Record<'light' | 'dark', string>>>,
    /**
     * Semantic colors. `<role>/…/<last>` becomes `--vapor-color-<last>` when
     * `<last>` starts with `<role>-`, else `--vapor-color-<role>-<last>`.
     */
    color: {
        collections: ['● Token/Color', '● Token/Color(goorm)'],
        modes: { light: 'light', dark: 'dark' },
        include: ['background/', 'foreground/', 'border/'],
        exclude: ['foreground/logo/'],
    },
    /* Sizes and typography: `--vapor-<last segment>`. */
    scaling: {
        collection: '● Token/Scaling',
        mode: 'scaling-100',
        include: ['size/', 'typography/'],
    },
    radius: { collection: '● Token/Radius', mode: 'md' },
    /** Single-mode collection. */
    typography: { collection: '● Token/Typography' },
    shadow: {
        /** Effect style name → token name after `--vapor-shadow-`. */
        styles: {
            'Box-shadow/$box-shadow-sm': 'sm',
            'Box-shadow/$box-shadow': 'md',
            'Box-shadow/$box-shadow-lg': 'lg',
            'Box-shadow/$box-shadow-xl': 'xl',
        },
    },
} as const;

export type RawFileName =
    | 'primitive-color.light'
    | 'primitive-color.dark'
    | 'semantic-color.light'
    | 'semantic-color.dark'
    | 'border-radius'
    | 'dimension'
    | 'space'
    | 'typography'
    | 'shadow';

export type NonColorType = 'dimension' | 'fontWeight' | 'fontFamily';

/**
 * Figma font weight string → CSS weight. The token name must end in the same
 * number (`typography-fontWeight-400` is `regular`).
 */
export const FONT_WEIGHTS: Readonly<Record<string, number>> = {
    regular: 400,
    medium: 500,
    bold: 700,
    extrabold: 800,
};

/**
 * Figma font family → DTCG `fontFamily` stack. Figma holds the family name
 * only; the stack adds the variable-font name and platform fallbacks.
 */
export const FONT_STACKS: Readonly<Record<string, readonly string[]>> = {
    Pretendard: [
        'Pretendard Variable',
        'Pretendard',
        '-apple-system',
        'BlinkMacSystemFont',
        'system-ui',
        'Roboto',
        'Helvetica Neue',
        'Segoe UI',
        'Apple SD Gothic Neo',
        'Noto Sans KR',
        'Malgun Gothic',
        'Apple Color Emoji',
        'Segoe UI Emoji',
        'Segoe UI Symbol',
        'sans-serif',
    ],
    FiraCode: [
        'Fira Code',
        'Menlo',
        'Monaco',
        'Consolas',
        'Liberation Mono',
        'Courier New',
        'monospace',
    ],
};

/**
 * Raws file and DTCG `$type` for each non-color CSS name group
 * (`--vapor-<top>-<group>-…`). A variable in any other group fails the extraction.
 */
export const NON_COLOR_GROUPS: Record<string, { file: RawFileName; type: NonColorType }> = {
    'size-borderRadius': { file: 'border-radius', type: 'dimension' },
    'size-dimension': { file: 'dimension', type: 'dimension' },
    'size-space': { file: 'space', type: 'dimension' },
    'typography-fontFamily': { file: 'typography', type: 'fontFamily' },
    'typography-fontWeight': { file: 'typography', type: 'fontWeight' },
    'typography-fontSize': { file: 'typography', type: 'dimension' },
    /** Figma stores line heights in px. */
    'typography-lineHeight': { file: 'typography', type: 'dimension' },
    'typography-letterSpacing': { file: 'typography', type: 'dimension' },
};
