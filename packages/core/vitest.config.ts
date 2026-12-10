import { createVitestProjects } from '@repo/test-utils/vitest';
import { vanillaExtractPlugin } from '@vanilla-extract/vite-plugin';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [vanillaExtractPlugin() as never],
    resolve: {
        alias: {
            '~': path.resolve(__dirname, 'src'),
        },
    },
    optimizeDeps: {
        include: ['@vanilla-extract/recipes/createRuntimeFn', 'rainbow-sprinkles/createRuntimeFn'],
    },
    ssr: {
        noExternal: ['@vapor-ui/icons'],
    },
    test: {
        setupFiles: ['./vitest.setup.ts'],
        globals: true,
        projects: createVitestProjects() as never,
        coverage: {
            provider: 'v8',
            include: ['src/components/**/*.tsx'],
            exclude: ['src/**/*.stories.tsx', 'src/styles/*'],
        },
    },
});
