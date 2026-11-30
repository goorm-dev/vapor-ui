/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export interface CSSProperty {
    property: string;
    value: string;
}

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export interface CSSRule {
    selector: string;
    properties: CSSProperty[];
}

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export const formatCSS = (
    rules: CSSRule[],
    format: 'compact' | 'readable' = 'readable',
): string => {
    if (format === 'compact') {
        return rules
            .map((rule) => {
                const props = rule.properties
                    .map((prop) => `${prop.property}:${prop.value}`)
                    .join(';');
                return `${rule.selector}{${props}}`;
            })
            .join('');
    }

    return rules
        .map((rule) => {
            const properties = rule.properties
                .map((prop) => `    ${prop.property}: ${prop.value};`)
                .join('\n');
            return `${rule.selector} {\n${properties}\n}`;
        })
        .join('\n\n');
};

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export const createCSSVariable = (name: string, value: string): CSSProperty => ({
    property: `--${name}`,
    value,
});

/** @deprecated Moved to `@vapor-ui/design-tokens`. Scheduled for removal in the next major. */
export const createCSSVariableReference = (name: string): string => `var(--${name})`;
