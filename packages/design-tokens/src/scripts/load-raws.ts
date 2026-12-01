import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { DtcgFile, Raws } from '../types';

// Two levels up from src/scripts/ and from the bundled dist/internal/index.js alike.
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const RAWS_DIR = resolve(PACKAGE_ROOT, 'raws');

function readRaw(name: string): DtcgFile {
    const path = resolve(RAWS_DIR, name);
    return JSON.parse(readFileSync(path, 'utf8')) as DtcgFile;
}

export function loadRaws(): Raws {
    return {
        primitiveColorLight: readRaw('primitive-color.light.json'),
        primitiveColorDark: readRaw('primitive-color.dark.json'),
        semanticColorLight: readRaw('semantic-color.light.json'),
        semanticColorDark: readRaw('semantic-color.dark.json'),
        borderRadius: readRaw('border-radius.json'),
        dimension: readRaw('dimension.json'),
        space: readRaw('space.json'),
        typography: readRaw('typography.json'),
        textStyle: readRaw('text-style.json'),
        shadow: readRaw('shadow.json'),
    };
}
