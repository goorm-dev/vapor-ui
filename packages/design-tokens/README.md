# @vapor-ui/design-tokens

Single source of truth for Vapor design tokens. Publishes raw [W3C DTCG](https://www.designtokens.org/) JSON plus three emitted formats for direct consumption.

## What this package ships

| Export                                 | Purpose                                                            |
| -------------------------------------- | ------------------------------------------------------------------ |
| `@vapor-ui/design-tokens`              | JS object exports: `values`, `vars`, and legacy color constants    |
| `@vapor-ui/design-tokens/css`          | CSS variable declarations — `:root` + `[data-vapor-theme='dark']`  |
| `@vapor-ui/design-tokens/preset/tailwind` | Tailwind v4 `@theme` CSS                                        |
| `@vapor-ui/design-tokens/raws/*`       | DTCG JSON files (primitive color, semantic color, size, typography, shadow, resolver) |

Every emit is derived from `raws/*.json`. CSS variable names follow `--vapor-${path.join('-')}` with camelCase preserved (e.g. `--vapor-size-borderRadius-300`, `--vapor-color-background-primary-200`).

## Who should import what

- Web apps and library authors needing color/size/typography as JS values: `import { values, vars } from '@vapor-ui/design-tokens'`.
- Vanilla CSS or Vanilla Extract consumers: `import '@vapor-ui/design-tokens/css'` to declare the vars.
- Tailwind v4 users: `@import '@vapor-ui/design-tokens/preset/tailwind'` in your root CSS. The preset maps DTCG groups to Tailwind namespaces (colors → `--color-*`, space ∪ dimension → `--spacing-*`, radius → `--radius-*`, shadow → `--shadow-*`, typography → `--text-*`, `--font-weight-*`, `--leading-*`, `--tracking-*`, `--font-*`).
- Figma plugin or other tooling needing raw tokens: `import tokens from '@vapor-ui/design-tokens/raws/primitive-color.light.json'` (or whichever file).

## Regenerating raws

The `generate-raws` script has two modes:

### `seed-from-core` (default, active mode)

```bash
pnpm --filter @vapor-ui/design-tokens generate
# or explicitly
pnpm --filter @vapor-ui/design-tokens generate -- --mode=seed-from-core
```

Reads the frozen snapshot at `src/inputs/core-palette-snapshot.ts` (captured from `@vapor-ui/core`'s hand-tuned HEX palette on 2026-11-30) and derives OKLCH via `hexToOklch` at engine precision. Each chip round-trips to the same HEX by construction.

The snapshot is the authoritative seed source. Edits to primitive color values happen by updating this file, not by regen through the generator.

### `generator` (dormant, waits on Figma alignment)

```bash
pnpm --filter @vapor-ui/design-tokens generate -- --mode=generator
```

Runs `generatePrimitiveColorPalette` from `@vapor-ui/color-generator` driven by `src/inputs/theme-input.ts`. Today this produces values that drift from Vapor's shipped palette by up to ~70/255 per channel on saturated hues. Switching the active mode to `generator` requires the color-generator output to align with the Figma library plus a Playwright baseline regeneration. Tracked as a Pause task in `.claude/plans/sync-core-design-tokens.md`.

## Non-color metadata

`src/inputs/raws-meta.ts` holds the DTCG `$schema`, group-level `$description` strings, and `EXTRA_TOKENS` — semantic aliases or extra primitives that `color-generator` does not produce (e.g. `canvas-base/sunken/raised/dim/overlay/inverse`, `staticWhite/Black`, `gray-025`). The emitters apply this metadata on top of whatever the active mode produces, so the final raws always carry the full DTCG surface.

## Tests

Three invariants are enforced at `pnpm --filter @vapor-ui/design-tokens test`:

1. **CSS parity** (`__tests__/css-parity.test.ts`): the set of emitted `--vapor-*` variable names matches the names `@vapor-ui/core`'s current compiled CSS declares, exactly.
2. **Core parity** (`__tests__/core-parity.test.ts`): three-part gate — name set, semantic alias target identity (each `var(--vapor-color-X)` resolves to the same X as core), and sRGB value equivalence to core's HEX within ≤0.5/255 per channel.
3. **Regen parity** (`__tests__/regen-parity.test.ts`): the active `generate-raws` mode produces raws whose primitive color key set matches what is currently committed.

## Version policy

This package follows semantic versioning. Primitive color changes are a major bump; adding tokens is a minor; emit shape tweaks that stay compatible are a patch.
