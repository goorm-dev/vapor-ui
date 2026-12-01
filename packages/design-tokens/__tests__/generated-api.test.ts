import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { emitTs } from '~/emitters/emit-ts';
import { LEGACY_ALIASES } from '~/inputs/legacy-aliases';
import { buildTokenModel } from '~/model/token-model';
import { loadRaws } from '~/scripts/load-raws';

const GENERATED = fileURLToPath(new URL('../src/generated/tokens.ts', import.meta.url));

describe('src/generated/tokens.ts', () => {
    it('matches a fresh generation from raws (run `pnpm generate:api` when this fails)', async () => {
        const fresh = await emitTs(buildTokenModel(loadRaws(), LEGACY_ALIASES), GENERATED);
        expect(readFileSync(GENERATED, 'utf8')).toBe(fresh);
    });
});
