import type { DtcgDimensionValue, DtcgLeaf, DtcgShadowValue, DtcgValue } from '../types';

export function isDtcgLeaf(obj: unknown): obj is DtcgLeaf {
    return typeof obj === 'object' && obj !== null && '$value' in (obj as Record<string, unknown>);
}

export function resolveAlias(raw: string): string {
    return raw.replace(/\{([^}]+)\}/g, (_match, ref: string) => {
        const segments = ref.split('.');
        if (segments[0] === 'colors') {
            segments[0] = 'color';
        }
        return `var(--vapor-${segments.join('-')})`;
    });
}

function encodeDimension(dim: DtcgDimensionValue): string {
    return `${dim.value}${dim.unit}`;
}

/** Round a float to 4 decimals and drop trailing zeros. */
function round4(n: number): string {
    return (Math.round(n * 1e4) / 1e4).toString();
}

function encodeColor(input: { colorSpace: string; components: number[]; alpha?: number }): string {
    const space = input.colorSpace;
    const comps = input.components.slice(0, 3).map(round4).join(' ');
    const alpha = input.alpha;
    return alpha != null ? `${space}(${comps} / ${round4(alpha)})` : `${space}(${comps})`;
}

function encodeShadow({ offsetX, offsetY, blur, spread, color }: DtcgShadowValue): string {
    const parts = [offsetX, offsetY, blur, spread].map(encodeDimension);
    return `${parts.join(' ')} ${resolveAlias(color)}`;
}

/**
 * Vendor extension for a translucent alias:
 * `{ "$value": "{colors.gray.900}", "$extensions": { "io.goorm.vapor": { "opacity": 0.32 } } }`
 * emits `color-mix(in oklch, var(--vapor-color-gray-900) 32%, transparent)`.
 * `opacity` is a number from 0 to 1. `io.goorm.vapor` is the namespace the raws
 * already use for vendor data.
 */
export const VENDOR_EXTENSION = 'io.goorm.vapor';

function readOpacity(leaf: DtcgLeaf): number | undefined {
    const vendor = leaf.$extensions?.[VENDOR_EXTENSION] as { opacity?: unknown } | undefined;
    const opacity = vendor?.opacity;
    if (opacity === undefined) return undefined;
    if (typeof opacity !== 'number' || !(opacity >= 0 && opacity <= 1)) {
        throw new Error(
            `${VENDOR_EXTENSION}.opacity must be a number from 0 to 1, got ${String(opacity)}`,
        );
    }
    return opacity;
}

export function encodeLeaf(leaf: DtcgLeaf, $type?: string): string {
    const encoded = encodeValue(leaf.$value, $type);
    const opacity = readOpacity(leaf);
    if (opacity === undefined) return encoded;
    return `color-mix(in oklch, ${encoded} ${round4(opacity * 100)}%, transparent)`;
}

export function encodeValue(value: DtcgValue, $type?: string): string {
    if (typeof value === 'string') return resolveAlias(value);
    if (typeof value === 'number') return String(value);

    if (Array.isArray(value)) {
        if ($type === 'shadow') {
            return (value as DtcgShadowValue[]).map(encodeShadow).join(', ');
        }
        if ($type === 'fontFamily') {
            return (value as string[]).map((f) => (f.includes(' ') ? `"${f}"` : f)).join(', ');
        }
        throw new Error(`${$type}: array values are only supported for fontFamily and shadow`);
    }

    if ('colorSpace' in value) return encodeColor(value);
    if ('offsetX' in value) return encodeShadow(value);
    if ('value' in value) return encodeDimension(value);
    throw new Error(`unsupported $value ${JSON.stringify(value)}`);
}
