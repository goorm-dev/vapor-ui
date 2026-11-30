import type { ExtraTokens } from '../inputs/raws-meta';
import type { DtcgFile, DtcgLeaf, EmittedJs, Raws } from '../types';
import { encodeValue, isDtcgLeaf } from './encode-value';
import { wrapScalable } from './scale-wrap';

type Leaves = Record<string, string | Record<string, string>>;

function encodeLeafValue(leaf: DtcgLeaf, inheritedType?: string): string {
    return encodeValue(leaf.$value, leaf.$type ?? inheritedType);
}

/** Merge dot-pathed extras into the buildPrimitiveColors result. */
export function applyPrimitiveExtras(primitive: Leaves, extras: Record<string, DtcgLeaf>): void {
    for (const [path, leaf] of Object.entries(extras)) {
        const segments = path.split('.');
        if (segments[0] !== 'colors') {
            throw new Error(`Primitive extra must start at 'colors.': ${path}`);
        }
        const rest = segments.slice(1);
        const encoded = encodeLeafValue(leaf, 'color');
        if (rest.length === 1) {
            primitive[rest[0]] = encoded;
        } else if (rest.length === 2) {
            const [group, scale] = rest;
            const existing = primitive[group];
            if (existing === undefined || typeof existing === 'string') {
                primitive[group] = { [scale]: encoded };
            } else {
                existing[scale] = encoded;
            }
        } else {
            throw new Error(`Primitive extras support at most group.scale depth: ${path}`);
        }
    }
}

/** Merge dot-pathed extras into the buildSemanticColors result. */
export function applySemanticExtras(
    semantic: Record<string, Record<string, string>>,
    extras: Record<string, DtcgLeaf>,
): void {
    for (const [path, leaf] of Object.entries(extras)) {
        const segments = path.split('.');
        if (segments[0] !== 'colors' || segments.length !== 3) {
            throw new Error(`Semantic extra must match colors.<role>.<key>: ${path}`);
        }
        const [, role, key] = segments;
        const bucket = semantic[role] ?? (semantic[role] = {});
        bucket[key] = encodeLeafValue(leaf, 'color');
    }
}

export function buildPrimitiveColors(file: DtcgFile): Leaves {
    const out: Leaves = {};
    const colors = file.colors as Record<string, unknown> | undefined;
    if (!colors) return out;
    const parentType = (colors as Record<string, unknown>).$type as string | undefined;
    for (const [key, value] of Object.entries(colors)) {
        if (key.startsWith('$')) continue;
        if (isDtcgLeaf(value)) {
            out[key] = encodeLeafValue(value, parentType);
        } else if (value && typeof value === 'object') {
            const groupType = (value as Record<string, unknown>).$type as string | undefined;
            const scales: Record<string, string> = {};
            for (const [shade, shadeVal] of Object.entries(value as Record<string, unknown>)) {
                if (shade.startsWith('$')) continue;
                if (isDtcgLeaf(shadeVal)) {
                    scales[shade] = encodeLeafValue(shadeVal, groupType ?? parentType);
                }
            }
            out[key] = scales;
        }
    }
    return out;
}

export function buildSemanticColors(file: DtcgFile): Record<string, Record<string, string>> {
    const out: Record<string, Record<string, string>> = {};
    const colors = file.colors as Record<string, unknown> | undefined;
    if (!colors) return out;
    for (const [role, roleGroup] of Object.entries(colors)) {
        if (role.startsWith('$')) continue;
        if (!roleGroup || typeof roleGroup !== 'object' || isDtcgLeaf(roleGroup)) continue;
        const roleType = (roleGroup as Record<string, unknown>).$type as string | undefined;
        const bucket: Record<string, string> = {};
        for (const [key, value] of Object.entries(roleGroup as Record<string, unknown>)) {
            if (key.startsWith('$')) continue;
            if (isDtcgLeaf(value)) {
                bucket[key] = encodeLeafValue(value, roleType);
                continue;
            }
            if (!value || typeof value !== 'object') continue;
            for (const [innerKey, innerVal] of Object.entries(value as Record<string, unknown>)) {
                if (innerKey.startsWith('$')) continue;
                if (isDtcgLeaf(innerVal)) {
                    bucket[`${key}-${innerKey}`] = encodeLeafValue(innerVal, roleType);
                }
            }
        }
        out[role] = bucket;
    }
    return out;
}

