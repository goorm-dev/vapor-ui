import type { DtcgFile, DtcgLeaf, Raws } from '../types';
import { encodeValue, isDtcgLeaf } from './encode-value';

const INDENT = '    ';

interface EmittedToken {
    name: string;
    value: string;
}

function renameTopKey(topKey: string): string {
    return topKey === 'colors' ? 'color' : topKey;
}

function walk(node: unknown, path: string[], parentType: string | undefined, out: EmittedToken[]): void {
    if (!node || typeof node !== 'object') return;

    if (isDtcgLeaf(node)) {
        const leafType = (node as DtcgLeaf).$type ?? parentType;
        out.push({
            name: `--vapor-${path.join('-')}`,
            value: encodeValue(node.$value, leafType),
        });
        return;
    }

    const groupType = ((node as Record<string, unknown>).$type as string | undefined) ?? parentType;

    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        if (key.startsWith('$')) continue;
        walk(value, [...path, key], groupType, out);
    }
}

function walkFile(file: DtcgFile, out: EmittedToken[]): void {
    for (const [topKey, topVal] of Object.entries(file)) {
        if (topKey.startsWith('$')) continue;
        walk(topVal, [renameTopKey(topKey)], undefined, out);
    }
}

function formatBlock(selector: string, tokens: EmittedToken[]): string {
    const lines = tokens.map((t) => `${INDENT}${t.name}: ${t.value};`).join('\n');
    return `${selector} {\n${lines}\n}`;
}

export function emitCss(raws: Raws): string {
    const light: EmittedToken[] = [];
    walkFile(raws.borderRadius, light);
    walkFile(raws.dimension, light);
    walkFile(raws.space, light);
    walkFile(raws.typography, light);
    walkFile(raws.shadow, light);
    walkFile(raws.primitiveColorLight, light);
    walkFile(raws.semanticColorLight, light);

    const dark: EmittedToken[] = [];
    walkFile(raws.primitiveColorDark, dark);
    walkFile(raws.semanticColorDark, dark);

    return [
        formatBlock(":root,\n[data-vapor-theme='light']", light),
        formatBlock("[data-vapor-theme='dark']", dark),
    ].join('\n\n') + '\n';
}
