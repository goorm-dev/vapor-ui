import { createVitestProjects } from '@repo/test-utils/vitest';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [],
    resolve: {
        alias: {
            '~': path.resolve(__dirname, 'src'),
        },
    },
    optimizeDeps: {
        include: ['@vapor-ui/core', '@vapor-ui/icons'],
    },
    ssr: {
        noExternal: ['@vapor-ui/icons', '@vapor-ui/core'],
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
