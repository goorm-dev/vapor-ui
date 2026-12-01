import { describe, expect, it, vi } from 'vitest';

import { encodeLeaf } from '~/emitters/encode-value';
import { buildTokenModel } from '~/model/token-model';
import {
    extractRaws,
    listEffectStyles,
    parseEffectStyles,
    parseVariables,
    rgbToOklch,
} from '~/scripts/extract-figma';
import type { DtcgLeaf } from '~/types';

/*
 * Fixtures follow the REST shape of `GET /v1/files/:key/variables/local`,
 * `/styles` and `/nodes`. The shape is assumed from the Figma docs and has not
 * been checked against a live response.
 */

type Json = Record<string, any>;

const rgb = (r: number, g: number, b: number, a = 1) => ({ r, g, b, a });
const alias = (id: string) => ({ type: 'VARIABLE_ALIAS', id });
/** Alias into the Primitives library as the Foundation file sees it. */
const remote = (key: string) => alias(`VariableID:${key}/1:99`);
const web = (name: string) => ({ WEB: `var(${name})` });

function variable(collection: string, name: string, valuesByMode: Json, codeSyntax: Json = {}) {
    return { key: `key-${name}`, name, variableCollectionId: collection, codeSyntax, valuesByMode };
}

function collection(name: string, modes: string[], variableIds: string[]) {
    return {
        name,
        defaultModeId: `${name}:${modes[0]}`,
        modes: modes.map((mode) => ({ modeId: `${name}:${mode}`, name: mode })),
        variableIds,
    };
}

function file(collections: Json, variables: Json) {
    return { status: 200, error: false, meta: { variableCollections: collections, variables } };
}

function primitivesJson() {
    const P = 'VariableCollectionId:p';
    const prim = (name: string, key: string, color: Json, codeSyntax: Json = {}) => ({
        ...variable(P, name, { 'prim:value': color }, codeSyntax),
        key,
    });
    const vars: Json = {
        'p:red-light': prim('light/red/red-500', 'kRedLight', rgb(1, 0, 0), {
            WEB: 'vapor-color-red-500',
        }),
        'p:red-dark': prim('dark/red/red-500', 'kRedDark', rgb(0.8, 0, 0)),
        'p:blue-light': prim('light/blue/blue-500', 'kBlueLight', rgb(0, 0, 1)),
        'p:blue-dark': prim('dark/blue/blue-500', 'kBlueDark', rgb(0, 0, 0.8)),
        'p:white': prim('base/white', 'kWhite', rgb(1, 1, 1)),
        'p:canvas-light': prim('light/canvas', 'kCanvasLight', rgb(1, 1, 1)),
        'p:canvas-dark': prim('dark/canvas', 'kCanvasDark', rgb(0.1, 0.1, 0.1)),
        'p:gray-000-light': prim('light/gray/gray-000', 'kGray000Light', rgb(1, 1, 1)),
        'p:gray-000-dark': prim('dark/gray/gray-000', 'kGray000Dark', rgb(0, 0, 0)),
        'p:gray-025-light': prim('light/gray/gray-025', 'kGray025Light', rgb(0.9, 0.9, 0.9)),
        'p:gray-025-dark': prim('dark/gray/gray-025', 'kGray025Dark', rgb(0.1, 0.1, 0.1)),
    };
    return file(
        { [P]: { ...collection('prim', ['value'], Object.keys(vars)), name: '⚙️Primitives' } },
        vars,
    );
}

