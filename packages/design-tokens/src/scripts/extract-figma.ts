/**
 * `pnpm generate`: reads Figma Variables and effect styles through the REST API
 * and rewrites the raws listed in `FIGMA_SOURCES`. Needs `FIGMA_TOKEN` in the
 * repo-root `.env`.
 *
 * The REST response shapes below follow the public Figma REST docs and the
 * Plugin API inspection of both files. They have not been checked against a
 * live response yet; verify them with a fresh token before the first
 * extraction PR.
 */
import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { format, resolveConfig } from 'prettier';

import { VENDOR_EXTENSION, isDtcgLeaf } from '../emitters/encode-value';
import {
    FIGMA_SOURCES,
    FONT_WEIGHTS,
    NON_COLOR_GROUPS,
    type NonColorType,
    type RawFileName,
} from '../inputs/figma-sources';
import { LEGACY_ALIASES } from '../inputs/legacy-aliases';
import { buildTokenModel } from '../model/token-model';
import type { DtcgColorValue, DtcgFile, DtcgLeaf, DtcgShadowValue, DtcgValue } from '../types';
import { loadRaws } from './load-raws';

// --- parsed Figma data -----------------------------------------------------

export interface FigmaColor {
    r: number;
    g: number;
    b: number;
    a: number;
}

export type FigmaValue =
    | { kind: 'alias'; id: string; /** 0 to 1 */ opacity?: number }
    | ({ kind: 'color' } & FigmaColor)
    | { kind: 'number'; value: number }
    | { kind: 'string'; value: string }
    | { kind: 'boolean'; value: boolean };

export interface FigmaVariable {
    id: string;
    key: string;
    name: string;
    collectionId: string;
    description: string;
    /** `codeSyntax.WEB`, e.g. `var(--vapor-color-red-500)`. */
    web?: string;
    valuesByMode: Record<string, FigmaValue>;
}

export interface FigmaCollection {
    id: string;
    name: string;
    /** A library collection the file references; it can share a local collection's name. */
    remote: boolean;
    defaultModeId: string;
    modes: { modeId: string; name: string }[];
    variableIds: string[];
}

export interface VariablesFile {
    variables: Map<string, FigmaVariable>;
    collections: FigmaCollection[];
}

export interface DropShadow {
    color: FigmaColor;
    offset: { x: number; y: number };
    radius: number;
    spread: number;
    visible: boolean;
}

export interface EffectStyle {
    name: string;
    effects: DropShadow[];
}

export interface FigmaSnapshot {
    foundation: VariablesFile;
    primitives: VariablesFile;
    effectStyles: EffectStyle[];
}

// --- REST boundary ---------------------------------------------------------

type Json = Record<string, unknown>;

function fail(at: string, expected: string): never {
    throw new Error(`Figma response: ${at} is not ${expected}`);
}
function obj(v: unknown, at: string): Json {
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : fail(at, 'an object');
}
function arr(v: unknown, at: string): unknown[] {
    return Array.isArray(v) ? v : fail(at, 'an array');
}
function str(v: unknown, at: string): string {
    return typeof v === 'string' ? v : fail(at, 'a string');
}
function num(v: unknown, at: string): number {
    return typeof v === 'number' && Number.isFinite(v) ? v : fail(at, 'a number');
}

function parseColor(v: unknown, at: string): FigmaColor {
    const o = obj(v, at);
    return {
        r: num(o.r, `${at}.r`),
        g: num(o.g, `${at}.g`),
        b: num(o.b, `${at}.b`),
        a: num(o.a, `${at}.a`),
    };
}

function parseValue(v: unknown, at: string): FigmaValue {
    if (typeof v === 'number') return { kind: 'number', value: v };
    if (typeof v === 'string') return { kind: 'string', value: v };
    if (typeof v === 'boolean') return { kind: 'boolean', value: v };
    const o = obj(v, at);
    if (o.type === 'VARIABLE_ALIAS') return { kind: 'alias', id: str(o.id, `${at}.id`) };
    // Translucent alias as seen through the Plugin API: opacity in percent.
    if ('opacity' in o) {
        const alias = obj(o.color, `${at}.color`);
        if (alias.type !== 'VARIABLE_ALIAS') fail(`${at}.color`, 'a VARIABLE_ALIAS');
        return {
            kind: 'alias',
            id: str(alias.id, `${at}.color.id`),
            opacity: num(o.opacity, `${at}.opacity`) / 100,
        };
    }
    return { kind: 'color', ...parseColor(o, at) };
}

