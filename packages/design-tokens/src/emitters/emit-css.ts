import type { DtcgFile, DtcgLeaf, DtcgValue, Raws } from '../types';

const INDENT = '    ';

interface EmittedToken {
    name: string;
    value: string;
}

function isDtcgLeaf(obj: unknown): obj is DtcgLeaf {
    return typeof obj === 'object' && obj !== null && '$value' in (obj as Record<string, unknown>);
}

function renameTopKey(topKey: string): string {
    return topKey === 'colors' ? 'color' : topKey;
}

function resolveAlias(raw: string): string {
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
        const unit = dim.unit ?? '';
        return `${dim.value}${unit}`;
    }
    return String(input);
}

function encodeColor(input: { colorSpace: string; components: number[]; alpha?: number }): string {
    const space = input.colorSpace;
    const comps = input.components.slice(0, 3).join(' ');
    const alpha = input.alpha;
    if (alpha != null) {
        return `${space}(${comps} / ${alpha})`;
    }
    return `${space}(${comps})`;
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

function encodeValue(value: DtcgValue, $type?: string): string {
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

function walk(node: unknown, path: string[], parentType: string | undefined, out: EmittedToken[]): void {
    if (!node || typeof node !== 'object') return;

    if (isDtcgLeaf(node)) {
        const leafType = (node as DtcgLeaf).$type ?? parentType;
        out.push({
            name: `--vapor-${path.join('-')}`,
            value: encodeValue(node.$value, leafType),
        });
        return;
    }

    const groupType = ((node as Record<string, unknown>).$type as string | undefined) ?? parentType;

    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (key.startsWith('$')) continue;
        walk(value, [...path, key], groupType, out);
    }
}

function walkFile(file: DtcgFile, out: EmittedToken[]): void {
    for (const [topKey, topVal] of Object.entries(file)) {
        if (topKey.startsWith('$')) continue;
        walk(topVal, [renameTopKey(topKey)], undefined, out);
    }
}

function formatBlock(selector: string, tokens: EmittedToken[]): string {
    const lines = tokens.map((t) => `${INDENT}${t.name}: ${t.value};`).join('\n');
    return `${selector} {\n${lines}\n}`;
}

export function emitCss(raws: Raws): string {
    const light: EmittedToken[] = [];
    walkFile(raws.borderRadius, light);
    walkFile(raws.dimension, light);
    walkFile(raws.space, light);
    walkFile(raws.typography, light);
    walkFile(raws.shadow, light);
    walkFile(raws.primitiveColorLight, light);
    walkFile(raws.semanticColorLight, light);

    const dark: EmittedToken[] = [];
    walkFile(raws.primitiveColorDark, dark);
    walkFile(raws.semanticColorDark, dark);

    return [
        formatBlock(":root,\n[data-vapor-theme='light']", light),
        formatBlock("[data-vapor-theme='dark']", dark),
    ].join('\n\n') + '\n';
}
