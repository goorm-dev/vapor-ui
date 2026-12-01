import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const { exports } = JSON.parse(readFileSync(`${ROOT}package.json`, 'utf8')) as {
    exports: Record<string, unknown>;
};

/** Resolves a subpath against the single-`*` patterns in `exports`, as Node does. */
function resolveSubpath(subpath: string): string | undefined {
    for (const [key, target] of Object.entries(exports)) {
        const [prefix, suffix] = key.split('*');
        if (suffix === undefined || typeof target !== 'string') continue;
        if (!subpath.startsWith(prefix) || !subpath.endsWith(suffix)) continue;
        const match = subpath.slice(prefix.length, subpath.length - suffix.length);
        return target.replace('*', match);
    }
    return undefined;
}

describe('package exports', () => {
    it.each(readdirSync(`${ROOT}raws`))(
        '@vapor-ui/design-tokens/raws/%s resolves to the file',
        (file) => {
            const target = resolveSubpath(`./raws/${file}`);
            expect(target).toBe(`./raws/${file}`);
            expect(existsSync(`${ROOT}${target}`)).toBe(true);
        },
    );
});
