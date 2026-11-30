import { describe, expect, it } from 'vitest';

import { generatePrimitiveRaws } from '~/scripts/generate-raws';
import { loadRaws } from '~/scripts/load-raws';
import type { DtcgFile } from '~/types';

/**
 * Scope: primitive-color.{light,dark}.json only.
 *
 * generate-raws builds those two files from `@vapor-ui/color-generator` plus
 * the `EXTRA_TOKENS.primitive` entries in raws-meta. The dry-run compares the
 * resulting leaf paths against the on-disk raws. Values may diverge (gray from
 * the generator vs Figma); that's deferred to Phase B2. Key set must match.
 *
 * Semantic, dimension, space, typography, shadow, border-radius, and text-style
 * raws are not regenerated in Phase B and are not compared here.
 */

type LeafPaths = Set<string>;

function collectLeaves(node: unknown, path: string[], out: LeafPaths): void {
    if (!node || typeof node !== 'object') return;
    const obj = node as Record<string, unknown>;
    if ('$value' in obj) {
        out.add(path.join('.'));
        return;
    }
    for (const [key, value] of Object.entries(obj)) {
        if (key.startsWith('$')) continue;
        collectLeaves(value, [...path, key], out);
    }
}

function leafPaths(file: DtcgFile): LeafPaths {
    const out: LeafPaths = new Set();
    collectLeaves(file, [], out);
    return out;
}

function diff(a: LeafPaths, b: LeafPaths): string[] {
    return [...a].filter((x) => !b.has(x)).sort();
}

describe('generate-raws dry-run parity', () => {
    const raws = loadRaws();
    const generated = generatePrimitiveRaws();

    it('primitive-color.light has same leaf paths as on-disk raws', () => {
        const got = leafPaths(generated.primitiveColorLight);
        const want = leafPaths(raws.primitiveColorLight);
        expect({
            onlyInGenerated: diff(got, want),
            onlyInOnDisk: diff(want, got),
        }).toEqual({ onlyInGenerated: [], onlyInOnDisk: [] });
    });

    it('primitive-color.dark has same leaf paths as on-disk raws', () => {
        const got = leafPaths(generated.primitiveColorDark);
        const want = leafPaths(raws.primitiveColorDark);
        expect({
            onlyInGenerated: diff(got, want),
            onlyInOnDisk: diff(want, got),
        }).toEqual({ onlyInGenerated: [], onlyInOnDisk: [] });
    });
});