function foundationJson() {
    const lightDark = (light: unknown, dark: unknown = light) => ({
        'color:light': light,
        'color:dark': dark,
    });
    const goormLightDark = (light: unknown, dark: unknown) => ({
        'goorm:light': light,
        'goorm:dark': dark,
    });
    const color: Json = {
        'f:danger': variable(
            'C',
            'background/background-danger',
            lightDark(remote('kRedLight'), remote('kRedDark')),
            web('--vapor-color-background-danger'),
        ),
        'f:canvas-base': variable(
            'C',
            'background/canvas/canvas-base',
            lightDark(remote('kCanvasLight'), remote('kCanvasDark')),
        ),
        'f:backdrop': variable(
            'C',
            'background/canvas/canvas-backdrop',
            lightDark({ color: remote('kWhite'), opacity: 32 }),
        ),
        // Excluded: its alias resolves to nothing, so extraction would fail if it were read.
        'f:logo': variable('C', 'foreground/logo/logo-normal', lightDark(remote('kGone'))),
        'f:hover': variable('C', 'interaction/hover', lightDark(remote('kBlueLight'))),
    };
    const goorm: Json = {
        'g:primary': variable(
            'G',
            'background/background-primary',
            goormLightDark(remote('kBlueLight'), remote('kBlueDark')),
        ),
    };
    const scaling: Json = {
        's:space': variable(
            'S',
            'size/size-space-100',
            { 'scaling:scaling-090': 7, 'scaling:scaling-100': 8 },
            web('--vapor-size-space-100'),
        ),
        's:font': variable('S', 'typography/typography-fontSize-100', {
            'scaling:scaling-090': 14,
            'scaling:scaling-100': 16,
        }),
        's:other': variable('S', 'other/thing', {
            'scaling:scaling-090': 1,
            'scaling:scaling-100': 1,
        }),
    };
    const radius: Json = {
        'r:100': variable('R', 'size-borderRadius-100', { 'radius:sm': 2, 'radius:md': 4 }),
    };
    const typography: Json = {
        't:sans': variable('T', 'typography-fontFamily-sans', { 'type:value': 'Pretendard' }),
        't:700': variable('T', 'typography-fontWeight-700', { 'type:value': 'bold' }),
        't:lh': variable('T', 'typography-lineHeight-100', { 'type:value': 24 }),
        // Figma stores floats as float32.
        't:ls': variable('T', 'typography-letterSpacing-100', {
            'type:value': -0.10000000149011612,
        }),
    };
    return file(
        {
            // The live Foundation file also lists library collections under the same names.
            remoteScaling: {
                ...collection('remote', ['100%'], []),
                name: '● Token/Scaling',
                remote: true,
            },
            C: {
                ...collection('color', ['light', 'dark'], Object.keys(color)),
                name: '● Token/Color',
            },
            G: {
                ...collection('goorm', ['light', 'dark'], Object.keys(goorm)),
                name: '● Token/Color(goorm)',
            },
            S: {
                ...collection('scaling', ['scaling-090', 'scaling-100'], Object.keys(scaling)),
                name: '● Token/Scaling',
            },
            R: {
                ...collection('radius', ['sm', 'md'], Object.keys(radius)),
                name: '● Token/Radius',
            },
            T: {
                ...collection('type', ['value'], Object.keys(typography)),
                name: '● Token/Typography',
            },
        },
        {
            ...color,
            ...goorm,
            ...scaling,
            ...radius,
            ...typography,
            // The live Foundation file holds remote copies of the Primitives it aliases.
            'VariableID:kRedDark/1:99': {
                ...variable('remote-primitives', 'dark/red/red-500', {}),
                key: 'kRedDark',
            },
        },
    );
}

const shadow = (y: number, blur: number, visible = true) => ({
    type: 'DROP_SHADOW',
    visible,
    color: rgb(0, 0, 0, 0.2),
    offset: { x: 0, y },
    radius: blur,
    spread: 0,
});

function stylesJson() {
    const styles = ['sm', '', 'lg', 'xl'].map((suffix, i) => ({
        key: `s${i}`,
        node_id: `9:${i}`,
        style_type: 'EFFECT',
        name: `Box-shadow/$box-shadow${suffix ? `-${suffix}` : ''}`,
    }));
    return {
        meta: { styles: [...styles, { key: 'f', node_id: '9:9', style_type: 'FILL', name: 'x' }] },
    };
}

