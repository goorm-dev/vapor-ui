import type { ReactElement } from 'react';
import { cloneElement, createElement, createRef } from 'react';

import { axe } from '@repo/test-utils/axe';
import { nextMacrotask } from '@repo/test-utils/console';
import type { RenderResult } from '@testing-library/react';
import { act, render as defaultRender, screen } from '@testing-library/react';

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

const expectOwnStyleKept = (target: HTMLElement, styleNames: string[]) => {
    for (const name of styleNames) {
        expect(target.style.getPropertyValue(name), name).not.toBe('');
    }
};

export function describeConformance(
    element: ReactElement<Record<string, unknown>>,
    getOptions: () => ConformanceOptions,
) {
    const mount = async (props: Record<string, unknown> = {}) => {
        const { render = defaultRender } = getOptions();
        const result = render(cloneElement(element, { 'data-testid': TARGET_ID, ...props }));
        // NavigationMenuPositioner mounted open starts a setTimeout(0), which a microtask-only act misses.
        await act(nextMacrotask);

        return { ...result, target: screen.getByTestId(TARGET_ID) };
    };

    const baseline = async () => {
        const { target, unmount } = await mount();
        const snapshot = {
            classes: [...target.classList],
            styleNames: Array.from(target.style),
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
            const { styleNames } = await baseline();
            const styleFn = vi.fn(() => ({ outlineColor: 'rgb(1, 2, 3)' }));
            const { target } = await mount({ style: styleFn });

            expect(styleFn).toHaveBeenCalledWith(expect.any(Object));
            expect(target.style.outlineColor).toBe('rgb(1, 2, 3)');
            expectOwnStyleKept(target, styleNames);
        },

        $css: async () => {
            const { classes, styleNames } = await baseline();
            const { className, style: sprinklesStyle } = sprinkles({ zIndex: 7 });
            const { target } = await mount({ $css: { zIndex: 7 } });

            expect([...target.classList]).toEqual(
                expect.arrayContaining([...classes, ...className.split(' ').filter(Boolean)]),
            );
            for (const [name, value] of Object.entries(sprinklesStyle)) {
                expect(target.style.getPropertyValue(name)).toBe(String(value));
            }
            expectOwnStyleKept(target, styleNames);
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

            expect(await axe(baseElement)).toHaveNoViolations();
        },
    };

    describe('conformance', () => {
        for (const [name, run] of Object.entries(tests)) {
            it.skipIf(getOptions().skip?.includes(name as ConformanceTest))(name, run);
        }
    });
}
