import type { DtcgLeaf } from '../types';

export const DTCG_SCHEMA = 'https://www.designtokens.org/schemas/2025.10/format.json';

/**
 * Group-level `$description` strings the generator doesn't annotate.
 * Keys are dot-separated raws paths into the primitive-color file
 * (`colors.<group>`), values are copied verbatim from the current
 * hand-committed raws so regen preserves wording.
 */
export const PRIMITIVE_GROUP_DESCRIPTIONS: Record<string, string> = {
    'colors.white': 'Absolute white. Used as a base reference, not for direct use in themes.',
    'colors.black': 'Absolute black. Used as a base reference, not for direct use in themes.',
    'colors.canvas':
        'Background canvas scale. Currently defined at the primitive level but carries semantic intent.',
    'colors.red': 'Red color scale.',
    'colors.pink': 'Pink color scale.',
    'colors.grape': 'Grape color scale.',
    'colors.violet': 'Violet color scale.',
    'colors.blue': 'Blue color scale.',
    'colors.cyan': 'Cyan color scale.',
    'colors.green': 'Green color scale.',
    'colors.lime': 'Lime color scale.',
    'colors.yellow': 'Yellow color scale.',
    'colors.orange': 'Orange color scale.',
    'colors.gray': 'Neutral gray scale. Chroma is 0 across all steps.',
};

export interface ExtraTokens {
    primitive: {
        light: Record<string, DtcgLeaf>;
        dark: Record<string, DtcgLeaf>;
    };
    semantic: {
        light: Record<string, DtcgLeaf>;
        dark: Record<string, DtcgLeaf>;
    };
}

function alias(ref: string): DtcgLeaf {
    return { $value: `{${ref}}` };
}

/**
 * Tokens that sit outside hue-curve generation.
 *
 * `primitive` holds `canvas`, which the color-generator does not produce
 * but @vapor-ui/core and the website both consume as a stable primitive.
 * It aliases to the lightest / darkest neutral the generator emits.
 *
 * `semantic` is empty: its entries now live in the semantic raws.
 */
export const EXTRA_TOKENS: ExtraTokens = {
    primitive: {
        light: {
            'colors.canvas': alias('colors.white'),
        },
        dark: {
            'colors.canvas': alias('colors.gray.025'),
        },
    },
    semantic: {
        light: {},
        dark: {},
    },
};
