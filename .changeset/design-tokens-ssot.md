---
'@vapor-ui/design-tokens': minor
'@vapor-ui/core': major
'@vapor-ui/css-generator': patch
---

Move design tokens into `@vapor-ui/design-tokens` as the single source of truth so Tailwind, Figma, and other integrations can consume Vapor tokens without depending on `@vapor-ui/core`.

**`@vapor-ui/design-tokens`** goes from an internal JSON-only package to a publish-ready one at `1.0.0-beta.0`. It now exports:

- `.` — JS objects: `values` (raw strings), `vars` (`var(--vapor-...)` references), and legacy color constants (`BASE_BASIC_COLORS`, `LIGHT_BASIC_COLORS`, `DARK_BASIC_COLORS`, `LIGHT_SEMANTIC_COLORS`, `DARK_SEMANTIC_COLORS`, `BasicColorPalette`) with the same shape `@vapor-ui/core` used to ship.
- `./css` — CSS variable declarations for `:root` and `[data-vapor-theme='dark']` inside `@layer vapor.theme`, plus `@property` rules for `--vapor-scale-factor` and `--vapor-radius-factor`. Names follow `--vapor-${path.join('-')}` with camelCase preserved, identical to the names `@vapor-ui/core` currently emits. Core users do not need it.
- `./preset/tailwind` — Tailwind v4 `@theme` CSS that maps DTCG groups to Tailwind namespaces: colors → `--color-*`, space ∪ dimension → `--spacing-*`, radius → `--radius-*`, shadow → `--shadow-*`, typography → `--text-*` / `--font-weight-*` / `--leading-*` / `--tracking-*` / `--font-*`.
- `./raws/*` — DTCG 2025.10 JSON files (unchanged from before).

**Primitive color values change.** The shipped `raws/primitive-color.{light,dark}.json` carries the palette of the reworked `@vapor-ui/color-generator` engine (`generatePrimitiveColorPalette({})`, its built-in `BASE_COLOR_HEX` + `HUE_ANCHORS` defaults). Later raws come from Figma Variables through `pnpm generate`, not from color-generator. Saturated hues shift by up to ~70/255 per channel against the pre-rework hand-tuned palette `@vapor-ui/core` used to ship. Downstream baselines (Playwright visual regressions, any pinned screenshots) need regeneration against the new palette.

**`@vapor-ui/core`** gains `@vapor-ui/design-tokens` as a dependency and deletes `src/styles/tokens/color/basic-color.ts` and `semantic-color.ts`. `BASE_BASIC_COLORS`, `LIGHT_BASIC_COLORS`, `DARK_BASIC_COLORS`, `LIGHT_SEMANTIC_COLORS`, `DARK_SEMANTIC_COLORS`, and `BasicColorPalette` are re-exported from `@vapor-ui/design-tokens` with a `@deprecated` tag; migrate to the dedicated package before the next major. The emitted CSS now carries the new color-generator palette, so any surface relying on the old sRGB values will shift visibly. `styles.css` again declares the `@property` rules for `--vapor-scale-factor` and `--vapor-radius-factor`.

**`@vapor-ui/css-generator`** marks every public export (`generateColorCSS`, `generateColorCSSFromTheme`, `generateRadiusCSS`, `generateScalingCSS`, `generateCompleteCSS`, `formatCSS`, `createCSSVariable`, `createCSSVariableReference`, `ColorThemeConfig`, `CompleteCSSConfig`, `CSSGeneratorOptions`, `RadiusKey`, `ThemeVariant`, `CSSProperty`, `CSSRule`) as `@deprecated` in JSDoc, pointing consumers to `@vapor-ui/design-tokens`. It keeps its own generation engine and does not read `@vapor-ui/design-tokens`; behavior is unchanged. The package will be removed in the next major.

**`@vapor-ui/composites`** has no code change. It gets a major bump only because it depends on `@vapor-ui/core`, which takes one.
