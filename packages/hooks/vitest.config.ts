import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        setupFiles: ['./vitest.setup.ts'],
        environment: 'happy-dom',
        exclude: ['node_modules', 'dist'],
        include: ['src/**/*.{test,spec}.{js,jsx,ts,tsx}'],
        globals: true,
    },
});
