import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LEGACY_ALIASES } from '../inputs/legacy-aliases';
import type { DtcgFile, DtcgGroup, DtcgLeaf, Raws } from '../types';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const RAWS_DIR = resolve(PACKAGE_ROOT, 'raws');

function readRaw(name: string): DtcgFile {
    const path = resolve(RAWS_DIR, name);
    return JSON.parse(readFileSync(path, 'utf8')) as DtcgFile;
}

function lookup(group: unknown, segments: string[]): DtcgLeaf | undefined {
    let node = group as Record<string, unknown> | undefined;
    for (const segment of segments) node = node?.[segment] as Record<string, unknown> | undefined;
    return node && '$value' in node ? (node as unknown as DtcgLeaf) : undefined;
}

/**
 * Prepend LEGACY_ALIASES to each semantic role so emitters still declare the
 * numbered names. A renamed entry copies its target's alias; a primitive pair
 * aliases the primitive directly. Shortcut: lives here until the token model
 * replaces it.
 */
function withLegacyAliases(
    semantic: DtcgFile,
    primitive: DtcgFile,
    mode: 'light' | 'dark',
): DtcgFile {
    const colors = semantic.colors as Record<string, DtcgGroup>;
    const legacy: Record<string, Record<string, DtcgLeaf>> = {};
    for (const [name, entry] of Object.entries(LEGACY_ALIASES)) {
        const [role, ...rest] = name.split('-');
        let leaf: DtcgLeaf | undefined;
        if (typeof entry === 'string') {
            const [targetRole, ...targetRest] = entry.split('-');
            leaf = lookup(colors, [targetRole, targetRest.join('-')]);
        } else if (lookup(primitive.colors, entry[mode].split('.'))) {
            leaf = { $value: `{colors.${entry[mode]}}` };
        }
        if (!leaf) throw new Error(`legacy alias ${name} has no ${mode} target`);
        (legacy[role] ??= {})[rest.join('-')] = { $value: leaf.$value };
    }

    const out: Record<string, DtcgGroup> = {};
    for (const [role, group] of Object.entries(colors)) {
        if (role.startsWith('$')) {
            out[role] = group;
            continue;
        }
        const meta = Object.fromEntries(Object.entries(group).filter(([k]) => k.startsWith('$')));
        const own = Object.fromEntries(Object.entries(group).filter(([k]) => !k.startsWith('$')));
        out[role] = { ...meta, ...legacy[role], ...own } as DtcgGroup;
    }
    return { ...semantic, colors: out as DtcgGroup };
}

export function loadRaws(): Raws {
    const primitiveColorLight = readRaw('primitive-color.light.json');
    const primitiveColorDark = readRaw('primitive-color.dark.json');
    return {
        primitiveColorLight,
        primitiveColorDark,
        semanticColorLight: withLegacyAliases(
            readRaw('semantic-color.light.json'),
            primitiveColorLight,
            'light',
        ),
        semanticColorDark: withLegacyAliases(
            readRaw('semantic-color.dark.json'),
            primitiveColorDark,
            'dark',
        ),
        borderRadius: readRaw('border-radius.json'),
        dimension: readRaw('dimension.json'),
        space: readRaw('space.json'),
        typography: readRaw('typography.json'),
        textStyle: readRaw('text-style.json'),
        shadow: readRaw('shadow.json'),
    };
}
