import { defineConfig } from 'lint-staged/config';
import { existsSync } from 'node:fs';
import path from 'node:path';

// lint-staged's `string-argv` parser has no escapes: quotes are the only syntax, so a `"` goes in single quotes.
const quote = (file: string) => `"${file.replaceAll('"', `"'"'"`)}"`;

const runPackageEslint = (files: readonly string[]) => {
    const byPackage = new Map<string, string[]>();

    for (const file of files) {
        const rel = path.relative(process.cwd(), file);
        const [group, pkg, ...rest] = rel.split(path.sep);
        if (!group || !pkg || rest.length === 0) continue;

        const pkgDir = path.join(group, pkg);
        if (!existsSync(path.join(pkgDir, 'node_modules/.bin/eslint'))) continue;

        const pkgFiles = byPackage.get(pkgDir) ?? [];
        pkgFiles.push(path.join(...rest));
        byPackage.set(pkgDir, pkgFiles);
    }

    return [...byPackage.entries()].map(
        ([pkgDir, pkgFiles]) =>
            `pnpm --dir ${quote(pkgDir)} exec eslint --fix --no-warn-ignored ${pkgFiles.map(quote).join(' ')}`,
    );
};

export default defineConfig({
    '**/package.json': 'npx sort-package-json',
    '{apps,packages,scripts}/*/src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}': runPackageEslint,
    'apps/website/content/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}': runPackageEslint,
    'apps/storybook/.storybook/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts}': runPackageEslint,
    '*': 'prettier --write --ignore-unknown',
});
