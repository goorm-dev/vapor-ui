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

/**
 * Tokens the generator cannot produce from a hue curve.
 *
 * Primitive extras:
 * - `colors.canvas` carries the page background oklch per mode. Not a hue curve
 *   so the generator skips it; semantics alias into this leaf.
 *
 * Semantic extras (filled in a later commit): bare / `-weak` / `-strong`
 * variants, static white/black, and canvas role tokens
 * (`canvas-base`/`sunken`/`raised`/`dim`/`overlay`/`inverse`).
 *
 * Leaf keys are dot-separated paths into the matching raws file. Emitters split
 * on `.`, rename the `colors` top segment to `color`, and join with `-` to form
 * the `--vapor-...` variable.
 */
export const EXTRA_TOKENS: ExtraTokens = {
    primitive: {
        light: {
            'colors.canvas': {
                $value: { colorSpace: 'oklch', components: [1, 0, 0] },
            },
        },
        dark: {
            'colors.canvas': {
                $value: { colorSpace: 'oklch', components: [0.26, 0, 0] },
            },
        },
    },
    semantic: {
        light: {},
        dark: {},
    },
};
