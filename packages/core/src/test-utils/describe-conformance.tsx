import type { ReactElement } from 'react';
import { cloneElement, createElement, createRef } from 'react';

import type { RenderResult } from '@testing-library/react';
import { act, render as defaultRender, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';

import { sprinkles } from '~/styles/sprinkles.css';

export type ConformanceTest = 'className' | 'style' | '$css' | 'ref' | 'render' | 'axe';

export interface ConformanceOptions {
    /** Element class the forwarded ref must point to, e.g. `HTMLButtonElement`. */
    refInstanceof: abstract new (...args: never[]) => Element;
    /** Renders the element inside whatever its part needs: a Root, an open popup, a Portal. */
    render?: (element: ReactElement) => RenderResult;
    skip?: ConformanceTest[];
}

const TARGET_ID = 'conformance-target';

const isFocusGuard = (root: Element, target: unknown[]) => {
    const [selector] = target;
    if (target.length !== 1 || typeof selector !== 'string') return false;

    return (
        root.ownerDocument.querySelector(selector)?.hasAttribute('data-base-ui-focus-guard') ===
        true
    );
};

// Checks the names only: a part may update its own inline values after mount, e.g. NavigationMenu measuring
// --popup-width in an animation frame, so two mounts can differ in value but must keep the same properties.
const expectOwnStyleKept = (target: HTMLElement, style: Record<string, string>) => {
    for (const name of Object.keys(style)) {
        expect(target.style.getPropertyValue(name), name).not.toBe('');
    }
};

export function describeConformance(
    element: ReactElement<Record<string, unknown>>,
    getOptions: () => ConformanceOptions,
) {
    // Positioners and image loading update state after render; letting them settle inside act keeps React from warning.
    // A timer turn too: NavigationMenuPositioner queues setTimeout(0) on mount, which a microtask-only act misses.
    const mount = async (props: Record<string, unknown> = {}) => {
        const { render = defaultRender } = getOptions();
        const result = render(cloneElement(element, { 'data-testid': TARGET_ID, ...props }));
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });

        return { ...result, target: screen.getByTestId(TARGET_ID) };
    };

    const baseline = async () => {
        const { target, unmount } = await mount();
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

    const tests: Record<ConformanceTest, () => Promise<void>> = {
        className: async () => {
            const { classes } = await baseline();
            const className = vi.fn(() => 'conformance-function-class');
            const { target, unmount } = await mount({ className });

            expect(className).toHaveBeenCalledWith(expect.any(Object));
            expect([...target.classList]).toEqual(
                expect.arrayContaining(['conformance-function-class', ...classes]),
            );
            unmount();

            const { target: stringTarget } = await mount({ className: 'conformance-string-class' });
            expect([...stringTarget.classList]).toEqual(
                expect.arrayContaining(['conformance-string-class', ...classes]),
            );
        },

        style: async () => {
            const { style } = await baseline();
            const styleFn = vi.fn(() => ({ outlineColor: 'rgb(1, 2, 3)' }));
            const { target } = await mount({ style: styleFn });

            expect(styleFn).toHaveBeenCalledWith(expect.any(Object));
            expect(target.style.outlineColor).toBe('rgb(1, 2, 3)');
            expectOwnStyleKept(target, style);
        },

        $css: async () => {
            const { classes, style } = await baseline();
            const { className, style: sprinklesStyle } = sprinkles({ zIndex: 7 });
            const { target } = await mount({ $css: { zIndex: 7 } });

            expect([...target.classList]).toEqual(
                expect.arrayContaining([...classes, ...className.split(' ').filter(Boolean)]),
            );
            for (const [name, value] of Object.entries(sprinklesStyle)) {
                expect(target.style.getPropertyValue(name)).toBe(String(value));
            }
            expectOwnStyleKept(target, style);
            expect(target).not.toHaveAttribute('$css');
        },

        ref: async () => {
            const { refInstanceof } = getOptions();
            const ref = createRef<Element>();
            const { target } = await mount({ ref });

            expect(ref.current).toBeInstanceOf(refInstanceof);
            expect(ref.current).toBe(target);
        },

        render: async () => {
            const { tagName } = await baseline();
            const { target, unmount } = await mount({
                render: (props: Record<string, unknown>) =>
                    createElement(tagName, { ...props, 'data-conformance-render': '' }),
            });

            expect(target).toHaveAttribute('data-conformance-render');
            unmount();

            const { target: elementTarget } = await mount({
                render: createElement(tagName, { 'data-conformance-render': '' }),
            });

            expect(elementTarget).toHaveAttribute('data-conformance-render');
        },

        axe: async () => {
            const { baseElement } = await mount();

            // `region` asks for page landmarks, which a single component does not own.
            const results = await axe(baseElement, { rules: { region: { enabled: false } } });
            // Base UI focus guards are aria-hidden but tabbable by design; they move focus on arrival.
            results.violations = results.violations
                .map((violation) => ({
                    ...violation,
                    nodes:
                        violation.id === 'aria-hidden-focus'
                            ? violation.nodes.filter(
                                  (node) => !isFocusGuard(baseElement, node.target),
                              )
                            : violation.nodes,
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
