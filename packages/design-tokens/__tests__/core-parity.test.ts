import { generatePrimitiveColorPalette } from '@vapor-ui/color-generator';
import { describe, expect, it } from 'vitest';

import { emitCss } from '~/emitters/emit-css';
import { DARK_SEMANTIC_COLORS, LIGHT_SEMANTIC_COLORS } from '~/inputs/core-semantic-snapshot';
import { LEGACY_ALIASES } from '~/inputs/legacy-aliases';
import { buildTokenModel } from '~/model/token-model';
import { loadRaws } from '~/scripts/load-raws';

/**
 * Three-part gate for the SSOT: design-tokens emits what @vapor-ui/core
 * consumes today, driven by the color-generator rework on
 * Enhance-Color-Generator.
 *
 *     (a) name set — covered in css-parity.test.ts.
 *     (b) semantic alias target identity — asserted here against the
 *         snapshot of @vapor-ui/core's semantic-color.ts: every emitted
 *         `var(--vapor-color-X)` resolves to the same X that core used
 *         to resolve to.
 *     (c) primitive value equivalence to the generator — asserted here
 *         against `generatePrimitiveColorPalette({})`: every emitted
 *         primitive OKLCH, round-tripped to sRGB, lands within
 *         PER_CHANNEL_TOLERANCE of the chip HEX the engine produces.
 *
 * The old (c) compared emit to @vapor-ui/core's hand-tuned HEX. That
 * invariant lived only during the Phase C seed-from-core bridge; the
 * Enhance-Color-Generator rework intentionally shifts those values, so
 * the generator chip is now the reference.
 */

const PER_CHANNEL_TOLERANCE = 0.5; // on the 0-255 scale, before rounding to HEX

const generatorTheme = generatePrimitiveColorPalette({});

function paletteToFlatHex(
    tokens: typeof generatorTheme.lightModeTokens | typeof generatorTheme.darkModeTokens,
): Flat {
    const out: Flat = {};
    for (const palette of tokens.palettes) {
        for (const [scale, chip] of Object.entries(palette.chips)) {
            out[`--vapor-color-${palette.name}-${scale}`] = chip.hex;
        }
    }
    return out;
}

// --- CSS parsing ---------------------------------------------------------

const DECL_RE = /\s*(--vapor-color-[A-Za-z0-9-]+)\s*:\s*([^;]+);/g;

function parseBlock(css: string, selector: RegExp): Map<string, string> {
    const match = css.match(selector);
    if (!match) throw new Error(`block not found for ${selector}`);
    const out = new Map<string, string>();
    for (const decl of match[1].matchAll(DECL_RE)) {
        out.set(decl[1], decl[2].trim());
    }
    return out;
}

const LIGHT_BLOCK_RE = /:root,\s*\[data-vapor-theme='light'\]\s*\{([\s\S]*?)\n\s*\}/;
const DARK_BLOCK_RE = /\[data-vapor-theme='dark'\]\s*\{([\s\S]*?)\n\s*\}/;

// --- core flat expectation ----------------------------------------------

type Flat = Record<string, string>;

function flattenColors(obj: Record<string, unknown>, basePath: string[]): Flat {
    const out: Flat = {};
    for (const [key, value] of Object.entries(obj)) {
        const path = [...basePath, key];
        if (typeof value === 'string') {
            out[`--vapor-${path.join('-')}`] = value;
        } else if (value && typeof value === 'object') {
            Object.assign(out, flattenColors(value as Record<string, unknown>, path));
        }
    }
    return out;
}

const coreLight: Flat = {
    ...paletteToFlatHex(generatorTheme.lightModeTokens),
    ...flattenColors(LIGHT_SEMANTIC_COLORS as Record<string, unknown>, ['color']),
};
const coreDark: Flat = {
    ...paletteToFlatHex(generatorTheme.darkModeTokens),
    ...flattenColors(DARK_SEMANTIC_COLORS as Record<string, unknown>, ['color']),
};

// --- OKLCH → sRGB (0..1) -----------------------------------------------

// Allows scientific notation ("3.7e-8") in addition to plain decimals.
const NUM = String.raw`-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?`;
const OKLCH_RE = new RegExp(`^oklch\\((${NUM})\\s+(${NUM})\\s+(${NUM})\\)$`);

