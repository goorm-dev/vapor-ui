import { encodeLeaf, encodeValue, isDtcgLeaf } from '../emitters/encode-value';
import { wrapScalable } from '../emitters/scale-wrap';
import type { LegacyAlias } from '../inputs/legacy-aliases';
import type { DtcgFile, Raws } from '../types';

export type TokenCategory =
    'size' | 'typography' | 'shadow' | 'primitive-color' | 'semantic-color' | 'legacy-color';

/** One emitted CSS custom property. Every emitter reads only this. */
export interface Token {
    /** `--vapor-` + `path.join('-')`. */
    name: string;
    /** Name segments after `--vapor-`, e.g. `['color', 'background', 'canvas-base']`. */
    path: readonly string[];
    category: TokenCategory;
    /** Value for `:root` and the light theme. */
    light: string;
    /** Value for the dark theme. Absent when the token does not change by theme. */
    dark?: string;
}

/** Tokens in declaration order. Names are unique. */
export type TokenModel = readonly Token[];

interface Leaf {
    path: string[];
    value: string;
}

function renameTopKey(key: string): string {
    return key === 'colors' ? 'color' : key;
}

/** Every DTCG leaf in file order, encoded, with group `$type` inherited. */
function collectLeaves(file: DtcgFile): Leaf[] {
    const out: Leaf[] = [];
    const walk = (node: unknown, path: string[], parentType: string | undefined): void => {
        if (!node || typeof node !== 'object') return;
        if (isDtcgLeaf(node)) {
            out.push({
                path,
                value: wrapScalable(path, encodeLeaf(node, node.$type ?? parentType)),
            });
            return;
        }
        const groupType =
            ((node as Record<string, unknown>).$type as string | undefined) ?? parentType;
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
            if (key.startsWith('$')) continue;
            walk(value, [...path, key], groupType);
        }
    };
    for (const [topKey, topVal] of Object.entries(file)) {
        if (topKey.startsWith('$')) continue;
        walk(topVal, [renameTopKey(topKey)], undefined);
    }
    return out;
}

/** Color leaves flattened to `['color', group, key]`; deeper segments join into `key`. */
function colorLeaves(file: DtcgFile): Leaf[] {
    return collectLeaves(file).map(({ path, value }) => ({
        path: path.length > 3 ? [path[0], path[1], path.slice(2).join('-')] : path,
        value,
    }));
}

function toToken(
    path: readonly string[],
    category: TokenCategory,
    light: string,
    dark?: string,
): Token {
    return { name: `--vapor-${path.join('-')}`, path, category, light, dark };
}

function themed(lightFile: DtcgFile, darkFile: DtcgFile, category: TokenCategory): Token[] {
    const dark = new Map(colorLeaves(darkFile).map((l) => [l.path.join('-'), l.value]));
    const light = colorLeaves(lightFile);
    if (light.length !== dark.size) {
        throw new Error(`${category}: light and dark raws declare different tokens`);
    }
    return light.map(({ path, value }) => {
        const darkValue = dark.get(path.join('-'));
        if (darkValue === undefined)
            throw new Error(`${category}: ${path.join('.')} has no dark value`);
        return toToken(path, category, value, darkValue);
    });
}

function legacyTokens(
    aliases: Record<string, LegacyAlias>,
    primitive: Token[],
    semantic: Token[],
): Token[] {
    const primitiveNames = new Set(primitive.map((t) => t.name));
    return Object.entries(aliases).map(([oldName, entry]) => {
        const [role, ...rest] = oldName.split('-');
        const path = ['color', role, rest.join('-')];
        if (typeof entry === 'string') {
            const target = semantic.find((t) => t.name === `--vapor-color-${entry}`);
            if (!target) throw new Error(`legacy alias ${oldName}: no semantic ${entry}`);
            return toToken(path, 'legacy-color', target.light, target.dark);
        }
        const [light, dark] = (['light', 'dark'] as const).map((mode) => {
            const ref = entry[mode];
            if (!primitiveNames.has(`--vapor-color-${ref.replace(/\./g, '-')}`)) {
                throw new Error(`legacy alias ${oldName}: no ${mode} primitive ${ref}`);
            }
            return encodeValue(`{colors.${ref}}`);
        });
        return toToken(path, 'legacy-color', light, dark);
    });
}

/** Legacy aliases go first in their role, matching the order core has shipped. */
function withLegacy(semantic: Token[], legacy: Token[]): Token[] {
    const roles = [...new Set(semantic.map((t) => t.path[1]))];
    for (const t of legacy) {
        if (!roles.includes(t.path[1])) throw new Error(`legacy alias ${t.name}: unknown role`);
    }
    return roles.flatMap((role) => [
        ...legacy.filter((t) => t.path[1] === role),
        ...semantic.filter((t) => t.path[1] === role),
    ]);
}

export function buildTokenModel(
    raws: Raws,
    legacyAliases: Record<string, LegacyAlias>,
): TokenModel {
    const invariant = (file: DtcgFile, category: TokenCategory) =>
        collectLeaves(file).map(({ path, value }) => toToken(path, category, value));

    const primitive = themed(raws.primitiveColorLight, raws.primitiveColorDark, 'primitive-color');
    const semantic = themed(raws.semanticColorLight, raws.semanticColorDark, 'semantic-color');
    const model = [
        ...invariant(raws.borderRadius, 'size'),
        ...invariant(raws.dimension, 'size'),
        ...invariant(raws.space, 'size'),
        ...invariant(raws.typography, 'typography'),
        ...invariant(raws.shadow, 'shadow'),
        ...primitive,
        ...withLegacy(semantic, legacyTokens(legacyAliases, primitive, semantic)),
    ];

    const seen = new Set<string>();
    for (const t of model) {
        if (seen.has(t.name)) throw new Error(`duplicate token ${t.name}`);
        seen.add(t.name);
    }
    return model;
}
