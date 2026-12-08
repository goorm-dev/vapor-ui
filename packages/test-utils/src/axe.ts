import { expect } from 'vitest';
import { axe as runAxe } from 'vitest-axe';
import * as axeMatchers from 'vitest-axe/matchers';

export type AxeResults = Awaited<ReturnType<typeof runAxe>>;

const isFocusGuard = (root: Element, target: unknown[]) => {
    const [selector] = target;
    if (target.length !== 1 || typeof selector !== 'string') return false;

    return (
        root.ownerDocument.querySelector(selector)?.hasAttribute('data-base-ui-focus-guard') ===
        true
    );
};

/** Registers `toHaveNoViolations`. Call it once from `vitest.setup.ts`. */
export const installAxeMatchers = () => {
    expect.extend(axeMatchers);
};

/**
 * Runs axe on `element` and returns the results without the findings a single component cannot own.
 * Assert on the returned results with `toHaveNoViolations()`.
 */
export const axe = async (element: Element): Promise<AxeResults> => {
    // `region` asks for page landmarks, which a single component does not own.
    const results = await runAxe(element, { rules: { region: { enabled: false } } });

    return {
        ...results,
        // Base UI focus guards are aria-hidden but tabbable by design; they move focus on arrival.
        violations: results.violations
            .map((violation) => ({
                ...violation,
                nodes:
                    violation.id === 'aria-hidden-focus'
                        ? violation.nodes.filter((node) => !isFocusGuard(element, node.target))
                        : violation.nodes,
            }))
            .filter((violation) => violation.nodes.length > 0),
    };
};
