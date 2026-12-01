import { describe, expect, it } from 'vitest';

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
    const vars: Json = {
        'p:red-light': {
            ...variable(P, 'light/red/red-500', { 'prim:value': rgb(1, 0, 0) }),
            key: 'kRedLight',
        },
        'p:red-dark': {
            ...variable(P, 'dark/red/red-500', { 'prim:value': rgb(0.8, 0, 0) }),
            key: 'kRedDark',
        },
        'p:white': { ...variable(P, 'base/white', { 'prim:value': rgb(1, 1, 1) }), key: 'kWhite' },
        'p:blue': {
            ...variable(P, 'light/blue/blue-500', { 'prim:value': rgb(0, 0, 1) }),
            key: 'kBlue',
        },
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
    const goormLightDark = (v: unknown) => ({ 'goorm:light': v, 'goorm:dark': v });
    const color: Json = {
        'f:red': variable(
            'C',
            'primitive/red/red-500',
            lightDark(remote('kRedLight'), remote('kRedDark')),
            web('--vapor-color-red-500'),
        ),
        'f:white': variable(
            'C',
            'primitive/white',
            lightDark(remote('kWhite')),
            web('--vapor-color-white'),
        ),
        'f:danger': variable(
            'C',
            'background/danger',
            lightDark(remote('kRedLight'), remote('kRedDark')),
            web('--vapor-color-background-danger'),
        ),
        'f:backdrop': variable(
            'C',
            'background/canvas-backdrop',
            lightDark({ color: alias('f:white'), opacity: 32 }),
            web('--vapor-color-background-canvas-backdrop'),
        ),
        'f:hover': variable('C', 'interaction/hover', lightDark(remote('kBlue'))),
    };
    const goorm: Json = {
        'g:primary': variable(
            'G',
            'background/primary',
            goormLightDark(alias('f:red')),
            web('--vapor-color-background-primary'),
        ),
    };
    const scaling: Json = {
        's:space': variable(
            'S',
            'size/space/space-100',
            { 'scaling:scaling-090': 7, 'scaling:scaling-100': 8 },
            web('--vapor-size-space-100'),
        ),
        's:font': variable(
            'S',
            'typography/fontSize/fontSize-100',
            { 'scaling:scaling-090': 14, 'scaling:scaling-100': 16 },
            web('--vapor-typography-fontSize-100'),
        ),
        's:other': variable('S', 'other/thing', {
            'scaling:scaling-090': 1,
            'scaling:scaling-100': 1,
        }),
    };
    const radius: Json = {
        'r:100': variable(
            'R',
            'radius/100',
            { 'radius:sm': 2, 'radius:md': 4 },
            web('--vapor-size-borderRadius-100'),
        ),
    };
    const typography: Json = {
        't:sans': variable(
            'T',
            'font-family/sans',
            { 'type:value': 'Pretendard, sans-serif' },
            web('--vapor-typography-fontFamily-sans'),
        ),
        't:700': variable(
            'T',
            'font-weight/700',
            { 'type:value': 700 },
            web('--vapor-typography-fontWeight-700'),
        ),
        't:lh': variable(
            'T',
            'line-height/100',
            { 'type:value': 1.5 },
            web('--vapor-typography-lineHeight-100'),
        ),
    };
    return file(
        {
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
        { ...color, ...goorm, ...scaling, ...radius, ...typography },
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

describe('extractRaws', () => {
    const files = extract();
    const leaf = (file: keyof typeof files, ...path: string[]) =>
        path.reduce<any>((node, key) => node[key], files[file]) as DtcgLeaf;

    it('reads primitive colors per mode through the Primitives library', () => {
        const light = leaf('primitive-color.light', 'colors', 'red', '500').$value as Json;
        const dark = leaf('primitive-color.dark', 'colors', 'red', '500').$value as Json;
        expect(light.colorSpace).toBe('oklch');
        expect(light.components[0]).toBeCloseTo(0.628, 3);
        expect(dark.components[0]).toBeLessThan(light.components[0]);
        expect(leaf('primitive-color.light', 'colors', 'white').$value).toMatchObject({
            colorSpace: 'oklch',
        });
    });

    it('writes semantic colors as aliases to primitive names, local or remote', () => {
        expect(leaf('semantic-color.light', 'colors', 'background', 'danger').$value).toBe(
            '{colors.red.500}',
        );
        expect(leaf('semantic-color.dark', 'colors', 'background', 'primary').$value).toBe(
            '{colors.red.500}',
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

    it('skips groups outside the allowlist', () => {
        expect((files['semantic-color.light'].colors as Json).interaction).toBeUndefined();
    });

    it('reads sizes and typography from the configured modes with their DTCG types', () => {
        expect(files.space.size).toEqual({
            space: { $type: 'dimension', '100': { $value: { value: 8, unit: 'px' } } },
        });
        expect(leaf('border-radius', 'size', 'borderRadius', '100').$value).toEqual({
            value: 4,
            unit: 'px',
        });
        const typography = files.typography.typography as Json;
        expect(typography.fontFamily).toEqual({
            $type: 'fontFamily',
            sans: { $value: ['Pretendard', 'sans-serif'] },
        });
        expect(typography.fontWeight['700'].$value).toBe(700);
        expect(typography.lineHeight).toEqual({ $type: 'number', '100': { $value: 1.5 } });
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
        const model = buildTokenModel(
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
            {},
        );
        const byName = new Map(model.map((t) => [t.name, t]));
        expect(byName.get('--vapor-color-background-danger')).toMatchObject({
            light: 'var(--vapor-color-red-500)',
            dark: 'var(--vapor-color-red-500)',
        });
        expect(byName.get('--vapor-size-space-100')?.light).toBe(
            'calc(var(--vapor-scale-factor, 1) * 8px)',
        );
        expect(byName.get('--vapor-shadow-lg')?.light).toBe(
            '0px 4px 8px 0px rgba(0, 0, 0, 0.2), 0px 1px 2px 0px rgba(0, 0, 0, 0.2)',
        );
    });
});

describe('extractRaws failures', () => {
    it('fails on a missing codeSyntax.WEB inside the allowlist', () => {
        expect(() => extract((f) => delete f['f:danger'].codeSyntax)).toThrow(
            'background/danger: codeSyntax.WEB must be var(--vapor-…), got none',
        );
    });

    it('fails on a duplicate CSS name', () => {
        expect(() =>
            extract((f) => (f['g:primary'].codeSyntax = web('--vapor-color-background-danger'))),
        ).toThrow('duplicate CSS name --vapor-color-background-danger');
    });

    it('fails when a semantic alias target has no primitive/ name', () => {
        expect(() =>
            extract((f) => (f['f:danger'].valuesByMode['color:light'] = remote('kBlue'))),
        ).toThrow(
            'background/danger (light): alias target light/blue/blue-500 is not a primitive/ color',
        );
    });

    it('fails when an alias resolves to no variable', () => {
        expect(() =>
            extract((f) => (f['f:red'].valuesByMode['color:dark'] = remote('kGone'))),
        ).toThrow(
            'primitive/red/red-500 (dark): alias VariableID:kGone/1:99 resolves to no variable',
        );
    });

    it('fails on a missing collection or mode', () => {
        expect(() =>
            extractRaws({
                foundation: { variables: new Map(), collections: [] },
                primitives: { variables: new Map(), collections: [] },
                effectStyles: [],
            }),
        ).toThrow('collection "● Token/Color" is not in the Foundation file');
        const foundation = parseVariables(foundationJson());
        foundation.collections.find((c) => c.name === '● Token/Radius')!.modes.pop();
        expect(() =>
            extractRaws({
                foundation,
                primitives: parseVariables(primitivesJson()),
                effectStyles: parseEffectStyles(listEffectStyles(stylesJson()), nodesJson()),
            }),
        ).toThrow('mode "md" of ● Token/Radius is not found');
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