/** `GET /v1/files/:key/variables/local`. */
export function parseVariables(json: unknown): VariablesFile {
    const meta = obj(obj(json, 'body').meta, 'meta');
    const variables = new Map<string, FigmaVariable>();
    for (const [id, raw] of Object.entries(obj(meta.variables, 'meta.variables'))) {
        const at = `variables[${id}]`;
        const v = obj(raw, at);
        const codeSyntax = v.codeSyntax === undefined ? {} : obj(v.codeSyntax, `${at}.codeSyntax`);
        const values = obj(v.valuesByMode, `${at}.valuesByMode`);
        variables.set(id, {
            id,
            key: str(v.key, `${at}.key`),
            name: str(v.name, `${at}.name`),
            collectionId: str(v.variableCollectionId, `${at}.variableCollectionId`),
            description: typeof v.description === 'string' ? v.description : '',
            web: typeof codeSyntax.WEB === 'string' ? codeSyntax.WEB : undefined,
            valuesByMode: Object.fromEntries(
                Object.entries(values).map(([mode, value]) => [
                    mode,
                    parseValue(value, `${at}.valuesByMode.${mode}`),
                ]),
            ),
        });
    }
    const collections = Object.entries(
        obj(meta.variableCollections, 'meta.variableCollections'),
    ).map(([id, raw]): FigmaCollection => {
        const at = `variableCollections[${id}]`;
        const c = obj(raw, at);
        return {
            id,
            name: str(c.name, `${at}.name`),
            remote: c.remote === true,
            defaultModeId: str(c.defaultModeId, `${at}.defaultModeId`),
            modes: arr(c.modes, `${at}.modes`).map((m, i) => {
                const mode = obj(m, `${at}.modes[${i}]`);
                return {
                    modeId: str(mode.modeId, `${at}.modes[${i}].modeId`),
                    name: str(mode.name, `${at}.modes[${i}].name`),
                };
            }),
            variableIds: arr(c.variableIds, `${at}.variableIds`).map((x, i) =>
                str(x, `${at}.variableIds[${i}]`),
            ),
        };
    });
    return { variables, collections };
}

/** `GET /v1/files/:key/styles`, effect styles only. */
export function listEffectStyles(json: unknown): { name: string; nodeId: string }[] {
    const styles = arr(obj(obj(json, 'body').meta, 'meta').styles, 'meta.styles');
    return styles.flatMap((raw, i) => {
        const s = obj(raw, `meta.styles[${i}]`);
        if (s.style_type !== 'EFFECT') return [];
        return [
            {
                name: str(s.name, `meta.styles[${i}].name`),
                nodeId: str(s.node_id, `meta.styles[${i}].node_id`),
            },
        ];
    });
}

/** `GET /v1/files/:key/nodes?ids=…` for the given styles. */
export function parseEffectStyles(
    styles: { name: string; nodeId: string }[],
    json: unknown,
): EffectStyle[] {
    const nodes = obj(obj(json, 'body').nodes, 'nodes');
    return styles.map(({ name, nodeId }) => {
        const at = `nodes[${nodeId}]`;
        const document = obj(obj(nodes[nodeId], at).document, `${at}.document`);
        const effects = arr(document.effects, `${at}.document.effects`).map((e, i) => {
            const eat = `${at}.document.effects[${i}]`;
            const effect = obj(e, eat);
            if (effect.type !== 'DROP_SHADOW') {
                throw new Error(`effect style ${name}: unsupported effect ${String(effect.type)}`);
            }
            const offset = obj(effect.offset, `${eat}.offset`);
            return {
                color: parseColor(effect.color, `${eat}.color`),
                offset: {
                    x: num(offset.x, `${eat}.offset.x`),
                    y: num(offset.y, `${eat}.offset.y`),
                },
                radius: num(effect.radius, `${eat}.radius`),
                spread: effect.spread === undefined ? 0 : num(effect.spread, `${eat}.spread`),
                visible: effect.visible !== false,
            };
        });
        return { name, effects };
    });
}