function nodesJson() {
    const doc = (effects: unknown[]) => ({ document: { effects } });
    return {
        nodes: {
            '9:0': doc([shadow(1, 3)]),
            '9:1': doc([shadow(2, 4), shadow(9, 9, false)]),
            '9:2': doc([shadow(4, 8), shadow(1, 2)]),
            '9:3': doc([shadow(8, 16)]),
        },
    };
}

function extract(mutate?: (foundation: Json, primitives: Json) => void) {
    const foundation = foundationJson();
    const primitives = primitivesJson();
    mutate?.(foundation.meta.variables, primitives.meta.variables);
    const styles = listEffectStyles(stylesJson());
    return extractRaws({
        foundation: parseVariables(foundation),
        primitives: parseVariables(primitives),
        effectStyles: parseEffectStyles(styles, nodesJson()),
    });
}

function model(files: ReturnType<typeof extract>, legacyAliases: Record<string, string> = {}) {
    const tokens = buildTokenModel(
        {
            primitiveColorLight: files['primitive-color.light'],
            primitiveColorDark: files['primitive-color.dark'],
            semanticColorLight: files['semantic-color.light'],
            semanticColorDark: files['semantic-color.dark'],
            borderRadius: files['border-radius'],
            dimension: files.dimension,
            space: files.space,
            typography: files.typography,
            textStyle: {},
            shadow: files.shadow,
        },
        legacyAliases,
    );
    return new Map(tokens.map((t) => [t.name, t]));
}

