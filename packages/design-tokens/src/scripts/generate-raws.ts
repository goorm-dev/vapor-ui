/**
 * Builds the primitive-color raws JSON files.
 *
 * Two modes:
 *
 *  - `generator` (default): calls `generatePrimitiveColorPalette(THEME_INPUT)`
 *    from `@vapor-ui/color-generator`. With `THEME_INPUT = {}` the engine
 *    uses its built-in defaults (`BASE_COLOR_HEX` for the 500 anchor of
 *    every palette plus the three-hue curve from `HUE_ANCHORS`), which is
 *    the Enhance-Color-Generator rework's target palette.
 *
 *  - `seed-from-core`: reads the frozen HEX palette captured from the old
 *    `@vapor-ui/core` tokens (`core-palette-snapshot.ts`) and derives OKLCH
 *    via `hexToOklch` at engine precision. Round-trips back to the same
 *    HEX by construction. Kept as an emergency rollback path for bisecting
 *    visual regressions against the pre-rework palette; not the active
 *    SSOT.
 *
 * CLI: `tsx src/scripts/generate-raws.ts [--mode=generator|seed-from-core]`.
 */
import {
    type PaletteChip,
    type ThemeResult,
    generatePrimitiveColorPalette,
    hexToOklch,
} from '@vapor-ui/color-generator';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DARK_BASIC_COLORS, LIGHT_BASIC_COLORS } from '../inputs/core-palette-snapshot';
import { DTCG_SCHEMA, EXTRA_TOKENS, PRIMITIVE_GROUP_DESCRIPTIONS } from '../inputs/raws-meta';
import { THEME_INPUT } from '../inputs/theme-input';
import type { DtcgFile, DtcgGroup, DtcgLeaf } from '../types';

type Mode = 'light' | 'dark';
export type SeedMode = 'seed-from-core' | 'generator';

const DEFAULT_SEED_MODE: SeedMode = 'generator';

/**
 * Palettes the generator emits but raws doesn't ship. `cobalt` is in
 * BASE_COLOR_HEX for completeness; Figma's current library excludes it.
 */
const EXCLUDED_PALETTES = new Set(['cobalt']);

/**
 * Scales the generator emits per palette that raws doesn't ship.
 * `gray.000` is reserved for the pure BG and never shipped as a token.
 */
const EXCLUDED_SCALES_PER_PALETTE: Record<string, Set<string>> = {
    gray: new Set(['000']),
};

