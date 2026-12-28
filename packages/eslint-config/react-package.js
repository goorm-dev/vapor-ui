// @ts-check
import storybook from 'eslint-plugin-storybook';

import * as imports from './import.js';
import * as base from './index.js';
import { restrictedSyntax } from './libs/core-rule.js';
import { vaporLocal } from './libs/vapor-local-plugin.js';
import * as react from './react.js';

/** @type {import("eslint").Linter.Config[]} */
export const configs = [
    base.js,
    base.ts,
    react.config,
    imports.config,
    base.overrides,
    {
        rules: {
            'react/jsx-pascal-case': ['warn', { allowNamespace: true }],
            // TODO: enable this and fix all the errors
            'react/display-name': 'off',
            'jsx-a11y/label-has-associated-control': [
                'warn',
                {
                    controlComponents: ['Checkbox'],
                    depth: 3,
                },
            ],
        },
    },
    {
        files: ['src/components/*/index.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                {
                    selector: 'ExportAllDeclaration[exported=null]',
                    message: 'Re-export the public API by name.',
                },
            ],
        },
    },
    {
        files: ['**/*.{test,spec}.{ts,tsx}'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...restrictedSyntax,
                {
                    selector:
                        "CallExpression:matches([callee.name='spyOn'], [callee.property.name='spyOn'], [callee.property.value='spyOn']):matches([arguments.0.name='console'], [arguments.0.property.name='console'])",
                    message:
                        "Use expectConsoleError / expectConsoleWarn from '@repo/test-utils/console' instead of spying on console.",
                },
                {
                    selector:
                        "CallExpression[callee.property.name='stubGlobal'][arguments.0.value='console']",
                    message:
                        "Use expectConsoleError / expectConsoleWarn from '@repo/test-utils/console' instead of stubbing console.",
                },
            ],
        },
    },
    {
        files: ['src/components/**/*.tsx'],
        plugins: { 'vapor-local': vaporLocal },
        rules: { 'vapor-local/split-variant-props': 'error' },
    },
    ...storybook.configs['flat/recommended'],
];