describe('extractRaws', () => {
    const files = extract();
    const leaf = (file: keyof typeof files, ...path: string[]) =>
        path.reduce<any>((node, key) => node[key], files[file]) as DtcgLeaf;

    it('reads primitive colors from the Primitives file, one theme per name prefix', () => {
        const light = leaf('primitive-color.light', 'colors', 'red', '500').$value as Json;
        const dark = leaf('primitive-color.dark', 'colors', 'red', '500').$value as Json;
        expect(light.colorSpace).toBe('oklch');
        expect(light.components[0]).toBeCloseTo(0.628, 3);
        expect(dark.components[0]).toBeLessThan(light.components[0]);
    });

    it('writes canvas as a reference to the gray of each theme', () => {
        expect(leaf('primitive-color.light', 'colors', 'canvas').$value).toBe('{colors.gray.000}');
        expect(leaf('primitive-color.dark', 'colors', 'canvas').$value).toBe('{colors.gray.025}');
        const canvas = model(files).get('--vapor-color-canvas');
        expect(canvas).toMatchObject({
            light: 'var(--vapor-color-gray-000)',
            dark: 'var(--vapor-color-gray-025)',
        });
    });

    it('writes base/ primitives into both themes', () => {
        expect(leaf('primitive-color.light', 'colors', 'white').$value).toEqual(
            leaf('primitive-color.dark', 'colors', 'white').$value,
        );
    });

    it('names semantic colors by rule and aliases the primitive of each theme', () => {
        const byName = model(files);
        expect(byName.get('--vapor-color-background-danger')).toMatchObject({
            light: 'var(--vapor-color-red-500)',
            dark: 'var(--vapor-color-red-500)',
        });
        expect(byName.get('--vapor-color-background-canvas-base')?.light).toBe(
            'var(--vapor-color-canvas)',
        );
        expect(byName.get('--vapor-color-background-primary')?.dark).toBe(
            'var(--vapor-color-blue-500)',
        );
    });

    it('stores alias + opacity as the io.goorm.vapor opacity extension', () => {
        const backdrop = leaf('semantic-color.light', 'colors', 'background', 'canvas-backdrop');
        expect(backdrop.$value).toBe('{colors.white}');
        expect(backdrop.$extensions).toEqual({ 'io.goorm.vapor': { opacity: 0.32 } });
        expect(encodeLeaf(backdrop)).toBe(
            'color-mix(in oklch, var(--vapor-color-white) 32%, transparent)',
        );
    });

    it('keeps background-canvas-dim working as a legacy alias of canvas-backdrop', () => {
        const byName = model(files, { 'background-canvas-dim': 'background-canvas-backdrop' });
        expect(byName.get('--vapor-color-background-canvas-dim')?.light).toBe(
            byName.get('--vapor-color-background-canvas-backdrop')?.light,
        );
    });

    it('skips groups outside the allowlist and inside the exclude list', () => {
        expect((files['semantic-color.light'].colors as Json).interaction).toBeUndefined();
        expect((files['semantic-color.light'].colors as Json).foreground).toBeUndefined();
    });

    it('names sizes and typography by their last path segment, with their DTCG types', () => {
        expect(files.space.size).toEqual({
            space: { $type: 'dimension', '100': { $value: { value: 8, unit: 'px' } } },
        });
        expect(leaf('border-radius', 'size', 'borderRadius', '100').$value).toEqual({
            value: 4,
            unit: 'px',
        });
        const typography = files.typography.typography as Json;
        expect(typography.fontSize['100'].$value).toEqual({ value: 16, unit: 'px' });
        expect(typography.fontFamily).toEqual({
            $type: 'fontFamily',
            sans: { $value: 'Pretendard' },
        });
        expect(typography.fontWeight['700'].$value).toBe(700);
        expect(typography.lineHeight).toEqual({
            $type: 'dimension',
            '100': { $value: { value: 24, unit: 'px' } },
        });
    });

    it('rounds Figma float noise to 4 decimals', () => {
        expect(leaf('typography', 'typography', 'letterSpacing', '100').$value).toEqual({
            value: -0.1,
            unit: 'px',
        });
    });

    it('reads shadows from effect styles, dropping hidden effects', () => {
        const sm = leaf('shadow', 'shadow', 'sm').$value;
        expect(sm).toEqual({
            offsetX: { value: 0, unit: 'px' },
            offsetY: { value: 1, unit: 'px' },
            blur: { value: 3, unit: 'px' },
            spread: { value: 0, unit: 'px' },
            color: 'rgba(0, 0, 0, 0.2)',
        });
        expect(leaf('shadow', 'shadow', 'md').$value).not.toBeInstanceOf(Array);
        expect(leaf('shadow', 'shadow', 'lg').$value).toHaveLength(2);
    });

    it('produces raws the token model emits', () => {
        const byName = model(files);
        expect(byName.get('--vapor-size-space-100')?.light).toBe(
            'calc(var(--vapor-scale-factor, 1) * 8px)',
        );
        expect(byName.get('--vapor-typography-lineHeight-100')?.light).toBe(
            'calc(var(--vapor-scale-factor, 1) * 24px)',
        );
        expect(byName.get('--vapor-typography-letterSpacing-100')?.light).toBe(
            'calc(var(--vapor-scale-factor, 1) * -0.1px)',
        );
        expect(byName.get('--vapor-typography-fontWeight-700')?.light).toBe('700');
        expect(byName.get('--vapor-typography-fontFamily-sans')?.light).toBe('Pretendard');
        expect(byName.get('--vapor-shadow-lg')?.light).toBe(
            '0px 4px 8px 0px rgba(0, 0, 0, 0.2), 0px 1px 2px 0px rgba(0, 0, 0, 0.2)',
        );
    });

    it('warns, without failing, when codeSyntax.WEB differs from the rule name', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
            const raws = extract(
                (f) => (f['f:backdrop'].codeSyntax = web('--vapor-color-background-canvas-dim')),
            );
            expect(raws['semantic-color.light'].colors).toHaveProperty(
                'background.canvas-backdrop',
            );
            expect(warn).toHaveBeenCalledOnce();
            expect(warn.mock.calls[0][0]).toContain(
                'background/canvas/canvas-backdrop: codeSyntax.WEB var(--vapor-color-background-canvas-dim) differs from rule name --vapor-color-background-canvas-backdrop',
            );
        } finally {
            warn.mockRestore();
        }
    });
});

