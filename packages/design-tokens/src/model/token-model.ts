import { encodeLeaf, isDtcgLeaf } from '../emitters/encode-value';
import { wrapScalable } from '../emitters/scale-wrap';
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

/** An alias whose old name the raws already define yields to that token. */
function legacyTokens(
    aliases: Record<string, string>,
    semantic: Token[],
    primitive: Token[],
): Token[] {
    const defined = new Set(semantic.map((t) => t.name));
    const primitiveNames = new Set(primitive.map((t) => t.name));
    return Object.entries(aliases).flatMap(([oldName, newName]) => {
        if (defined.has(`--vapor-color-${oldName}`)) return [];
        const path = ['color', ...splitRole(oldName)];
        const targetName = `--vapor-color-${newName}`;
        const target = semantic.find((t) => t.name === targetName);
        if (target) return toToken(path, 'legacy-color', target.light, target.dark);
        if (primitiveNames.has(targetName)) {
            const ref = `var(${targetName})`;
            return toToken(path, 'legacy-color', ref, ref);
        }
        throw new Error(`legacy alias ${oldName}: no semantic or primitive ${newName}`);
    });
}

function splitRole(name: string): [string, string] {
    const [role, ...rest] = name.split('-');
    return [role, rest.join('-')];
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

export function buildTokenModel(raws: Raws, legacyAliases: Record<string, string>): TokenModel {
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
        ...withLegacy(semantic, legacyTokens(legacyAliases, semantic, primitive)),
    ];

    const seen = new Set<string>();
    for (const t of model) {
        if (seen.has(t.name)) throw new Error(`duplicate token ${t.name}`);
        seen.add(t.name);
    }
    return model;
}
