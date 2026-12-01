import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { emitTs } from '~/emitters/emit-ts';
import { vars } from '~/index';
import { LEGACY_ALIASES } from '~/inputs/legacy-aliases';
import { buildTokenModel } from '~/model/token-model';
import { loadRaws } from '~/scripts/load-raws';

const GENERATED = fileURLToPath(new URL('../src/generated/tokens.ts', import.meta.url));

describe('src/generated/tokens.ts', () => {
    const model = buildTokenModel(loadRaws(), LEGACY_ALIASES);

    it('matches a fresh generation from raws (run `pnpm generate:api` when this fails)', async () => {
        const fresh = await emitTs(model, GENERATED);
        expect(readFileSync(GENERATED, 'utf8')).toBe(fresh);
    });

    it('public vars name every emitted CSS variable once', () => {
        const leaves = (node: unknown): string[] =>
            typeof node === 'string' ? [node] : Object.values(node as object).flatMap(leaves);
        const jsNames = leaves(vars).map((v) => v.replace(/^var\((.+)\)$/, '$1'));
        expect(jsNames.sort()).toEqual(model.map((t) => t.name).sort());
    });
});
