---
description: Testing conventions for packages/core — Vitest, Testing Library, accessibility checks
paths:
    - 'packages/core/src/**/*.test.tsx'
---

# Testing Rules (`packages/core`)

## Stack

- **Vitest** — test runner
- **`@testing-library/react`** — component rendering
- **`@testing-library/user-event`** — user interactions
- **`vitest-axe`** — accessibility assertions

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

Add `vitest-axe` checks for public components. Required for every new component; full coverage of existing components is a pending backlog item — current gaps (`input-group`, `radio`) are not intentional exceptions and should be backfilled.

```tsx
import { axe } from 'vitest-axe';

it('has no accessibility violations', async () => {
    const { container } = render(<Button>Click me</Button>);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
});
```

## Console Guard

`vitest.setup.ts` installs a guard that fails any test calling `console.error` or `console.warn` without declaring it. A warning inside a test, in cleanup after it, or outside any test fails the run, and the failure lists every offending call.

Declare an expected call with `expectConsoleError` / `expectConsoleWarn` from `~/test-utils/console`. Each takes a string (substring) or a RegExp and returns `{ calls }`, the arguments of every matching call. The test fails if no call matches.

```tsx
import { expectConsoleWarn } from '~/test-utils/console';

it('warns once per message', () => {
    const { calls } = expectConsoleWarn('Vapor UI: same message');

    warn('same message');
    warn('same message');

    expect(calls).toHaveLength(1);
});
```

ESLint rejects `vi.spyOn(console, 'error' | 'warn')` in test files. The guard replaces the console methods by assignment, so a spy would hide calls from it.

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
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';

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
