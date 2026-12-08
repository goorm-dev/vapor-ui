// @ts-check
import { configs as reactPackage } from '@repo/eslint-config/react-package';
import { configs as storybook } from '@repo/eslint-config/storybook';
import { configs as vanillaExtract } from '@repo/eslint-config/vanilla-extract';

/** @type {import('eslint').Linter.Config[]} */
export default [
    ...reactPackage,
    ...storybook,
    ...vanillaExtract,
    {
        settings: {
            'vanilla-extract': {
                style: ['componentStyle'],
                recipe: ['componentRecipe'],
            },
        },
    },
    {
        files: ['**/*.{test,spec}.{ts,tsx}'],
        ignores: ['src/test-utils/console*.ts'],
        rules: {
            // Replaces the base config's entry, so `WithStatement` is repeated.
            'no-restricted-syntax': [
                'error',
                'WithStatement',
                {
                    selector:
                        "CallExpression:matches([callee.name='spyOn'], [callee.property.name='spyOn'], [callee.property.value='spyOn']):matches([arguments.0.name='console'], [arguments.0.property.name='console'])",
                    message:
                        "Use expectConsoleError / expectConsoleWarn from '~/test-utils/console' instead of spying on console.",
                },
                {
                    selector:
                        "CallExpression[callee.property.name='stubGlobal'][arguments.0.value='console']",
                    message:
                        "Use expectConsoleError / expectConsoleWarn from '~/test-utils/console' instead of stubbing console.",
                },
            ],
        },
    },
    {
        files: ['**/*.tsx'],
        ignores: ['**/*.*.tsx'],
        rules: {
            'jsx-a11y/anchor-has-content': 'off',
        },
    },
];
