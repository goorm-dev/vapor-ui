import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { emitTs } from '../emitters/emit-ts';
import { LEGACY_ALIASES } from '../inputs/legacy-aliases';
import { buildTokenModel } from '../model/token-model';
import { loadRaws } from './load-raws';

const OUT = fileURLToPath(new URL('../generated/tokens.ts', import.meta.url));

const model = buildTokenModel(loadRaws(), LEGACY_ALIASES);
writeFileSync(OUT, await emitTs(model, OUT), 'utf8');
