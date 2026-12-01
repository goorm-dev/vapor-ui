import { type Options, defineConfig } from 'tsup';

const commonConfig: Options = {
    target: 'es6',
    sourcemap: true,
    minify: false,
    dts: true,
    outDir: 'dist',
};

export default defineConfig([
    {
        ...commonConfig,
        entry: { index: 'src/index.ts' },
        format: ['esm', 'cjs'],
        outExtension({ format }) {
            return { js: format === 'cjs' ? '.cjs' : '.js' };
        },
    },
    {
        // ESM only: loadRaws finds raws/ two levels above this file via import.meta.url.
        ...commonConfig,
        entry: { 'internal/index': 'src/internal.ts' },
        format: ['esm'],
        target: 'node22',
    },
]);
