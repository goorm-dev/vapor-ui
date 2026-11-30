import {
    DARK_BASIC_COLORS,
    LIGHT_BASIC_COLORS,
} from '../../core/src/styles/tokens/color/basic-color';
import {
    DARK_SEMANTIC_COLORS,
    LIGHT_SEMANTIC_COLORS,
} from '../../core/src/styles/tokens/color/semantic-color';

const BORDER_RADIUS_KEYS = [
    '000',
    '050',
    '100',
    '200',
    '300',
    '400',
    '500',
    '600',
    '700',
    '800',
    '900',
] as const;

const DIMENSION_KEYS = [
    '025',
    '050',
    '075',
    '100',
    '150',
    '175',
    '200',
    '225',
    '250',
    '300',
    '400',
    '500',
    '600',
    '700',
    '800',
] as const;

const SPACE_KEYS = [
    '000',
    '025',
    '050',
    '075',
    '100',
    '150',
    '175',
    '200',
    '225',
    '250',
    '300',
    '400',
    '500',
    '600',
    '700',
    '800',
    '900',
] as const;

const FONT_SIZE_KEYS = [
    '025',
    '050',
    '075',
    '100',
    '200',
    '300',
    '400',
    '500',
    '600',
    '700',
    '800',
    '900',
    '1000',
] as const;

const FONT_WEIGHT_KEYS = ['400', '500', '700', '800'] as const;

const LINE_HEIGHT_KEYS = [
    '025',
    '050',
    '075',
    '100',
    '200',
    '300',
    '400',
    '500',
    '600',
    '700',
    '800',
    '900',
    '1000',
] as const;

const LETTER_SPACING_KEYS = ['000', '100', '200', '300', '400'] as const;

const FONT_FAMILY_KEYS = ['sans', 'code'] as const;

const SHADOW_KEYS = ['sm', 'md', 'lg', 'xl'] as const;

function walkColors(obj: Record<string, unknown>, basePath: string[]): string[] {
    const names: string[] = [];
    for (const [key, value] of Object.entries(obj)) {
        const path = [...basePath, key];
        if (typeof value === 'string') {
            names.push(`--vapor-${path.join('-')}`);
        } else if (value && typeof value === 'object') {
            names.push(...walkColors(value as Record<string, unknown>, path));
        }
    }
    return names;
}

function buildLightNames(): Set<string> {
    const names: string[] = [];
    names.push(...walkColors(LIGHT_BASIC_COLORS as Record<string, unknown>, ['color']));
    names.push(...walkColors(LIGHT_SEMANTIC_COLORS as Record<string, unknown>, ['color']));
    for (const k of BORDER_RADIUS_KEYS) names.push(`--vapor-size-borderRadius-${k}`);
    for (const k of DIMENSION_KEYS) names.push(`--vapor-size-dimension-${k}`);
    for (const k of SPACE_KEYS) names.push(`--vapor-size-space-${k}`);
    for (const k of FONT_SIZE_KEYS) names.push(`--vapor-typography-fontSize-${k}`);
    for (const k of FONT_WEIGHT_KEYS) names.push(`--vapor-typography-fontWeight-${k}`);
    for (const k of LINE_HEIGHT_KEYS) names.push(`--vapor-typography-lineHeight-${k}`);
    for (const k of LETTER_SPACING_KEYS) names.push(`--vapor-typography-letterSpacing-${k}`);
    for (const k of FONT_FAMILY_KEYS) names.push(`--vapor-typography-fontFamily-${k}`);
    for (const k of SHADOW_KEYS) names.push(`--vapor-shadow-${k}`);
    return new Set(names);
}

function buildDarkNames(): Set<string> {
    const names: string[] = [];
    names.push(...walkColors(DARK_BASIC_COLORS as Record<string, unknown>, ['color']));
    names.push(...walkColors(DARK_SEMANTIC_COLORS as Record<string, unknown>, ['color']));
    return new Set(names);
}

export const expectedLightVarNames = buildLightNames();
export const expectedDarkVarNames = buildDarkNames();
