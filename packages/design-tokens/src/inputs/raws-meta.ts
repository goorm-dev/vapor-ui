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
 * Bare / `-weak` / `-strong` / `static*` / canvas role variants that
 * @vapor-ui/core ships but the hand-committed semantic raws still omit.
 *
 * Each key is a dot-separated raws path. Emitters split on `.`, rename the
 * `colors` top segment to `color`, and join with `-` to form the
 * `--vapor-...` variable; alias refs are resolved to `var(--vapor-...)`.
 *
 * Mapping copied verbatim from
 * packages/core/src/styles/tokens/color/semantic-color.ts.
 */
const SEMANTIC_LIGHT: Record<string, DtcgLeaf> = {
    'colors.background.primary': alias('colors.blue.500'),
    'colors.background.primary-weak': alias('colors.blue.100'),
    'colors.background.secondary': alias('colors.gray.100'),
    'colors.background.secondary-weak': alias('colors.gray.050'),
    'colors.background.success': alias('colors.green.500'),
    'colors.background.success-weak': alias('colors.green.100'),
    'colors.background.warning': alias('colors.orange.500'),
    'colors.background.warning-weak': alias('colors.orange.100'),
    'colors.background.danger': alias('colors.red.500'),
    'colors.background.danger-weak': alias('colors.red.100'),
    'colors.background.hint': alias('colors.gray.600'),
    'colors.background.hint-weak': alias('colors.gray.100'),
    'colors.background.contrast': alias('colors.gray.800'),
    'colors.background.contrast-weak': alias('colors.gray.500'),
    'colors.background.canvas-base': alias('colors.white'),
    'colors.background.canvas-sunken': alias('colors.gray.050'),
    'colors.background.canvas-raised': alias('colors.gray.025'),
    'colors.background.canvas-dim': alias('colors.black'),
    'colors.background.canvas-overlay': alias('colors.white'),
    'colors.background.canvas-inverse': alias('colors.gray.800'),

    // Overrides: hand-committed semantic raws disagree with core's
    // semantic-color.ts truth. Extras overwrite raws at emit time.
    'colors.background.overlay-100': alias('colors.canvas'),

    'colors.foreground.primary': alias('colors.blue.600'),
    'colors.foreground.primary-strong': alias('colors.blue.700'),
    'colors.foreground.secondary': alias('colors.gray.700'),
    'colors.foreground.success': alias('colors.green.600'),
    'colors.foreground.success-strong': alias('colors.green.700'),
    'colors.foreground.warning': alias('colors.orange.600'),
    'colors.foreground.warning-strong': alias('colors.orange.700'),
    'colors.foreground.danger': alias('colors.red.600'),
    'colors.foreground.danger-strong': alias('colors.red.700'),
    'colors.foreground.hint': alias('colors.gray.500'),
    'colors.foreground.contrast': alias('colors.black'),
    'colors.foreground.contrast-200': alias('colors.gray.900'),
    'colors.foreground.normal': alias('colors.gray.900'),
    'colors.foreground.staticWhite': alias('colors.white'),
    'colors.foreground.staticBlack': alias('colors.black'),
};

const SEMANTIC_DARK: Record<string, DtcgLeaf> = {
    'colors.background.primary': alias('colors.blue.500'),
    'colors.background.primary-weak': alias('colors.blue.100'),
    'colors.background.secondary': alias('colors.gray.200'),
    'colors.background.secondary-weak': alias('colors.gray.100'),
    'colors.background.success': alias('colors.green.500'),
    'colors.background.success-weak': alias('colors.green.100'),
    'colors.background.warning': alias('colors.orange.500'),
    'colors.background.warning-weak': alias('colors.orange.100'),
    'colors.background.danger': alias('colors.red.500'),
    'colors.background.danger-weak': alias('colors.red.100'),
    'colors.background.hint': alias('colors.gray.600'),
    'colors.background.hint-weak': alias('colors.gray.200'),
    'colors.background.contrast': alias('colors.gray.800'),
    'colors.background.contrast-weak': alias('colors.gray.700'),
    'colors.background.canvas-base': alias('colors.gray.050'),
    'colors.background.canvas-sunken': alias('colors.gray.025'),
    'colors.background.canvas-raised': alias('colors.gray.100'),
    'colors.background.canvas-dim': alias('colors.black'),
    'colors.background.canvas-overlay': alias('colors.gray.100'),
    'colors.background.canvas-inverse': alias('colors.gray.900'),

    // Overrides: hand-committed semantic raws disagree with core's
    // semantic-color.ts truth. Extras overwrite raws at emit time.
    'colors.background.canvas-100': alias('colors.gray.050'),
    'colors.background.canvas-200': alias('colors.gray.100'),

    'colors.foreground.primary': alias('colors.blue.600'),
    'colors.foreground.primary-strong': alias('colors.blue.700'),
    'colors.foreground.secondary': alias('colors.gray.700'),
    'colors.foreground.success': alias('colors.green.600'),
    'colors.foreground.success-strong': alias('colors.green.700'),
    'colors.foreground.warning': alias('colors.orange.600'),
    'colors.foreground.warning-strong': alias('colors.orange.700'),
    'colors.foreground.danger': alias('colors.red.600'),
    'colors.foreground.danger-strong': alias('colors.red.700'),
    'colors.foreground.hint': alias('colors.gray.500'),
    'colors.foreground.contrast': alias('colors.white'),
    'colors.foreground.normal': alias('colors.gray.900'),
    'colors.foreground.inverse': alias('colors.black'),
    'colors.foreground.staticWhite': alias('colors.white'),
    'colors.foreground.staticBlack': alias('colors.black'),
};

/**
 * Tokens that sit outside hue-curve generation.
 *
 * `primitive` holds `canvas`, which the color-generator does not produce
 * but @vapor-ui/core and the website both consume as a stable primitive.
 * It aliases to the lightest / darkest neutral the generator emits.
 *
 * `semantic` closes the coverage gap against @vapor-ui/core's
 * semantic-color.ts — bare/weak/strong/static/canvas role variants the
 * color-generator doesn't emit — and overrides semantic raws where the
 * hand-committed values disagree with core's current truth.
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
        light: SEMANTIC_LIGHT,
        dark: SEMANTIC_DARK,
    },
};
