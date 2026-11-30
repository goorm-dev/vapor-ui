import type { DtcgLeaf, DtcgValue } from '../types';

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

function encodeDimension(input: unknown): string {
    if (typeof input === 'string') return input;
    if (typeof input === 'number') return String(input);
    if (input && typeof input === 'object' && 'value' in (input as Record<string, unknown>)) {
        const dim = input as { value: number; unit?: string };
        return `${dim.value}${dim.unit ?? ''}`;
    }
    return String(input);
}

function encodeColor(input: { colorSpace: string; components: number[]; alpha?: number }): string {
    const space = input.colorSpace;
    const comps = input.components.slice(0, 3).join(' ');
    const alpha = input.alpha;
    return alpha != null ? `${space}(${comps} / ${alpha})` : `${space}(${comps})`;
}

function encodeShadow(input: {
    offsetX: unknown;
    offsetY: unknown;
    blur: unknown;
    spread: unknown;
    color: unknown;
}): string {
    const parts = [
        encodeDimension(input.offsetX),
        encodeDimension(input.offsetY),
        encodeDimension(input.blur),
        encodeDimension(input.spread),
    ];
    const color =
        typeof input.color === 'string'
            ? resolveAlias(input.color)
            : encodeColor(input.color as Parameters<typeof encodeColor>[0]);
    return `${parts.join(' ')} ${color}`;
}

export function encodeValue(value: DtcgValue, $type?: string): string {
    if (typeof value === 'string') return resolveAlias(value);
    if (typeof value === 'number') return String(value);

    if (Array.isArray(value)) {
        if ($type === 'shadow') {
            return value.map((v) => encodeShadow(v as never)).join(', ');
        }
        return (value as unknown[]).map((v) => (typeof v === 'string' ? v : String(v))).join(', ');
    }

    if (value && typeof value === 'object') {
        if ('colorSpace' in value) return encodeColor(value as never);
        if ('offsetX' in value) return encodeShadow(value as never);
        if ('value' in value) return encodeDimension(value);
    }

    return String(value);
}