export function buildFlatScale(
    file: DtcgFile,
    topKey: string,
    subKey: string,
): Record<string, string> {
    const top = file[topKey] as Record<string, unknown> | undefined;
    const group = top?.[subKey] as Record<string, unknown> | undefined;
    if (!group) return {};
    const groupType = group.$type as string | undefined;
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(group)) {
        if (key.startsWith('$')) continue;
        if (isDtcgLeaf(value)) {
            out[key] = wrapScalable([topKey, subKey, key], encodeLeafValue(value, groupType));
        }
    }
    return out;
}

export function buildShadow(file: DtcgFile): Record<string, string> {
    const group = file.shadow as Record<string, unknown> | undefined;
    if (!group) return {};
    const groupType = group.$type as string | undefined;
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(group)) {
        if (key.startsWith('$')) continue;
        if (isDtcgLeaf(value)) {
            out[key] = encodeLeafValue(value, groupType);
        }
    }
    return out;
}

export function buildTypography(file: DtcgFile): Record<string, Record<string, string>> {
    const typography = file.typography as Record<string, unknown> | undefined;
    if (!typography) return {};
    const out: Record<string, Record<string, string>> = {};
    for (const [groupKey, groupVal] of Object.entries(typography)) {
        if (groupKey.startsWith('$')) continue;
        if (!groupVal || typeof groupVal !== 'object') continue;
        const groupType = (groupVal as Record<string, unknown>).$type as string | undefined;
        const sub: Record<string, string> = {};
        for (const [key, value] of Object.entries(groupVal as Record<string, unknown>)) {
            if (key.startsWith('$')) continue;
            if (isDtcgLeaf(value)) {
                sub[key] = wrapScalable(
                    ['typography', groupKey, key],
                    encodeLeafValue(value, groupType),
                );
            }
        }
        out[groupKey] = sub;
    }
    return out;
}

type ValuesTree = Record<string, unknown>;

function buildValues(raws: Raws, extras?: ExtraTokens): ValuesTree {
    const primitive = buildPrimitiveColors(raws.primitiveColorLight);
    const semantic = buildSemanticColors(raws.semanticColorLight);
    if (extras) {
        applyPrimitiveExtras(primitive, extras.primitive.light);
        applySemanticExtras(semantic, extras.semantic.light);
    }
    const color: ValuesTree = { ...primitive, ...semantic };

    return {
        color,
        space: buildFlatScale(raws.space, 'size', 'space'),
        dimension: buildFlatScale(raws.dimension, 'size', 'dimension'),
        borderRadius: buildFlatScale(raws.borderRadius, 'size', 'borderRadius'),
        shadow: buildShadow(raws.shadow),
        typography: buildTypography(raws.typography),
    };
}

function rewriteTopSegment(top: string): string[] {
    if (top === 'space' || top === 'dimension' || top === 'borderRadius') {
        return ['size', top];
    }
    return [top];
}

function buildVarsMirror(values: ValuesTree, path: string[] = []): ValuesTree {
    const out: ValuesTree = {};
    for (const [key, value] of Object.entries(values)) {
        const nextPath = path.length === 0 ? rewriteTopSegment(key) : [...path, key];
        if (typeof value === 'string') {
            out[key] = `var(--vapor-${nextPath.join('-')})`;
        } else if (value && typeof value === 'object') {
            out[key] = buildVarsMirror(value as ValuesTree, nextPath);
        }
    }
    return out;
}

const BASIC_PALETTE_NAMES = [
    'red',
    'pink',
    'grape',
    'violet',
    'blue',
    'cyan',
    'green',
    'lime',
    'yellow',
    'orange',
    'gray',
] as const;

function buildBasicColors(file: DtcgFile, extras?: Record<string, DtcgLeaf>): ValuesTree {
    const nested = buildPrimitiveColors(file);
    if (extras) applyPrimitiveExtras(nested, extras);
    const out: ValuesTree = {};
    const BLACK = nested.black;
    const WHITE = nested.white;
    if (BLACK !== undefined) out.black = BLACK;
    if (WHITE !== undefined) out.white = WHITE;
    if (nested.canvas !== undefined) out.canvas = nested.canvas;
    for (const palette of BASIC_PALETTE_NAMES) {
        if (nested[palette] !== undefined) out[palette] = nested[palette];
    }
    return out;
}

