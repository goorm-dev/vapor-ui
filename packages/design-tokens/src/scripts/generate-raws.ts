import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
    generatePrimitiveColorPalette,
    type PaletteChip,
    type ThemeResult,
} from '@vapor-ui/color-generator';

import { DTCG_SCHEMA, EXTRA_TOKENS, PRIMITIVE_GROUP_DESCRIPTIONS } from '../inputs/raws-meta';
import { THEME_INPUT } from '../inputs/theme-input';
import type { DtcgFile, DtcgGroup, DtcgLeaf } from '../types';

type Mode = 'light' | 'dark';

/**
 * Palettes the generator emits but raws doesn't ship. `cobalt` is in
 * BASE_COLOR_HEX for completeness; Figma's current library excludes it.
 */
const EXCLUDED_PALETTES = new Set(['cobalt']);

/**
 * Scales the generator emits per palette that raws doesn't ship.
 * `gray.000` is reserved for pure BG. `gray.025` is handled explicitly via
 * EXTRA_TOKENS so this scale is excluded from the generator output and the
 * gap-closure commit adds it back through extras.
 */
const EXCLUDED_SCALES_PER_PALETTE: Record<string, Set<string>> = {
    gray: new Set(['000', '025']),
};

const OKLCH_RE = /^oklch\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)$/;

function chipToLeaf(chip: PaletteChip): DtcgLeaf {
    const match = OKLCH_RE.exec(chip.oklch);
    if (!match) throw new Error(`Unexpected oklch literal: ${chip.oklch}`);
    return {
        $value: {
            colorSpace: 'oklch',
            components: [Number(match[1]), Number(match[2]), Number(match[3])],
        },
    };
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
            throw new Error(`Extra token collides with non-group at ${segments.slice(0, i + 1).join('.')}`);
        }
    }
    cursor[segments[segments.length - 1]] = { ...leaf };
}

function buildColors(mode: Mode, result: ThemeResult): Record<string, unknown> {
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
        // Walking segments after 'colors' keeps the DTCG tree rooted at that top key.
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

export interface GeneratedPrimitiveRaws {
    primitiveColorLight: DtcgFile;
    primitiveColorDark: DtcgFile;
}

/** Produces primitive-color raws from THEME_INPUT + EXTRA_TOKENS. */
export function generatePrimitiveRaws(): GeneratedPrimitiveRaws {
    const result = generatePrimitiveColorPalette(THEME_INPUT);
    return {
        primitiveColorLight: {
            $schema: DTCG_SCHEMA,
            colors: buildColors('light', result) as unknown as DtcgGroup,
        },
        primitiveColorDark: {
            $schema: DTCG_SCHEMA,
            colors: buildColors('dark', result) as unknown as DtcgGroup,
        },
    };
}

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const RAWS_DIR = resolve(PACKAGE_ROOT, 'raws');

function writeRaws(): void {
    const { primitiveColorLight, primitiveColorDark } = generatePrimitiveRaws();
    for (const [file, content] of [
        ['primitive-color.light.json', primitiveColorLight],
        ['primitive-color.dark.json', primitiveColorDark],
    ] as const) {
        const path = resolve(RAWS_DIR, file);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, `${JSON.stringify(content, null, 4)}\n`, 'utf8');
    }
}

if (import.meta.url === `file://${process.argv[1]}`) {
    writeRaws();
}