// --- color -----------------------------------------------------------------

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** sRGB (0 to 1) to OKLCH `[L, C, H]`, Björn Ottosson's matrices. */
export function rgbToOklch({ r, g, b }: FigmaColor): [number, number, number] {
    const [lr, lg, lb] = [r, g, b].map(toLinear);
    const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
    const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
    const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
    const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
    const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const H = (Math.atan2(B, A) * 180) / Math.PI;
    return [L, Math.hypot(A, B), H < 0 ? H + 360 : H];
}

function oklchValue(color: FigmaColor): DtcgColorValue {
    const value: DtcgColorValue = { colorSpace: 'oklch', components: rgbToOklch(color) };
    if (color.a < 1) value.alpha = color.a;
    return value;
}

const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

function rgba({ r, g, b, a }: FigmaColor): string {
    const [R, G, B] = [r, g, b].map((c) => Math.round(c * 255));
    return `rgba(${R}, ${G}, ${B}, ${round4(a)})`;
}

// --- Figma → raws ----------------------------------------------------------

export const DTCG_SCHEMA = 'https://www.designtokens.org/schemas/2025.10/format.json';

const RAW_FILES: readonly RawFileName[] = [
    'primitive-color.light',
    'primitive-color.dark',
    'semantic-color.light',
    'semantic-color.dark',
    'border-radius',
    'dimension',
    'space',
    'typography',
    'shadow',
];

const MODES = ['light', 'dark'] as const;
type Mode = (typeof MODES)[number];

const NAME_CHARS = /^[A-Za-z0-9/_-]+$/;

/** `--vapor-color-background-canvas-base` → `['colors', 'background', 'canvas-base']`. */
function rawPath(name: string): string[] {
    const [top, group, ...rest] = name.slice('--vapor-'.length).split('-');
    if (!group) throw new Error(`${name}: expected --vapor-<category>-<name>`);
    return [top === 'color' ? 'colors' : top, group, ...(rest.length ? [rest.join('-')] : [])];
}

function withMeta(description: string, leaf: DtcgLeaf): DtcgLeaf {
    return description ? { $description: description, ...leaf } : leaf;
}

/**
 * Turns parsed Figma data into raws, naming each token by the rules in
 * `FIGMA_SOURCES`. Throws on a variable name with a character outside
 * `[A-Za-z0-9/_-]`, a duplicate CSS name, an alias that resolves to nothing, a
 * semantic color whose alias target is not a Primitives color of its theme or
 * `base/`, a `primitiveRefs` literal that differs from the primitive it
 * references, a font weight outside `FONT_WEIGHTS` or off its token name, or a
 * missing collection, mode or effect style. Rounds every number to 4 decimals.
 * Warns when codeSyntax.WEB disagrees with the rule name.
 */
