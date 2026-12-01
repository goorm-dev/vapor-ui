import { describe, expect, it } from 'vitest';

import { emitCss } from '~/emitters/emit-css';
import { emitTailwind } from '~/emitters/emit-tailwind';
import { LEGACY_ALIASES } from '~/inputs/legacy-aliases';
import type { LegacyAlias } from '~/inputs/legacy-aliases';
import { buildTokenModel } from '~/model/token-model';
import { loadRaws } from '~/scripts/load-raws';
import type { DtcgFile, Raws } from '~/types';

const color = (l: number) => ({ colorSpace: 'oklch', components: [l, 0, 0] });

function primitive(gray900: number): DtcgFile {
    return {
        colors: {
            $type: 'color',
            white: { $value: color(1) },
            gray: { '100': { $value: color(0.9) }, '900': { $value: color(gray900) } },
        },
    };
}

function semantic(extra: Record<string, unknown> = {}): DtcgFile {
    return {
        colors: {
            background: {
                $type: 'color',
                'canvas-dim': {
                    $value: '{colors.gray.900}',
                    $extensions: { 'io.goorm.vapor': { opacity: 0.32 } },
                },
                secondary: { $value: '{colors.gray.100}' },
                ...extra,
            },
        },
    };
}

const empty: DtcgFile = {};

function fixture(overrides: Partial<Raws> = {}): Raws {
    return {
        primitiveColorLight: primitive(0.2),
        primitiveColorDark: primitive(0.95),
        semanticColorLight: semantic(),
        semanticColorDark: semantic(),
        borderRadius: empty,
        dimension: empty,
        space: empty,
        typography: empty,
        textStyle: empty,
        shadow: empty,
        ...overrides,
    };
}

const byName = (aliases: Record<string, LegacyAlias> = {}, raws = fixture()) =>
    new Map(buildTokenModel(raws, aliases).map((t) => [t.name, t]));

describe('buildTokenModel', () => {
    it('emits an alias with the vendor opacity extension as color-mix', () => {
        const token = byName().get('--vapor-color-background-canvas-dim');
        const mixed = 'color-mix(in oklch, var(--vapor-color-gray-900) 32%, transparent)';
        expect(token?.light).toBe(mixed);
        expect(token?.dark).toBe(mixed);
    });

    it('rejects an opacity outside 0..1', () => {
        const bad = semantic({
            hint: {
                $value: '{colors.gray.900}',
                $extensions: { 'io.goorm.vapor': { opacity: 32 } },
            },
        });
        expect(() =>
            byName({}, fixture({ semanticColorLight: bad, semanticColorDark: bad })),
        ).toThrow(/opacity must be a number from 0 to 1/);
    });

    it('copies a renamed legacy alias from its target in each theme', () => {
        const token = byName({ 'background-secondary-200': 'background-secondary' }).get(
            '--vapor-color-background-secondary-200',
        );
        expect(token).toMatchObject({
            category: 'legacy-color',
            light: 'var(--vapor-color-gray-100)',
            dark: 'var(--vapor-color-gray-100)',
        });
    });

    it('points a primitive-pair legacy alias at a primitive per theme', () => {
        const token = byName({
            'background-secondary-100': { light: 'white', dark: 'gray.900' },
        }).get('--vapor-color-background-secondary-100');
        expect(token?.light).toBe('var(--vapor-color-white)');
        expect(token?.dark).toBe('var(--vapor-color-gray-900)');
    });

    it('throws when a legacy alias target is missing', () => {
        expect(() => byName({ 'background-x-100': 'background-missing' })).toThrow(/no semantic/);
        expect(() => byName({ 'background-x-100': { light: 'white', dark: 'gray.050' } })).toThrow(
            /no dark primitive gray.050/,
        );
    });

    it('throws when light and dark raws declare different tokens', () => {
        expect(() =>
            byName(
                {},
                fixture({ semanticColorDark: semantic({ only: { $value: '{colors.white}' } }) }),
            ),
        ).toThrow(/different tokens/);
    });
});

describe('emitters on the shipped raws', () => {
    const model = buildTokenModel(loadRaws(), LEGACY_ALIASES);

    it('declares each tokens.css variable once per theme block', () => {
        const blocks = [...emitCss(model).matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
        expect(blocks).toHaveLength(2);
        for (const block of blocks) {
            const names = [...block.matchAll(/^\s*(--vapor-[\w-]+):/gm)].map((m) => m[1]);
            expect(names.length).toBeGreaterThan(0);
            expect(names.length).toBe(new Set(names).size);
        }
    });

    it('keeps legacy aliases out of the Tailwind preset', () => {
        const tailwind = emitTailwind(model);
        for (const name of Object.keys(LEGACY_ALIASES)) {
            expect(tailwind).not.toContain(`--color-${name}:`);
        }
    });
});
