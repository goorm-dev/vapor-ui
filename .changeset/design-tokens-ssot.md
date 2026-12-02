---
'@vapor-ui/design-tokens': major
'@vapor-ui/core': major
'@vapor-ui/css-generator': patch
---

Move design tokens into `@vapor-ui/design-tokens` as the single source of truth so Tailwind, Figma, and other integrations can consume Vapor tokens without depending on `@vapor-ui/core`.

**`@vapor-ui/design-tokens`** goes from an internal JSON-only package to its first public release, `1.0.0`. It now exports:

- `.` — JS objects: `values` (raw strings), `vars` (`var(--vapor-...)` references), and legacy color constants (`BASE_BASIC_COLORS`, `LIGHT_BASIC_COLORS`, `DARK_BASIC_COLORS`, `LIGHT_SEMANTIC_COLORS`, `DARK_SEMANTIC_COLORS`, `BasicColorPalette`) with the same shape `@vapor-ui/core` used to ship.
- `./css` — CSS variable declarations for `:root` and `[data-vapor-theme='dark']` inside `@layer vapor.theme`, plus `@property` rules for `--vapor-scale-factor` and `--vapor-radius-factor`. Names follow `--vapor-${path.join('-')}` with camelCase preserved, identical to the names `@vapor-ui/core` currently emits. Core users do not need it.
- `./preset/tailwind` — Tailwind v4 `@theme` CSS that maps DTCG groups to Tailwind namespaces: colors → `--color-*`, space ∪ dimension → `--spacing-*`, radius → `--radius-*`, shadow → `--shadow-*`, typography → `--text-*` / `--font-weight-*` / `--leading-*` / `--tracking-*` / `--font-*`.
- `./raws/*.json` — DTCG 2025.10 JSON files. Import them with the `.json` extension (`@vapor-ui/design-tokens/raws/typography.json`). Their values are regenerated from Figma, as described below.

**Token values now come from Figma.** `raws/*.json` are generated from the Vapor Figma libraries by `pnpm generate`, and CSS variable names follow fixed naming rules. Compared with the previous release:

- Primitive palettes take the new Figma colors; saturated hues shift visibly. Downstream baselines (Playwright visual regressions, pinned screenshots) need regeneration.
- New tokens: `cobalt-050`–`cobalt-900`, `gray-000`, `size-borderRadius-circle`, `size-dimension-350`, `background-canvas-backdrop`.
- `--vapor-color-canvas` references `gray-000` (light) and `gray-025` (dark).
- `background-canvas-dim` stays as a legacy alias of `background-canvas-backdrop` and now carries 32% alpha (`color-mix(in oklch, var(--vapor-color-black) 32%, transparent)`).
- `typography-lineHeight-*` become px values (`calc(var(--vapor-scale-factor, 1) * 24px)`) instead of unitless ratios.
- `typography-fontFamily-*` map the Figma family to a full stack (`"Pretendard Variable", Pretendard, …, sans-serif` and `"Fira Code", Menlo, …, monospace`), the same values `@vapor-ui/core` shipped before. The raws store each stack as a DTCG `fontFamily` array.
- `foreground-staticBlack` is not in Figma; it stays as a legacy alias of `var(--vapor-color-black)` and is removed in a later release.
- Numbered names such as `background-primary-100` stay as legacy aliases of the Figma semantic names and are removed in the next major.

**`@vapor-ui/core`** gains `@vapor-ui/design-tokens` as a dependency and deletes `src/styles/tokens/color/basic-color.ts` and `semantic-color.ts`. Its token exports keep their names and shapes and now take their values from `@vapor-ui/design-tokens`: `BASE_BASIC_COLORS`, `LIGHT_BASIC_COLORS`, `DARK_BASIC_COLORS`, `LIGHT_SEMANTIC_COLORS`, `DARK_SEMANTIC_COLORS` and `BasicColorPalette` are re-exported from it, and the size, shadow and typography constants read its `values`. Core users keep importing them from `@vapor-ui/core` and do not install `@vapor-ui/design-tokens` themselves. The emitted CSS now carries the new color-generator palette, so any surface relying on the old sRGB values will shift visibly. `styles.css` again declares the `@property` rules for `--vapor-scale-factor` and `--vapor-radius-factor`.

**`@vapor-ui/css-generator`** marks every public export (`generateColorCSS`, `generateColorCSSFromTheme`, `generateRadiusCSS`, `generateScalingCSS`, `generateCompleteCSS`, `formatCSS`, `createCSSVariable`, `createCSSVariableReference`, `ColorThemeConfig`, `CompleteCSSConfig`, `CSSGeneratorOptions`, `RadiusKey`, `ThemeVariant`, `CSSProperty`, `CSSRule`) as `@deprecated` in JSDoc, pointing consumers to `@vapor-ui/design-tokens`. It keeps its own generation engine and does not read `@vapor-ui/design-tokens`; behavior is unchanged. The package will be removed in the next major.

**`@vapor-ui/composites`** has no code change. It gets a major bump only because it depends on `@vapor-ui/core`, which takes one.