export function extractRaws({
    foundation,
    primitives,
    effectStyles,
}: FigmaSnapshot): Record<RawFileName, DtcgFile> {
    const files = Object.fromEntries(
        RAW_FILES.map((file) => [file, { $schema: DTCG_SCHEMA }]),
    ) as Record<RawFileName, DtcgFile>;
    for (const file of RAW_FILES.filter((f) => f.includes('color'))) {
        files[file].colors = { $type: 'color' };
    }
    files.shadow.shadow = { $type: 'shadow' };

    const collections = new Map(
        [...foundation.collections, ...primitives.collections].map((c) => [c.id, c]),
    );
    const primitivesByKey = new Map([...primitives.variables.values()].map((v) => [v.key, v]));
    // A remote alias id is `VariableID:<key>/<local id>`; the key finds it in the Primitives file.
    const lookup = (id: string) =>
        foundation.variables.get(id) ??
        primitives.variables.get(id) ??
        primitivesByKey.get(/^VariableID:([^/]+)\//.exec(id)?.[1] ?? '');

    const valueIn = (v: FigmaVariable, modeId: string, label: string): FigmaValue =>
        v.valuesByMode[modeId] ?? fail(`${v.name} (${label})`, 'set');

    const resolveLiteral = (value: FigmaValue, at: string, depth = 0): FigmaValue => {
        if (value.kind !== 'alias') return value;
        if (value.opacity !== undefined) {
            throw new Error(`${at}: only semantic colors may alias with opacity`);
        }
        const target = lookup(value.id);
        if (!target) throw new Error(`${at}: alias ${value.id} resolves to no variable`);
        const collection = collections.get(target.collectionId);
        if (!collection || depth > 16) throw new Error(`${at}: alias ${value.id} does not resolve`);
        return resolveLiteral(
            valueIn(target, collection.defaultModeId, 'default mode'),
            `${at} → ${target.name}`,
            depth + 1,
        );
    };

    const collectionNamed = (name: string, file = foundation, label = 'Foundation') =>
        file.collections.find((c) => c.name === name && !c.remote) ??
        fail(`collection "${name}"`, `in the ${label} file`);

    const modeOf = (c: FigmaCollection, name?: string): string => {
        if (name === undefined) {
            if (c.modes.length !== 1) throw new Error(`${c.name}: expected one mode`);
            return c.modes[0].modeId;
        }
        return (
            c.modes.find((m) => m.name === name)?.modeId ??
            fail(`mode "${name}" of ${c.name}`, 'found')
        );
    };

    const members = (
        c: FigmaCollection,
        { include, exclude }: { include?: readonly string[]; exclude?: readonly string[] } = {},
        file = foundation,
    ) =>
        c.variableIds
            .map((id) => file.variables.get(id) ?? fail(`${c.name} member ${id}`, 'a variable'))
            .filter((v) => !include || include.some((prefix) => v.name.startsWith(prefix)))
            .filter((v) => !exclude?.some((prefix) => v.name.startsWith(prefix)))
            .map((v) => {
                if (!NAME_CHARS.test(v.name)) {
                    throw new Error(
                        `${JSON.stringify(v.name)}: variable name has a character outside [A-Za-z0-9/_-]`,
                    );
                }
                return v;
            });

    const claimed = new Set<string>();
    /** `scope` keeps light and dark primitives apart; they share names. */
    const claim = (name: string, scope = ''): string => {
        if (claimed.has(scope + name)) throw new Error(`duplicate CSS name ${name}`);
        claimed.add(scope + name);
        return name;
    };
    /** Warns when codeSyntax.WEB names the token differently; the rule name wins. */
    const checkWeb = (v: FigmaVariable, name: string) => {
        const web = v.web
            ?.trim()
            .replace(/^var\((.*)\)$/, '$1')
            .replace(/^--/, '');
        if (web && web !== name.slice(2)) {
            console.warn(`${v.name}: codeSyntax.WEB ${v.web} differs from rule name ${name}`);
        }
    };
    const lastSegment = (v: FigmaVariable) => v.name.slice(v.name.lastIndexOf('/') + 1);

    const put = (file: RawFileName, name: string, leaf: DtcgLeaf, type: string) => {
        const path = rawPath(name);
        let node = files[file] as Record<string, unknown>;
        path.slice(0, -1).forEach((key, i) => {
            const existing = node[key];
            if (isDtcgLeaf(existing)) throw new Error(`${name}: ${key} is already a token`);
            node[key] = existing ?? (i === path.length - 2 ? { $type: type } : {});
            node = node[key] as Record<string, unknown>;
        });
        const key = path[path.length - 1];
        if (key in node) throw new Error(`${name}: ${key} is already a group`);
        node[key] = leaf;
    };

    // Primitive colors: straight from the Primitives file, one theme per name prefix.
    const primitivesCollection = collectionNamed(
        FIGMA_SOURCES.primitives.collection,
        primitives,
        'Primitives',
    );
    const primitiveMode = modeOf(primitivesCollection);
    /**
     * Primitives variable key → its CSS name. Keyed by key, not id: the Foundation
     * file carries its own remote copies of these variables under other ids.
     */
    const primitiveName = new Map<string, string>();
    /** `<mode><CSS name>` → Figma literal, for the `primitiveRefs` drift check. */
    const primitiveLiteral = new Map<string, FigmaColor>();
    const deferredRefs: (() => void)[] = [];
    for (const v of members(primitivesCollection, {}, primitives)) {
        const [prefix] = v.name.split('/');
        const themes: readonly Mode[] =
            prefix === 'base' ? MODES : MODES.filter((mode) => mode === prefix);
        if (themes.length === 0) {
            throw new Error(`${v.name}: Primitives name must start with light/, dark/ or base/`);
        }
        const name = `--vapor-color-${lastSegment(v)}`;
        checkWeb(v, name);
        primitiveName.set(v.key, name);
        const literal = resolveLiteral(valueIn(v, primitiveMode, 'only mode'), v.name);
        if (literal.kind !== 'color') throw new Error(`${v.name}: not a color`);
        for (const mode of themes) {
            claim(name, mode);
            primitiveLiteral.set(mode + name, literal);
            const refName = FIGMA_SOURCES.primitiveRefs[lastSegment(v)]?.[mode];
            const ref = refName && `--vapor-color-${refName}`;
            const write = ($value: DtcgLeaf['$value']) =>
                put(`primitive-color.${mode}`, name, withMeta(v.description, { $value }), 'color');
            if (!ref) {
                write(oklchValue(literal));
                continue;
            }
            // The referenced primitive may come later in the collection.
            deferredRefs.push(() => {
                const at = `${v.name} (${mode})`;
                const target = primitiveLiteral.get(mode + ref);
                if (!target) throw new Error(`${at}: referenced primitive ${ref} does not exist`);
                if (rgba(literal) !== rgba(target)) {
                    throw new Error(`${at}: ${rgba(literal)} differs from ${ref} ${rgba(target)}`);
                }
                write(`{${rawPath(ref).join('.')}}`);
            });
        }
    }
    for (const resolveRef of deferredRefs) resolveRef();

    // Semantic colors: aliases to a Primitives color of the same theme, or `base/`.
    const { color } = FIGMA_SOURCES;
    for (const collectionName of color.collections) {
        const c = collectionNamed(collectionName);
        const modes = { light: modeOf(c, color.modes.light), dark: modeOf(c, color.modes.dark) };
        for (const v of members(c, color)) {
            const role = v.name.slice(0, v.name.indexOf('/'));
            const last = lastSegment(v);
            const name = claim(
                `--vapor-color-${last.startsWith(`${role}-`) ? last : `${role}-${last}`}`,
            );
            checkWeb(v, name);
            for (const mode of MODES) {
                const at = `${v.name} (${mode})`;
                const value = valueIn(v, modes[mode], mode);
                if (value.kind !== 'alias')
                    throw new Error(`${at}: a semantic color must alias a primitive`);
                const target = lookup(value.id);
                if (!target) throw new Error(`${at}: alias ${value.id} resolves to no variable`);
                const ref = primitiveName.get(target.key);
                if (
                    !ref ||
                    !(target.name.startsWith(`${mode}/`) || target.name.startsWith('base/'))
                ) {
                    throw new Error(
                        `${at}: alias target ${target.name} is not a ${mode}/ or base/ Primitives color`,
                    );
                }
                const leaf: DtcgLeaf = { $value: `{${rawPath(ref).join('.')}}` };
                const opacity = value.opacity === undefined ? 1 : round4(value.opacity);
                if (opacity !== 1) leaf.$extensions = { [VENDOR_EXTENSION]: { opacity } };
                put(`semantic-color.${mode}`, name, withMeta(v.description, leaf), 'color');
            }
        }
    }

    // Sizes and typography: one mode each.
    const { scaling, radius, typography } = FIGMA_SOURCES;
    const nonColorSources: { collection: string; mode?: string; include?: readonly string[] }[] = [
        scaling,
        radius,
        typography,
    ];
    for (const source of nonColorSources) {
        const c = collectionNamed(source.collection);
        const modeId = modeOf(c, source.mode);
        for (const v of members(c, source)) {
            const name = claim(`--vapor-${lastSegment(v)}`);
            checkWeb(v, name);
            const [top, group] = rawPath(name);
            const spec = NON_COLOR_GROUPS[`${top}-${group}`];
            if (!spec) throw new Error(`${v.name}: ${name} is in no known token group`);
            const literal = resolveLiteral(valueIn(v, modeId, source.mode ?? 'only mode'), v.name);
            put(
                spec.file,
                name,
                withMeta(v.description, { $value: toDtcg(literal, spec.type, v.name, name) }),
                spec.type,
            );
        }
    }

    const styles = new Map(effectStyles.map((s) => [s.name, s]));
    for (const [styleName, token] of Object.entries(FIGMA_SOURCES.shadow.styles)) {
        const style = styles.get(styleName) ?? fail(`effect style "${styleName}"`, 'found');
        const shadows = style.effects.filter((e) => e.visible).map(toShadow);
        if (shadows.length === 0) throw new Error(`effect style ${styleName}: no visible shadow`);
        const name = claim(`--vapor-shadow-${token}`);
        put('shadow', name, { $value: shadows.length === 1 ? shadows[0] : shadows }, 'shadow');
    }

    return files;
}

function toDtcg(value: FigmaValue, type: NonColorType, at: string, name: string): DtcgValue {
    if (type === 'dimension') {
        if (value.kind !== 'number') throw new Error(`${at}: expected a number`);
        return { value: round4(value.value), unit: 'px' };
    }
    if (value.kind !== 'string') throw new Error(`${at}: expected a string`);
    if (type === 'fontFamily') return value.value;
    const weight = Object.hasOwn(FONT_WEIGHTS, value.value) ? FONT_WEIGHTS[value.value] : NaN;
    if (!name.endsWith(`-${weight}`)) {
        throw new Error(`${at}: font weight "${value.value}" does not match ${name}`);
    }
    return weight;
}

function toShadow(effect: DropShadow): DtcgShadowValue {
    const px = (value: number) => ({ value: round4(value), unit: 'px' });
    return {
        offsetX: px(effect.offset.x),
        offsetY: px(effect.offset.y),
        blur: px(effect.radius),
        spread: px(effect.spread),
        color: rgba(effect.color),
    };
}

// --- CLI -------------------------------------------------------------------

const RAWS_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../raws');

async function getJson(path: string, token: string): Promise<unknown> {
    const res = await fetch(`https://api.figma.com${path}`, {
        headers: { 'X-Figma-Token': token },
    });
    if (!res.ok) throw new Error(`GET ${path}: ${res.status} ${await res.text()}`);
    return res.json();
}

async function main(): Promise<void> {
    const token = process.env.FIGMA_TOKEN;
    if (!token) {
        throw new Error(
            'FIGMA_TOKEN is not set. Add it to the repo-root .env with the ' +
                'file_variables:read and file_content:read scopes.',
        );
    }
    const { foundation, primitives } = FIGMA_SOURCES.files;
    const wanted: string[] = Object.keys(FIGMA_SOURCES.shadow.styles);
    const [foundationJson, primitivesJson, stylesJson] = await Promise.all([
        getJson(`/v1/files/${foundation}/variables/local`, token),
        getJson(`/v1/files/${primitives}/variables/local`, token),
        getJson(`/v1/files/${foundation}/styles`, token),
    ]);
    const styles = listEffectStyles(stylesJson).filter((s) => wanted.includes(s.name));
    const ids = encodeURIComponent(styles.map((s) => s.nodeId).join(','));
    const nodesJson = styles.length
        ? await getJson(`/v1/files/${foundation}/nodes?ids=${ids}`, token)
        : { nodes: {} };

    const files = extractRaws({
        foundation: parseVariables(foundationJson),
        primitives: parseVariables(primitivesJson),
        effectStyles: parseEffectStyles(styles, nodesJson),
    });

    // Fails before any write when a legacy alias lost its target.
    buildTokenModel(
        {
            ...loadRaws(),
            primitiveColorLight: files['primitive-color.light'],
            primitiveColorDark: files['primitive-color.dark'],
            semanticColorLight: files['semantic-color.light'],
            semanticColorDark: files['semantic-color.dark'],
            borderRadius: files['border-radius'],
            dimension: files.dimension,
            space: files.space,
            typography: files.typography,
            shadow: files.shadow,
        },
        LEGACY_ALIASES,
    );

    for (const file of RAW_FILES) {
        const path = resolve(RAWS_DIR, `${file}.json`);
        const config = await resolveConfig(path);
        writeFileSync(
            path,
            await format(JSON.stringify(files[file]), { ...config, filepath: path }),
        );
    }
    console.log(`Wrote ${RAW_FILES.length} raws files from Figma.`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    await main();
}