const PALETTE_NAMES = [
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

// --- shared leaf builders ------------------------------------------------

function hexToLeaf(hex: string): DtcgLeaf {
    const normalized = hex.startsWith('#') ? hex.slice(1) : hex;
    const [L, C, H] = hexToOklch(normalized);
    return {
        $value: { colorSpace: 'oklch', components: [L, C, H] },
    };
}

function chipToLeaf(chip: PaletteChip): DtcgLeaf {
    // generator mode goes through the chip's `hex` so the stored OKLCH keeps
    // engine precision; chip.oklch is pre-rounded to 2 decimals.
    return hexToLeaf(chip.hex);
}

function baseLeaf(result: ThemeResult, key: 'color-white' | 'color-black'): DtcgLeaf {
    const chip = result.baseTokens[key];
    if (!chip) throw new Error(`Missing base token: ${key}`);
    return {
        $type: 'color',
        $description: PRIMITIVE_GROUP_DESCRIPTIONS[`colors.${key.slice('color-'.length)}`],
        ...chipToLeaf(chip),
    };
}

function baseLeafFromHex(hex: string, descriptionKey: string): DtcgLeaf {
    return {
        $type: 'color',
        $description: PRIMITIVE_GROUP_DESCRIPTIONS[descriptionKey],
        ...hexToLeaf(hex),
    };
}

function mergeExtra(colors: Record<string, unknown>, segments: string[], leaf: DtcgLeaf): void {
    let cursor = colors;
    for (let i = 0; i < segments.length - 1; i += 1) {
        const key = segments[i];
        const next = cursor[key];
        if (next === undefined) {
            const created: Record<string, unknown> = {};
            cursor[key] = created;
            cursor = created;
        } else if (typeof next === 'object' && next !== null) {
            cursor = next as Record<string, unknown>;
        } else {
            throw new Error(
                `Extra token collides with non-group at ${segments.slice(0, i + 1).join('.')}`,
            );
        }
    }
    cursor[segments[segments.length - 1]] = { ...leaf };
}

// --- generator mode (Phase B path, preserved) ----------------------------

function buildColorsGenerator(mode: Mode, result: ThemeResult): Record<string, unknown> {
    const colors: Record<string, unknown> = {
        white: baseLeaf(result, 'color-white'),
        black: baseLeaf(result, 'color-black'),
    };

    const tokens = mode === 'light' ? result.lightModeTokens : result.darkModeTokens;
    for (const palette of tokens.palettes) {
        if (EXCLUDED_PALETTES.has(palette.name)) continue;
        const excludedScales = EXCLUDED_SCALES_PER_PALETTE[palette.name];
        const description = PRIMITIVE_GROUP_DESCRIPTIONS[`colors.${palette.name}`];
        const group: Record<string, unknown> = { $type: 'color' };
        if (description) group.$description = description;
        for (const [scale, chip] of Object.entries(palette.chips)) {
            if (excludedScales?.has(scale)) continue;
            group[scale] = chipToLeaf(chip);
        }
        colors[palette.name] = group;
    }

    const extras = EXTRA_TOKENS.primitive[mode];
    for (const [path, leaf] of Object.entries(extras)) {
        const segments = path.split('.');
        if (segments[0] !== 'colors')
            throw new Error(`Primitive extra must start at 'colors.': ${path}`);
        mergeExtra(colors, segments.slice(1), leaf);
    }

    const canvas = colors.canvas as Record<string, unknown> | undefined;
    if (canvas && typeof canvas === 'object') {
        canvas.$type = 'color';
        if (PRIMITIVE_GROUP_DESCRIPTIONS['colors.canvas']) {
            canvas.$description = PRIMITIVE_GROUP_DESCRIPTIONS['colors.canvas'];
        }
    }

    return colors;
}

// --- seed-from-core mode (default) ---------------------------------------

type CorePalette = typeof LIGHT_BASIC_COLORS;

function buildColorsFromCore(mode: Mode): Record<string, unknown> {
    const source: CorePalette = mode === 'light' ? LIGHT_BASIC_COLORS : DARK_BASIC_COLORS;

    const colors: Record<string, unknown> = {
        white: baseLeafFromHex(source.white, 'colors.white'),
        black: baseLeafFromHex(source.black, 'colors.black'),
        canvas: baseLeafFromHex(source.canvas, 'colors.canvas'),
    };

    for (const paletteName of PALETTE_NAMES) {
        const group = source[paletteName] as Record<string, string> | undefined;
        if (!group) continue;
        const description = PRIMITIVE_GROUP_DESCRIPTIONS[`colors.${paletteName}`];
        const built: Record<string, unknown> = { $type: 'color' };
        if (description) built.$description = description;
        for (const [scale, hex] of Object.entries(group)) {
            built[scale] = hexToLeaf(hex);
        }
        colors[paletteName] = built;
    }

    return colors;
}

// --- public entrypoint ---------------------------------------------------

export interface GeneratedPrimitiveRaws {
    primitiveColorLight: DtcgFile;
    primitiveColorDark: DtcgFile;
}

/** Produces primitive-color raws from the selected seed source. */
export function generatePrimitiveRaws(mode: SeedMode = DEFAULT_SEED_MODE): GeneratedPrimitiveRaws {
    if (mode === 'seed-from-core') {
        return {
            primitiveColorLight: {
                $schema: DTCG_SCHEMA,
                colors: buildColorsFromCore('light') as unknown as DtcgGroup,
            },
            primitiveColorDark: {
                $schema: DTCG_SCHEMA,
                colors: buildColorsFromCore('dark') as unknown as DtcgGroup,
            },
        };
    }
    const result = generatePrimitiveColorPalette(THEME_INPUT);
    return {
        primitiveColorLight: {
            $schema: DTCG_SCHEMA,
            colors: buildColorsGenerator('light', result) as unknown as DtcgGroup,
        },
        primitiveColorDark: {
            $schema: DTCG_SCHEMA,
            colors: buildColorsGenerator('dark', result) as unknown as DtcgGroup,
        },
    };
}

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const RAWS_DIR = resolve(PACKAGE_ROOT, 'raws');

function writeRaws(mode: SeedMode): void {
    const { primitiveColorLight, primitiveColorDark } = generatePrimitiveRaws(mode);
    for (const [file, content] of [
        ['primitive-color.light.json', primitiveColorLight],
        ['primitive-color.dark.json', primitiveColorDark],
    ] as const) {
        const path = resolve(RAWS_DIR, file);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, `${JSON.stringify(content, null, 4)}\n`, 'utf8');
    }
}

function parseModeFlag(argv: string[]): SeedMode {
    const arg = argv.find((a) => a.startsWith('--mode='));
    if (!arg) return DEFAULT_SEED_MODE;
    const value = arg.slice('--mode='.length);
    if (value !== 'seed-from-core' && value !== 'generator') {
        throw new Error(`Unknown --mode: ${value}. Use seed-from-core or generator.`);
    }
    return value;
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const mode = parseModeFlag(process.argv.slice(2));
    writeRaws(mode);
    console.log(`Wrote primitive-color.{light,dark}.json using mode=${mode}.`);
}