function oklchStringToSrgb01(s: string): [number, number, number] {
    const m = OKLCH_RE.exec(s);
    if (!m) throw new Error(`not an oklch literal: ${s}`);
    const L = Number(m[1]);
    const C = Number(m[2]);
    const H = Number(m[3]);
    const a = C * Math.cos((H * Math.PI) / 180);
    const b = C * Math.sin((H * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m2 = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s2 = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const lin = [
        4.0767416621 * l - 3.3077115913 * m2 + 0.2309699292 * s2,
        -1.2684380046 * l + 2.6097574011 * m2 - 0.3413193965 * s2,
        -0.0041960863 * l - 0.7034186147 * m2 + 1.707614701 * s2,
    ];
    return lin.map((x) => {
        const c = Math.max(0, Math.min(1, x));
        return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
    }) as [number, number, number];
}

const HEX_RE = /^#([0-9A-Fa-f]{6})$/;
function hexToSrgb01(hex: string): [number, number, number] {
    const m = HEX_RE.exec(hex);
    if (!m) throw new Error(`not a 6-digit HEX: ${hex}`);
    const n = Number.parseInt(m[1], 16);
    return [((n >> 16) & 0xff) / 255, ((n >> 8) & 0xff) / 255, (n & 0xff) / 255];
}

function channelDelta(a: [number, number, number], b: [number, number, number]): number {
    let max = 0;
    for (let i = 0; i < 3; i += 1) {
        const d = Math.abs(a[i] * 255 - b[i] * 255);
        if (d > max) max = d;
    }
    return max;
}

// --- build emitted CSS once ---------------------------------------------

const css = emitCss(buildTokenModel(loadRaws(), LEGACY_ALIASES));
const emittedLight = parseBlock(css, LIGHT_BLOCK_RE);
const emittedDark = parseBlock(css, DARK_BLOCK_RE);

interface Classified {
    aliasMismatches: string[];
    primitiveMismatches: string[];
    maxDelta: number;
    primitiveCount: number;
    aliasCount: number;
}

function classify(emitted: Map<string, string>, expected: Flat): Classified {
    const aliasMismatches: string[] = [];
    const primitiveMismatches: string[] = [];
    let maxDelta = 0;
    let primitiveCount = 0;
    let aliasCount = 0;

    for (const [name, coreVal] of Object.entries(expected)) {
        const emitVal = emitted.get(name);
        if (emitVal === undefined) {
            // name-set parity is css-parity.test.ts's concern — skip here
            continue;
        }
        if (coreVal.startsWith('var(--vapor-color-')) {
            aliasCount += 1;
            if (coreVal !== emitVal) {
                aliasMismatches.push(`${name}: emit=${emitVal} core=${coreVal}`);
            }
        } else if (HEX_RE.test(coreVal)) {
            primitiveCount += 1;
            const coreRgb = hexToSrgb01(coreVal);
            const emitRgb = oklchStringToSrgb01(emitVal);
            const d = channelDelta(coreRgb, emitRgb);
            if (d > maxDelta) maxDelta = d;
            if (d > PER_CHANNEL_TOLERANCE) {
                primitiveMismatches.push(
                    `${name}: emit=${emitVal} → rgb ${emitRgb.map((x) => (x * 255).toFixed(2)).join(',')}; core=${coreVal} → rgb ${coreRgb.map((x) => (x * 255).toFixed(0)).join(',')}; Δ=${d.toFixed(3)}`,
                );
            }
        }
    }
    return { aliasMismatches, primitiveMismatches, maxDelta, primitiveCount, aliasCount };
}

describe('core-parity: three-part gate (name / alias / value)', () => {
    const light = classify(emittedLight, coreLight);
    const dark = classify(emittedDark, coreDark);

    it('(light) every semantic var alias target matches core', () => {
        expect(light.aliasMismatches).toEqual([]);
    });
    it('(dark) every semantic var alias target matches core', () => {
        expect(dark.aliasMismatches).toEqual([]);
    });
    it('(light) every primitive OKLCH round-trips to core HEX within tolerance', () => {
        expect(light.primitiveMismatches).toEqual([]);
    });
    it('(dark) every primitive OKLCH round-trips to core HEX within tolerance', () => {
        expect(dark.primitiveMismatches).toEqual([]);
    });
    it('reports non-trivial coverage', () => {
        expect(light.primitiveCount).toBeGreaterThan(100);
        expect(light.aliasCount).toBeGreaterThan(50);
    });
});
