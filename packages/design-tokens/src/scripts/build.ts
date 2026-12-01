import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { emitCss } from '../emitters/emit-css';
import { emitJs } from '../emitters/emit-js';
import { emitTailwind } from '../emitters/emit-tailwind';
import { LEGACY_ALIASES } from '../inputs/legacy-aliases';
import { buildTokenModel } from '../model/token-model';
import { loadRaws } from './load-raws';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIST = resolve(PACKAGE_ROOT, 'dist');

function write(relPath: string, content: string): void {
    const absPath = resolve(DIST, relPath);
    mkdirSync(dirname(absPath), { recursive: true });
    writeFileSync(absPath, content, 'utf8');
}

function main(): void {
    const model = buildTokenModel(loadRaws(), LEGACY_ALIASES);

    write('css/tokens.css', emitCss(model));
    write('preset/tailwind.css', emitTailwind(model));

    const js = emitJs(model);
    write('js/index.js', js.code);
    write('js/index.d.ts', js.types);
}

main();
