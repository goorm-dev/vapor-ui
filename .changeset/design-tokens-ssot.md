---
'@vapor-ui/design-tokens': minor
'@vapor-ui/core': minor
'@vapor-ui/css-generator': patch
---

Move design tokens into `@vapor-ui/design-tokens` as the single source of truth so Tailwind, Figma, and other integrations can consume Vapor tokens without depending on `@vapor-ui/core`.

**`@vapor-ui/design-tokens`** goes from an internal JSON-only package to a publish-ready one at `1.0.0-beta.0`. It now exports:

- `.` — JS objects: `values` (raw strings), `vars` (`var(--vapor-...)` references), and legacy color constants (`BASE_BASIC_COLORS`, `LIGHT_BASIC_COLORS`, `DARK_BASIC_COLORS`, `LIGHT_SEMANTIC_COLORS`, `DARK_SEMANTIC_COLORS`, `BasicColorPalette`) with the same shape `@vapor-ui/core` used to ship.
- `./css` — CSS variable declarations for `:root` and `[data-vapor-theme='dark']`. Names follow `--vapor-${path.join('-')}` with camelCase preserved, identical to the names `@vapor-ui/core` currently emits.
- `./preset/tailwind` — Tailwind v4 `@theme` CSS that maps DTCG groups to Tailwind namespaces: colors → `--color-*`, space ∪ dimension → `--spacing-*`, radius → `--radius-*`, shadow → `--shadow-*`, typography → `--text-*` / `--font-weight-*` / `--leading-*` / `--tracking-*` / `--font-*`.
- `./raws/*` — DTCG 2025.10 JSON files (unchanged from before).

Primitive color values are unchanged: the seed for `raws/primitive-color.{light,dark}.json` was captured from the same hand-tuned HEX palette `@vapor-ui/core` has been shipping, then derived to OKLCH via `hexToOklch` at engine precision. Each chip round-trips to the same HEX by construction. See `packages/design-tokens/README.md` for how `generate-raws` works and the dormant `generator` mode that waits on Figma-generator alignment.

**`@vapor-ui/core`** gains `@vapor-ui/design-tokens` as a dependency and deletes `src/styles/tokens/color/basic-color.ts` and `semantic-color.ts`. `BASE_BASIC_COLORS`, `LIGHT_BASIC_COLORS`, `DARK_BASIC_COLORS`, `LIGHT_SEMANTIC_COLORS`, `DARK_SEMANTIC_COLORS`, and `BasicColorPalette` are now re-exported from `@vapor-ui/design-tokens` with a `@deprecated` tag. Imports keep working today; migrate to `@vapor-ui/design-tokens` before the next major. Values and emitted CSS stay byte-equivalent in sRGB (OKLCH form inside the stylesheet now, but the sRGB rendering is identical in every Baseline browser).

**`@vapor-ui/css-generator`** marks every public export (`generateColorCSS`, `generateColorCSSFromTheme`, `generateRadiusCSS`, `generateScalingCSS`, `generateCompleteCSS`, `formatCSS`, `createCSSVariable`, `createCSSVariableReference`, `ColorThemeConfig`, `CompleteCSSConfig`, `CSSGeneratorOptions`, `RadiusKey`, `ThemeVariant`, `CSSProperty`, `CSSRule`) as `@deprecated`, pointing consumers to `@vapor-ui/design-tokens`. Behavior is unchanged. The package will be removed in the next major.