describe('extractRaws failures', () => {
    it('fails on a duplicate CSS name', () => {
        expect(() =>
            extract((f) => (f['g:primary'].name = 'background/background-danger')),
        ).toThrow('duplicate CSS name --vapor-color-background-danger');
    });

    it('fails when a semantic alias targets another theme', () => {
        expect(() =>
            extract((f) => (f['f:danger'].valuesByMode['color:dark'] = remote('kRedLight'))),
        ).toThrow(
            'background/background-danger (dark): alias target light/red/red-500 is not a dark/ or base/ Primitives color',
        );
    });

    it('fails when canvas drifts from the gray it references', () => {
        expect(() =>
            extract((_, p) => (p['p:canvas-dark'].valuesByMode['prim:value'] = rgb(0.2, 0.2, 0.2))),
        ).toThrow(
            'dark/canvas (dark): rgba(51, 51, 51, 1) differs from --vapor-color-gray-025 rgba(26, 26, 26, 1)',
        );
        expect(() =>
            extract((_, p) => (p['p:gray-000-light'].name = 'light/gray/gray-001')),
        ).toThrow(
            'light/canvas (light): referenced primitive --vapor-color-gray-000 does not exist',
        );
    });

    it('fails on a Primitives name outside light/, dark/ and base/', () => {
        expect(() => extract((_, p) => (p['p:white'].name = 'misc/white'))).toThrow(
            'misc/white: Primitives name must start with light/, dark/ or base/',
        );
    });

    it('fails on a variable name with a character outside [A-Za-z0-9/_-]', () => {
        expect(() => extract((f) => (f['s:space'].name = 'size/size-\bspace-100'))).toThrow(
            '"size/size-\\bspace-100": variable name has a character outside',
        );
    });

    it('fails when an alias resolves to no variable', () => {
        expect(() =>
            extract((f) => (f['f:danger'].valuesByMode['color:dark'] = remote('kGone'))),
        ).toThrow(
            'background/background-danger (dark): alias VariableID:kGone/1:99 resolves to no variable',
        );
    });

    it('fails on a missing collection or mode', () => {
        const empty = { variables: new Map(), collections: [] };
        const primitives = parseVariables(primitivesJson());
        const effectStyles = parseEffectStyles(listEffectStyles(stylesJson()), nodesJson());
        expect(() =>
            extractRaws({ foundation: empty, primitives: empty, effectStyles: [] }),
        ).toThrow('collection "⚙️Primitives" is not in the Primitives file');
        expect(() => extractRaws({ foundation: empty, primitives, effectStyles })).toThrow(
            'collection "● Token/Color" is not in the Foundation file',
        );
        const foundation = parseVariables(foundationJson());
        foundation.collections.find((c) => c.name === '● Token/Radius')!.modes.pop();
        expect(() => extractRaws({ foundation, primitives, effectStyles })).toThrow(
            'mode "md" of ● Token/Radius is not found',
        );
    });

    it('fails on a font weight outside the table or off its token name', () => {
        expect(() => extract((f) => (f['t:700'].valuesByMode['type:value'] = 'black'))).toThrow(
            'typography-fontWeight-700: font weight "black" does not match --vapor-typography-fontWeight-700',
        );
        expect(() => extract((f) => (f['t:700'].valuesByMode['type:value'] = 'medium'))).toThrow(
            'font weight "medium" does not match --vapor-typography-fontWeight-700',
        );
    });

    it('rejects a malformed REST body at the boundary', () => {
        expect(() => parseVariables({ meta: { variables: {} } })).toThrow(
            'Figma response: meta.variableCollections is not an object',
        );
    });
});

describe('rgbToOklch', () => {
    it('matches the OKLCH reference for sRGB red', () => {
        const [L, C, H] = rgbToOklch(rgb(1, 0, 0));
        expect(L).toBeCloseTo(0.62796, 4);
        expect(C).toBeCloseTo(0.25768, 4);
        expect(H).toBeCloseTo(29.2339, 3);
    });
});
