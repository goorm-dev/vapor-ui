// @ts-check

/** @type {import('eslint').Rule.RuleModule} */
const splitVariantProps = {
    meta: {
        type: 'problem',
        docs: {
            description:
                'Require createSplitProps for recipe variant keys instead of destructuring them from resolveStyles()',
        },
        messages: {
            useSplitProps:
                "Split the recipe variant '{{name}}' with createSplitProps<Variants>() instead of destructuring it from resolveStyles(). createSplitProps fails type checking when the recipe gains a key that is not listed. Put a default value in the recipe's defaultVariants.",
        },
        schema: [],
    },
    create(context) {
        /** @param {import('estree').Identifier} identifier */
        const findVariable = (identifier) => {
            /** @type {import('eslint').Scope.Scope | null} */
            let scope = context.sourceCode.getScope(identifier);
            while (scope) {
                const variable = scope.set.get(identifier.name);
                if (variable) return variable;
                scope = scope.upper;
            }
            return undefined;
        };

        /** @param {import('estree').Node} node */
        const isInsideRecipeCall = (node) =>
            context.sourceCode
                .getAncestors(node)
                .some(
                    (ancestor) =>
                        ancestor.type === 'CallExpression' &&
                        ancestor.callee.type === 'MemberExpression' &&
                        ancestor.callee.object.type === 'Identifier' &&
                        ancestor.callee.object.name === 'styles',
                );

        return {
            /** @param {import('estree').Property} property */
            'CallExpression[callee.object.name="styles"] > ObjectExpression > Property'(property) {
                if (property.value.type !== 'Identifier') return;

                const variable = findVariable(property.value);
                const definition = variable?.defs[0];
                if (definition?.type !== 'Variable') return;

                const { init } = definition.node;
                const isFromResolveStyles =
                    init?.type === 'CallExpression' &&
                    init.callee.type === 'Identifier' &&
                    init.callee.name === 'resolveStyles';
                if (!isFromResolveStyles) return;

                // A prop that also drives state or ARIA (Breadcrumb's `current`) is not only a variant.
                const isOnlyStyling = variable.references
                    .filter((reference) => reference.isRead())
                    .every((reference) => isInsideRecipeCall(reference.identifier));
                if (!isOnlyStyling) return;

                context.report({
                    node: property.value,
                    messageId: 'useSplitProps',
                    data: { name: property.value.name },
                });
            },
        };
    },
};

/** @type {import('eslint').ESLint.Plugin} */
export const vaporLocal = {
    meta: { name: 'vapor-local' },
    rules: { 'split-variant-props': splitVariantProps },
};
