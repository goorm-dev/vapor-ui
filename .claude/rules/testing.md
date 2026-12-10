---
description: Testing conventions for packages/core, packages/composites and packages/hooks — Vitest, Testing Library, accessibility checks, console guard
paths:
    - 'packages/core/src/**/*.test.{ts,tsx}'
    - 'packages/core/src/**/*.browser.test.tsx'
    - 'packages/composites/src/**/*.test.{ts,tsx}'
    - 'packages/composites/src/**/*.browser.test.tsx'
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

`@repo/test-utils` has three subpaths, so a package takes only what it uses:

| Subpath                    | Provides                                                         | Used by                 |
| -------------------------- | ---------------------------------------------------------------- | ----------------------- |
| `@repo/test-utils/console` | `installConsoleGuard`, `expectConsoleError`, `expectConsoleWarn` | core, composites, hooks |
| `@repo/test-utils/axe`     | `installAxeMatchers`, `axe`                                      | core, composites        |
| `@repo/test-utils/vitest`  | `createVitestProjects` (the `unit` and `browser` projects)       | core, composites        |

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

## Browser Tests

A file named `*.browser.test.tsx` runs in a real browser (Vitest Browser Mode with Playwright). Every other `*.test.{ts,tsx}` runs in happy-dom. Write `*.test.tsx` by default. Write `*.browser.test.tsx` only when the behavior needs a real layout engine or real input:

- layout measurement (height, `scrollHeight`, overflow, position)
- real focus movement (focus trap, focus return)
- computed styles that depend on pseudo-classes such as `:hover` and `:focus-visible` (happy-dom does not match them)
- pointer drag and scroll
- native form submission

Render with `render` from `vitest-browser-react`, query with `page` and send input with `userEvent` from `vitest/browser`. Both are async and retry, so use `await expect.element(locator)` and `expect.poll` instead of reading the DOM once. The console guard and `~` alias work as in unit tests, but the package's `vitest.setup.ts` does not load, so there is no `axe` or `jest-dom`. Check accessibility with `axe` in the unit test.

```tsx
import { render } from 'vitest-browser-react';
import { page, userEvent } from 'vitest/browser';

it('grows with the content', async () => {
    await render(<Textarea autoResize aria-label="Message" />);
    const locator = page.getByRole('textbox', { name: 'Message' });
    const before = locator.element().getBoundingClientRect().height;

    await userEvent.type(locator, 'a\nb\nc');

    expect(locator.element().getBoundingClientRect().height).toBeGreaterThan(before);
});
```

Run them locally:

```bash
pnpm --filter @repo/test-utils build
pnpm core exec playwright install chromium
pnpm core test:browser
VITEST_BROWSERS=chromium,firefox,webkit pnpm core test:browser   # widen the matrix
```

`pnpm test` runs only the `unit` project. `pnpm test:browser` runs only the `browser` project, on chromium unless `VITEST_BROWSERS` says otherwise. The browser context fixes the timezone to UTC and the locale to en-US.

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

For an open overlay, scan `baseElement` rather than `container`, because the popup renders in a portal. An open `AlertDialog` puts `aria-hidden` on the page behind it while its trigger stays tabbable, so axe reports `aria-hidden-focus` on the trigger. Scan an open `AlertDialog` without a trigger.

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
