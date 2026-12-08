import type { ReactElement } from 'react';
import { cloneElement, createElement, createRef } from 'react';

import type { RenderResult } from '@testing-library/react';
import { render as defaultRender, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';

export type ConformanceTest = 'className' | 'style' | '$css' | 'ref' | 'render' | 'axe';

export interface ConformanceOptions {
    /** Element class the forwarded ref must point to, e.g. `HTMLButtonElement`. */
    refInstanceof: abstract new (...args: never[]) => Element;
    /** Renders the element inside whatever its part needs: a Root, an open popup, a Portal. */
    render?: (element: ReactElement) => RenderResult;
    skip?: ConformanceTest[];
}

const TARGET_ID = 'conformance-target';

export function describeConformance(
    element: ReactElement<Record<string, unknown>>,
    getOptions: () => ConformanceOptions,
) {
    const mount = (props: Record<string, unknown> = {}) => {
        const { render = defaultRender } = getOptions();
        const result = render(cloneElement(element, { 'data-testid': TARGET_ID, ...props }));

        return { ...result, target: screen.getByTestId(TARGET_ID) };
    };

    const baseline = () => {
        const { target, unmount } = mount();
        const snapshot = {
            classes: [...target.classList],
            style: Object.fromEntries(
                Array.from({ length: target.style.length }, (_, index) => {
                    const name = target.style.item(index);

                    return [name, target.style.getPropertyValue(name)];
                }),
            ),
            tagName: target.tagName.toLowerCase(),
        };
        unmount();

        return snapshot;
    };

    const tests: Record<ConformanceTest, () => void | Promise<void>> = {
        className: () => {
            const { classes } = baseline();
            const className = vi.fn(() => 'conformance-function-class');
            const { target, unmount } = mount({ className });

            expect(className).toHaveBeenCalledWith(expect.any(Object));
            expect([...target.classList]).toEqual(
                expect.arrayContaining(['conformance-function-class', ...classes]),
            );
            unmount();

            expect([...mount({ className: 'conformance-string-class' }).target.classList]).toEqual(
                expect.arrayContaining(['conformance-string-class', ...classes]),
            );
        },

        style: () => {
            const { style } = baseline();
            const styleFn = vi.fn(() => ({ outlineColor: 'rgb(1, 2, 3)' }));
            const { target } = mount({ style: styleFn });

            expect(styleFn).toHaveBeenCalledWith(expect.any(Object));
            expect(target.style.outlineColor).toBe('rgb(1, 2, 3)');
            for (const [name, value] of Object.entries(style)) {
                expect(target.style.getPropertyValue(name)).toBe(value);
            }
        },

        $css: () => {
            const { classes } = baseline();
            const { target } = mount({ $css: { zIndex: 7 } });

            expect([...target.classList]).toEqual(expect.arrayContaining(classes));
            expect(target.classList.length).toBeGreaterThan(classes.length);
        },

        ref: () => {
            const { refInstanceof } = getOptions();
            const ref = createRef<Element>();
            const { target } = mount({ ref });

            expect(ref.current).toBeInstanceOf(refInstanceof);
            expect(ref.current).toBe(target);
        },

        render: () => {
            const { tagName } = baseline();
            const { target } = mount({
                render: (props: Record<string, unknown>) =>
                    createElement(tagName, { ...props, 'data-conformance-render': '' }),
            });

            expect(target).toHaveAttribute('data-conformance-render');
        },

        axe: async () => {
            const { baseElement } = mount();

            // `region` asks for page landmarks, which a single component does not own.
            const results = await axe(baseElement, { rules: { region: { enabled: false } } });
            // Base UI focus guards are aria-hidden but tabbable by design; they move focus on arrival.
            results.violations = results.violations
                .map((violation) => ({
                    ...violation,
                    nodes: violation.nodes.filter(
                        (node) => !node.html.includes('data-base-ui-focus-guard'),
                    ),
                }))
                .filter((violation) => violation.nodes.length > 0);

            expect(results).toHaveNoViolations();
        },
    };

    describe('conformance', () => {
        for (const [name, run] of Object.entries(tests)) {
            it.skipIf(getOptions().skip?.includes(name as ConformanceTest))(name, run);
        }
    });
}