function buildBaseBasicColors(file: DtcgFile): ValuesTree {
    const nested = buildPrimitiveColors(file);
    const out: ValuesTree = {};
    if (nested.black !== undefined) out.black = nested.black;
    if (nested.white !== undefined) out.white = nested.white;
    return out;
}

function stringifyJs(value: unknown, indent = 0): string {
    const pad = '    '.repeat(indent);
    const innerPad = '    '.repeat(indent + 1);
    if (value === null) return 'null';
    if (typeof value === 'string') return JSON.stringify(value);
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (Array.isArray(value)) {
        if (value.length === 0) return '[]';
        const items = value.map((v) => `${innerPad}${stringifyJs(v, indent + 1)}`);
        return `[\n${items.join(',\n')},\n${pad}]`;
    }
    if (typeof value === 'object') {
        const entries = Object.entries(value as Record<string, unknown>);
        if (entries.length === 0) return '{}';
        const items = entries.map(
            ([k, v]) => `${innerPad}${JSON.stringify(k)}: ${stringifyJs(v, indent + 1)}`,
        );
        return `{\n${items.join(',\n')},\n${pad}}`;
    }
    return 'undefined';
}

function emitConstant(name: string, value: unknown): string {
    return `export const ${name} = ${stringifyJs(value)};\n`;
}

function emitDeclaration(name: string, value: unknown): string {
    return `export declare const ${name}: ${typeLiteral(value)};\n`;
}

function typeLiteral(value: unknown): string {
    if (typeof value === 'string') return 'string';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'boolean') return 'boolean';
    if (Array.isArray(value)) return 'readonly string[]';
    if (value && typeof value === 'object') {
        const entries = Object.entries(value as Record<string, unknown>);
        if (entries.length === 0) return 'Record<string, string>';
        const fields = entries.map(
            ([k, v]) => `    readonly ${JSON.stringify(k)}: ${typeLiteral(v)};`,
        );
        return `{\n${fields.join('\n')}\n}`;
    }
    return 'unknown';
}

export function emitJs(raws: Raws, extras?: ExtraTokens): EmittedJs {
    const values = buildValues(raws, extras);
    const vars = buildVarsMirror(values);

    const baseBasicColors = buildBaseBasicColors(raws.primitiveColorLight);
    const lightBasicColors = buildBasicColors(raws.primitiveColorLight, extras?.primitive.light);
    const darkBasicColors = buildBasicColors(raws.primitiveColorDark, extras?.primitive.dark);
    const lightSemanticColors = buildSemanticColors(raws.semanticColorLight);
    const darkSemanticColors = buildSemanticColors(raws.semanticColorDark);
    if (extras) {
        applySemanticExtras(lightSemanticColors, extras.semantic.light);
        applySemanticExtras(darkSemanticColors, extras.semantic.dark);
    }

    const code =
        '// Generated by @vapor-ui/design-tokens. Do not edit by hand.\n' +
        '/* eslint-disable */\n\n' +
        emitConstant('values', values) +
        '\n' +
        emitConstant('vars', vars) +
        '\n' +
        emitConstant('BASE_BASIC_COLORS', baseBasicColors) +
        '\n' +
        emitConstant('LIGHT_BASIC_COLORS', lightBasicColors) +
        '\n' +
        emitConstant('DARK_BASIC_COLORS', darkBasicColors) +
        '\n' +
        emitConstant('LIGHT_SEMANTIC_COLORS', lightSemanticColors) +
        '\n' +
        emitConstant('DARK_SEMANTIC_COLORS', darkSemanticColors);

    const types =
        '// Generated by @vapor-ui/design-tokens. Do not edit by hand.\n\n' +
        emitDeclaration('values', values) +
        emitDeclaration('vars', vars) +
        emitDeclaration('BASE_BASIC_COLORS', baseBasicColors) +
        emitDeclaration('LIGHT_BASIC_COLORS', lightBasicColors) +
        emitDeclaration('DARK_BASIC_COLORS', darkBasicColors) +
        emitDeclaration('LIGHT_SEMANTIC_COLORS', lightSemanticColors) +
        emitDeclaration('DARK_SEMANTIC_COLORS', darkSemanticColors) +
        '\n/**\n' +
        ' * @deprecated Migration shim. Phase B raws regen fills in bare/weak/strong\n' +
        ' * semantic keys, staticWhite/Black, canvas role tokens, and gray-025.\n' +
        ' */\n' +
        'export type BasicColorPalette = typeof LIGHT_BASIC_COLORS;\n';

    return { code, types };
}
