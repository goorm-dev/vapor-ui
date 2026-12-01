/**
 * What `pnpm generate` reads from Figma. Only these collections, modes and
 * name prefixes become raws; everything else in the files is ignored.
 */
export const FIGMA_SOURCES = {
    files: {
        foundation: 'GrYPCNbSqF8WUvJ6238yb0',
        primitives: 'ujOg3BMgdL6jjXzfiAVFZE',
    },
    color: {
        collections: ['● Token/Color', '● Token/Color(goorm)'],
        modes: { light: 'light', dark: 'dark' },
        /** Variables under `primitive/` become primitive-color raws; the rest become semantic-color raws. */
        primitivePrefix: 'primitive/',
        include: ['primitive/', 'background/', 'foreground/', 'border/'],
    },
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

export type NonColorType = 'dimension' | 'number' | 'fontWeight' | 'fontFamily';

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
    'typography-lineHeight': { file: 'typography', type: 'number' },
    'typography-letterSpacing': { file: 'typography', type: 'dimension' },
};
