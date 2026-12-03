import type { Rule } from 'eslint';
import type { ImportDeclaration } from 'estree';
import type { JSXOpeningElement } from 'estree-jsx';

import { isJSXIdentifier, isJSXMemberExpression } from '~/utils/guard';

// Mirrors DeprecatedSprinkles in packages/core/src/utils/types.ts.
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

// Components whose `color` prop means "theme color" (replaced by `colorPalette`), not text color.
// Callout only counts as Callout.Root. Spinner is excluded on purpose.
const COLOR_PALETTE_COMPONENTS: ReadonlySet<string> = new Set([
    'Button',
    'IconButton',
    'Badge',
    'Callout',
]);

const PACKAGE_NAME = '@vapor-ui/core';

// ESLint reads `{{ ... }}` in a message template as a placeholder, so the literal
// `$css={{ ... }}` snippet is passed as data instead of being written into the template.
const CSS_COLOR_EXAMPLE = "`$css={{ color: '$fg-...' }}`";

const isVaporSource = (source: string) =>
    source === PACKAGE_NAME || source.startsWith(`${PACKAGE_NAME}/`);

const pascalCase = (kebab: string) =>
    kebab.replace(/(^|-)([a-z0-9])/g, (_, __, char: string) => char.toUpperCase());

const isColorPaletteComponent = (parts: string[]) => {
    const [name] = parts;
    if (!COLOR_PALETTE_COMPONENTS.has(name)) return false;

    return name === 'Callout' ? parts.length === 2 && parts[1] === 'Root' : parts.length === 1;
};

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
                "'color' prop은 deprecated입니다. 텍스트 색상은 {{example}}를, 테마 색상은 `colorPalette` prop을 사용하세요.",
        },
    },
    create(context: Rule.RuleContext) {
        // local name -> name the component is exported under, so aliases resolve to the real component
        const importedComponents = new Map<string, string>();
        const namespaces = new Set<string>();

        return {
            ImportDeclaration(node: ImportDeclaration) {
                const source = node.source.value;
                if (typeof source !== 'string' || !isVaporSource(source)) return;

                node.specifiers.forEach((specifier) => {
                    switch (specifier.type) {
                        case 'ImportSpecifier': {
                            const { imported } = specifier;
                            importedComponents.set(
                                specifier.local.name,
                                imported.type === 'Identifier'
                                    ? imported.name
                                    : String(imported.value),
                            );
                            break;
                        }
                        case 'ImportDefaultSpecifier': {
                            const subpath = source.slice(PACKAGE_NAME.length + 1);
                            importedComponents.set(
                                specifier.local.name,
                                subpath ? pascalCase(subpath) : specifier.local.name,
                            );
                            break;
                        }
                        case 'ImportNamespaceSpecifier':
                            namespaces.add(specifier.local.name);
                            break;
                    }
                });
            },

            JSXOpeningElement(node: JSXOpeningElement) {
                // <Dialog.Popup> -> ['Dialog', 'Popup'], <V.Avatar.Root> -> ['V', 'Avatar', 'Root']
                const segments: string[] = [];
                let current = node.name;

                while (isJSXMemberExpression(current)) {
                    segments.unshift(current.property.name);
                    current = current.object;
                }
                if (!isJSXIdentifier(current)) return;
                const root = current.name;

                let parts: string[];
                const importedName = importedComponents.get(root);

                if (importedName !== undefined) {
                    parts = [importedName, ...segments];
                } else if (namespaces.has(root)) {
                    parts = segments;
                } else {
                    return;
                }

                const isColorPalette = isColorPaletteComponent(parts);

                node.attributes.forEach((attribute) => {
                    if (attribute.type !== 'JSXAttribute') return;
                    if (attribute.name.type !== 'JSXIdentifier') return;

                    const prop = attribute.name.name;
                    if (!DEPRECATED_STYLE_PROPS.has(prop)) return;

                    if (prop === 'color' && isColorPalette) {
                        context.report({
                            node: attribute,
                            messageId: 'deprecatedColorProp',
                            data: { example: CSS_COLOR_EXAMPLE },
                        });
                        return;
                    }

                    context.report({
                        node: attribute,
                        messageId: 'deprecatedStyleProp',
                        data: { prop },
                    });
                });
            },
        };
    },
};
