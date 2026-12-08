// @ts-check
import { RuleTester } from 'eslint';

import { vaporLocal } from './vapor-local-plugin.js';

const rule = /** @type {import('eslint').Rule.RuleModule} */ (
    vaporLocal.rules?.['split-variant-props']
);

new RuleTester().run('split-variant-props', rule, {
    valid: [
        `const { className, ...componentProps } = resolveStyles(props);
         const [variantsProps, otherProps] = createSplitProps()(componentProps, ['size']);
         cn(styles.root(variantsProps), className);`,
        `const { current = false } = resolveStyles(props);
         const state = { current };
         styles.link({ current });`,
        `const { size } = useContext();
         styles.root({ size });`,
    ],
    invalid: [
        {
            code: `const { typography, foreground, className } = resolveStyles(props);
                   cn(styles.root({ typography, foreground }), className);`,
            errors: [
                { messageId: 'useSplitProps', data: { name: 'typography' } },
                { messageId: 'useSplitProps', data: { name: 'foreground' } },
            ],
        },
        {
            code: `const { size: sizeProp } = resolveStyles(props);
                   styles.root({ size: sizeProp });`,
            errors: [{ messageId: 'useSplitProps', data: { name: 'sizeProp' } }],
        },
        {
            code: `const { size = 'md' } = resolveStyles(props);
                   styles.root({ size });`,
            errors: [{ messageId: 'useSplitProps', data: { name: 'size' } }],
        },
    ],
});

console.log('split-variant-props: ok');
