import type { ExtraTokens } from '../inputs/raws-meta';
import type { Raws } from '../types';
import {
    applyPrimitiveExtras,
    applySemanticExtras,
    buildFlatScale,
    buildPrimitiveColors,
    buildSemanticColors,
    buildShadow,
    buildTypography,
} from './emit-js';

const INDENT = '    ';

const TYPOGRAPHY_MAP: Record<string, string> = {
    fontSize: 'text',
    fontWeight: 'font-weight',
    lineHeight: 'leading',
    letterSpacing: 'tracking',
    fontFamily: 'font',
};

function twLine(twName: string, vaporSuffix: string): string {
    return `${INDENT}--${twName}: var(--vapor-${vaporSuffix});`;
}

export function emitTailwind(raws: Raws, extras?: ExtraTokens): string {
    const lines: string[] = [];

    const primitive = buildPrimitiveColors(raws.primitiveColorLight);
    if (extras) applyPrimitiveExtras(primitive, extras.primitive.light);
    for (const [key, value] of Object.entries(primitive)) {
        if (typeof value === 'string') {
            lines.push(twLine(`color-${key}`, `color-${key}`));
        } else {
            for (const shade of Object.keys(value)) {
                lines.push(twLine(`color-${key}-${shade}`, `color-${key}-${shade}`));
            }
        }
    }

    const semantic = buildSemanticColors(raws.semanticColorLight);
    if (extras) applySemanticExtras(semantic, extras.semantic.light);
    for (const [role, bucket] of Object.entries(semantic)) {
        for (const subkey of Object.keys(bucket)) {
            lines.push(twLine(`color-${role}-${subkey}`, `color-${role}-${subkey}`));
        }
    }

    const space = buildFlatScale(raws.space, 'size', 'space');
    const dimension = buildFlatScale(raws.dimension, 'size', 'dimension');
    const spacingKeys = Array.from(new Set([...Object.keys(space), ...Object.keys(dimension)]));
    for (const key of spacingKeys) {
        const vaporSuffix =
            key in space ? `size-space-${key}` : `size-dimension-${key}`;
        lines.push(twLine(`spacing-${key}`, vaporSuffix));
    }

    const radius = buildFlatScale(raws.borderRadius, 'size', 'borderRadius');
    for (const key of Object.keys(radius)) {
        lines.push(twLine(`radius-${key}`, `size-borderRadius-${key}`));
    }

    const shadow = buildShadow(raws.shadow);
    for (const key of Object.keys(shadow)) {
        lines.push(twLine(`shadow-${key}`, `shadow-${key}`));
    }

    const typography = buildTypography(raws.typography);
    for (const [typographyKey, bucket] of Object.entries(typography)) {
        const twKey = TYPOGRAPHY_MAP[typographyKey];
        if (!twKey) continue;
        for (const key of Object.keys(bucket)) {
            lines.push(twLine(`${twKey}-${key}`, `typography-${typographyKey}-${key}`));
        }
    }

    return `@theme {\n${lines.join('\n')}\n}\n`;
}
