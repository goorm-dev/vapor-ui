import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { emitCss } from '../emitters/emit-css';
import { emitJs } from '../emitters/emit-js';
import { emitTailwind } from '../emitters/emit-tailwind';
import { EXTRA_TOKENS } from '../inputs/raws-meta';
import { loadRaws } from './load-raws';

const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIST = resolve(PACKAGE_ROOT, 'dist');

function write(relPath: string, content: string): void {
    const absPath = resolve(DIST, relPath);
    mkdirSync(dirname(absPath), { recursive: true });
    writeFileSync(absPath, content, 'utf8');
}

function main(): void {
    const raws = loadRaws();

    write('css/tokens.css', emitCss(raws, EXTRA_TOKENS));
    write('preset/tailwind.css', emitTailwind(raws, EXTRA_TOKENS));

    const js = emitJs(raws, EXTRA_TOKENS);
    write('js/index.js', js.code);
    write('js/index.d.ts', js.types);
}

main();
