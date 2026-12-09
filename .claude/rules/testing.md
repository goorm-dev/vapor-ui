---
description: Testing conventions for packages/core, packages/composites and packages/hooks — Vitest, Testing Library, accessibility checks, console guard
paths:
    - 'packages/core/src/**/*.test.{ts,tsx}'
    - 'packages/composites/src/**/*.test.{ts,tsx}'
    - 'packages/hooks/src/**/*.test.{ts,tsx}'
---

# Testing Rules (`packages/core`, `packages/composites`, `packages/hooks`)

## Stack

- **Vitest** — test runner
- **`@testing-library/react`** — component rendering
- **`@testing-library/user-event`** — user interactions
- **`vitest-axe`** — accessibility assertions, through `axe` from `@repo/test-utils/axe`
- **`@repo/test-utils`** — private workspace package that holds the console guard and the `axe` helper, so all three packages share one copy

`packages/hooks` has no DOM components, so it uses only Vitest, `renderHook` from `@testing-library/react`, and the console guard. It does not install `vitest-axe`, `jest-dom`, or `user-event`.

## Shared Setup

`@repo/test-utils` has two subpaths, so a package takes only what it uses:

| Subpath                    | Provides                                                         | Used by                 |
| -------------------------- | ---------------------------------------------------------------- | ----------------------- |
| `@repo/test-utils/console` | `installConsoleGuard`, `expectConsoleError`, `expectConsoleWarn` | core, composites, hooks |
| `@repo/test-utils/axe`     | `installAxeMatchers`, `axe`                                      | core, composites        |

Each package installs them once in its `vitest.setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';

import { installAxeMatchers } from '@repo/test-utils/axe';
import { installConsoleGuard } from '@repo/test-utils/console';

installAxeMatchers();
installConsoleGuard();
```

`packages/hooks` installs only `installConsoleGuard()`. A package that uses `axe` also lists `"vitest-axe/extend-expect"` in the `types` of its `tsconfig.json`, so `toHaveNoViolations` type-checks.

The consumers import the built `dist` of `@repo/test-utils`. `turbo run test` builds it first. When you run `pnpm <package> test` on its own, run `pnpm --filter @repo/test-utils build` once and again after you change the package.

## What to Cover

For every public component, cover:

- Keyboard interaction (Tab, Enter, Space, Arrow keys, Escape)
- Pointer interaction (click, hover)
- Focus behavior (focus trapping, focus restoration)
- Open/close lifecycle (for overlays, dialogs, menus)
- Controlled and uncontrolled patterns
- Accessibility (`vitest-axe`)

## Fake Timers

Use fake timers for delay-driven behavior (tooltip delay, hover timing, animation):

```tsx
beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

it('shows tooltip after delay', async () => {
    render(
        <Tooltip content="Hello">
            <button>Hover me</button>
        </Tooltip>,
    );
    await userEvent.hover(screen.getByRole('button'));
    await act(() => vi.advanceTimersByTime(300));
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
});
```

## Accessibility Check

Add `axe` checks for public components. Required for every new component; full coverage of existing components is a pending backlog item — current gaps (`input-group`, `radio`) are not intentional exceptions and should be backfilled.

Import `axe` from `@repo/test-utils/axe`, not from `vitest-axe`. The helper turns off the `region` rule, which asks for page landmarks that a single component does not own. It also drops the `aria-hidden-focus` findings that come from real Base UI focus guards (`data-base-ui-focus-guard`), which are tabbable by design. It returns the filtered results, so assert on them with `toHaveNoViolations()`.

For an open overlay, scan `baseElement` rather than `container`, because the popup renders in a portal. happy-dom does not apply the `aria-hidden` that Base UI puts on the page behind a modal, so a trigger left in the page is reported as focusable hidden content. Scan the open popup without a trigger.

```tsx
import { axe } from '@repo/test-utils/axe';

it('has no accessibility violations', async () => {
    const { container } = render(<Button>Click me</Button>);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
});
```

## Console Guard

`vitest.setup.ts` installs a guard that fails any test calling `console.error` or `console.warn` without declaring it. A warning inside a test or in cleanup after it fails that test, and the failure lists every offending call. A warning outside any test (module load, `describe` body, `beforeAll`/`afterAll`) throws on the spot and fails the file.

Declare an expected call with `expectConsoleError` / `expectConsoleWarn` from `@repo/test-utils/console`. Each takes a string (substring) or a RegExp and returns `{ calls }`, the arguments of every matching call. A call that matches several expectations counts for each of them. The test fails if no call matches.

```tsx
import { expectConsoleWarn } from '@repo/test-utils/console';

it('warns once per message', () => {
    const { calls } = expectConsoleWarn('Vapor UI: same message');

    warn('same message');
    warn('same message');

    expect(calls).toHaveLength(1);
});
```

Do not spy on, stub, or reassign `console` in tests. It hides calls from the guard. Assigning `console.error` or `console.warn` in any form fails the test, even if the test restores it. A `vi.spyOn` or `Object.defineProperty` left in place also fails the test, and the guard reinstalls itself before the next test. A `vi.spyOn`, `Object.defineProperty`, or `vi.stubGlobal` that the same test undoes is the gap, because the guard cannot see it. ESLint rejects `spyOn` on `console` and `vi.stubGlobal('console', …)` in the test files of every package that uses `@repo/eslint-config/react-package`, so only an `Object.defineProperty` that the test restores goes uncaught.

The guard attributes a call to whichever test is running when it happens. It waits one macrotask after each test, so a leak from `setTimeout(fn, 0)` still fails the test that scheduled it, but a longer timer lands in a later test. A timer still pending when the file ends never runs, so the guard never sees its call. The guard does not support `describe.concurrent` / `it.concurrent`.

Fix a warning at its cause instead of opting out. For a React `act(...)` warning, flush the async work inside `act` (`await act(async () => {})` after render, `act(() => el.focus())` for a raw focus) rather than mocking `console.error`.

## Colocation

Keep test files next to the component they cover:

```text
src/components/button/
  button.tsx
  button.test.tsx   ← colocated
```

## Example Structure

```tsx
import { axe } from '@repo/test-utils/axe';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { Button } from './button';

describe('Button', () => {
    it('renders correctly', () => {
        render(<Button>Click me</Button>);
        expect(screen.getByRole('button', { name: 'Click me' })).toBeInTheDocument();
    });

    it('calls onClick when clicked', async () => {
        const onClick = vi.fn();
        render(<Button onClick={onClick}>Click me</Button>);
        await userEvent.click(screen.getByRole('button'));
        expect(onClick).toHaveBeenCalledOnce();
    });

    it('has no accessibility violations', async () => {
        const { container } = render(<Button>Click me</Button>);
        expect(await axe(container)).toHaveNoViolations();
    });
});
```
