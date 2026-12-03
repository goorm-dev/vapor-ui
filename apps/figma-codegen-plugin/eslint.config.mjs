// @ts-check
import { configs as basePackage } from '@repo/eslint-config/base';

export default [
    ...basePackage,
    {
        files: ['src/**/*.ts'],
        rules: {
            // Figma plugin specific rules
            'no-console': ['warn', { allow: ['warn', 'error'] }],
            '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
        },
    },
    {
        ignores: ['dist/**/*', 'build.mjs'],
    },
];
