import type { Rule, Scope } from 'eslint';
import type { JSXOpeningElement } from 'estree-jsx';

import { isJSXIdentifier, isJSXMemberExpression } from '~/utils/guard';

const DEPRECATED_STYLE_PROPS: ReadonlySet<string> = new Set([
    'position',
    'display',
    'alignItems',
    'justifyContent',
    'flexDirection',
    'gap',
    'alignContent',
    'padding',
    'paddingTop',
    'paddingBottom',
    'paddingLeft',
    'paddingRight',
    'paddingX',
    'paddingY',
    'margin',
    'marginTop',
    'marginBottom',
    'marginLeft',
    'marginRight',
    'marginX',
    'marginY',
    'width',
    'height',
    'minWidth',
    'minHeight',
    'maxWidth',
    'maxHeight',
    'border',
    'borderColor',
    'borderRadius',
    'backgroundColor',
    'color',
    'opacity',
    'pointerEvents',
    'overflow',
    'textAlign',
]);

const COLOR_PALETTE_COMPONENTS: ReadonlySet<string> = new Set([
    'Button',
    'IconButton',
    'Badge',
    'Callout.Root',
]);

const PACKAGE_NAME = '@vapor-ui/core';

const isVaporSource = (source: string) =>
    source === PACKAGE_NAME || source.startsWith(`${PACKAGE_NAME}/`);

// Skips TS type-only defs (type, interface, generic param): they share a name but not the runtime value.
const findValueDef = (scope: Scope.Scope | null, name: string) => {
    for (; scope; scope = scope.upper) {
        const def = scope.set.get(name)?.defs.find((d) => (d.type as string) !== 'Type');
        if (def) return def;
    }
};

const pascalCase = (kebab: string) =>
    kebab.replace(/(^|-)([a-z0-9])/g, (_, __, char: string) => char.toUpperCase());

export const noDeprecatedStylePropsRule: Rule.RuleModule = {
    meta: {
        type: 'suggestion',
        docs: {
            description:
                'Disallow deprecated flat style props (padding, gap, color, ...) on Vapor UI components. Use the $css prop instead.',
        },
        messages: {
            deprecatedStyleProp:
                "'{{prop}}' prop은 deprecated입니다. `$css={{ {{prop}}: ... }}`를 사용하세요.",
            deprecatedColorProp:
                "'{{prop}}' prop은 deprecated입니다. 텍스트 색상은 `$css={{ {{prop}}: '$fg-...' }}`를, 테마 색상은 `colorPalette` prop을 사용하세요.",
        },
    },
    create(context: Rule.RuleContext) {
        return {
            JSXOpeningElement(node: JSXOpeningElement) {
                const segments: string[] = [];
                let current = node.name;

                while (isJSXMemberExpression(current)) {
                    segments.unshift(current.property.name);
                    current = current.object;
                }
                if (!isJSXIdentifier(current)) return;

                // Resolve through scope so hoisted imports count and shadowing locals don't.
                const scope = context.sourceCode.getScope(
                    node as unknown as Parameters<typeof context.sourceCode.getScope>[0],
                );
                const def = findValueDef(scope, current.name);
                // TS `import X = require(...)` is also an ImportBinding but has no `source`.
                if (def?.type !== 'ImportBinding' || def.parent.type !== 'ImportDeclaration')
                    return;

                const source = def.parent.source.value;
                if (typeof source !== 'string' || !isVaporSource(source)) return;

                let parts: string[];
                const specifier = def.node;

                switch (specifier.type) {
                    case 'ImportSpecifier': {
                        const { imported } = specifier;
                        const name =
                            imported.type === 'Identifier' ? imported.name : String(imported.value);
                        parts = [name, ...segments];
                        break;
                    }
                    case 'ImportDefaultSpecifier': {
                        const subpath = source.slice(PACKAGE_NAME.length + 1);
                        parts = [subpath ? pascalCase(subpath) : current.name, ...segments];
                        break;
                    }
                    default:
                        parts = segments;
                }

                const isColorPalette = COLOR_PALETTE_COMPONENTS.has(parts.join('.'));

                node.attributes.forEach((attribute) => {
                    if (attribute.type !== 'JSXAttribute') return;
                    if (attribute.name.type !== 'JSXIdentifier') return;

                    const prop = attribute.name.name;
                    if (!DEPRECATED_STYLE_PROPS.has(prop)) return;

                    context.report({
                        node: attribute,
                        messageId:
                            prop === 'color' && isColorPalette
                                ? 'deprecatedColorProp'
                                : 'deprecatedStyleProp',
                        data: { prop },
                    });
                });
            },
        };
    },
};
