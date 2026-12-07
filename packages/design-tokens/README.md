# @vapor-ui/design-tokens

Single source of truth for Vapor design tokens. Publishes raw [W3C DTCG](https://www.designtokens.org/) JSON plus three emitted formats.

`@vapor-ui/core` depends on this package and provides its styles from it. If you use core, do not install or import `@vapor-ui/design-tokens` yourself: core's `styles.css` declares every variable, and core's token exports (`SPACE`, `LIGHT_BASIC_COLORS`, …) carry the same values. The exports below are for apps and tools that use Vapor tokens without core.

## What this package ships

| Export                                    | Purpose                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------- |
| `@vapor-ui/design-tokens`                 | JS object exports: `values`, `vars`, and legacy color constants                       |
| `@vapor-ui/design-tokens/css`             | CSS variable declarations — `:root` + `[data-vapor-theme='dark']`                     |
| `@vapor-ui/design-tokens/preset/tailwind` | Tailwind v4 `@theme` and `@utility` CSS                                               |
| `@vapor-ui/design-tokens/raws/*.json`     | DTCG JSON files (primitive color, semantic color, size, typography, shadow, resolver) |

Every emit is derived from `raws/*.json`. CSS variable names follow `--vapor-${path.join('-')}` with camelCase preserved (e.g. `--vapor-size-borderRadius-300`, `--vapor-color-background-primary-200`).

## Who should import what

- `@vapor-ui/core` users: nothing, as above. Core declares the same variables, with the same values, in its own `styles.css`, including the `@property` rules for `--vapor-scale-factor` and `--vapor-radius-factor`.
- Apps that use the tokens without core: `import '@vapor-ui/design-tokens/css'`. It declares every variable inside `@layer vapor.theme`, plus the two `@property` rules outside any layer.
- Tailwind v4 users without core: `@import '@vapor-ui/design-tokens/css'` and then `@import '@vapor-ui/design-tokens/preset/tailwind'` in your root CSS. The preset only references `--vapor-*` variables and declares none. Core users take `@vapor-ui/core/tailwind.css` instead. Every class carries a `v-` prefix so it never collides with Tailwind's defaults:
    - `@theme` keys, with leading zeros dropped from numbers: primitive colors → `--color-v-*` (`bg-v-gray-100`, `text-v-blue-500`, `border-v-white`), space → `--spacing-v-*` (`p-v-0`, `gap-v-25`), radius → `--radius-v-*` (`rounded-v-300`), shadow → `--shadow-v-*` (`shadow-v-md`), typography → `--text-v-*`, `--font-weight-v-*`, `--leading-v-*`, `--tracking-v-*`, `--font-v-*` (`text-v-200`, `font-v-700`, `font-v-sans`). Dimension tokens are not in the preset.
    - `@utility` rules for semantic colors, legacy numbered names included: `bg-v-{background}`, `text-v-{foreground}`, `border-v-{border}` (`bg-v-primary-weak`, `text-v-hint`, `border-v-normal`), plus `text-v-logo` for the logo color.
- Code that needs token values or `var()` references in JS: `import { values, vars } from '@vapor-ui/design-tokens'`.
- Tooling that needs the raw tokens: `import tokens from '@vapor-ui/design-tokens/raws/primitive-color.light.json' with { type: 'json' }` (or whichever file).

## Where raws come from

Raws are generated from Figma Variables. Never edit `raws/*.json` by hand; the next extraction overwrites the change.

```bash
pnpm --filter @vapor-ui/design-tokens generate
```

The script reads `FIGMA_TOKEN` from the repo-root `.env`. The token needs the `file_variables:read` scope for Variables and `file_content:read` for the shadow effect styles. `src/inputs/figma-sources.ts` lists the files, collections, modes and name prefixes it reads. Each variable's CSS name comes from its Figma variable name by the rules in that file; `codeSyntax.WEB` is ignored. The script stops without writing when a variable name has a character outside `[A-Za-z0-9/_-]`, two variables claim the same name, an alias resolves to nothing, or a legacy alias loses its target.

`resolver.json` is not an extraction target and stays hand-maintained; it lists every other raws file.

After an extraction, run `pnpm --filter @vapor-ui/design-tokens generate:api` to refresh `src/generated/tokens.ts`.

## How emitters read raws

Emitters read only the raws plus `src/inputs/legacy-aliases.ts`, through one token model in `src/model/token-model.ts`. The legacy aliases keep the numbered semantic names (`--vapor-color-background-primary-100` …) that Figma no longer defines; they are removed in `@vapor-ui/core` 2.0, and design-tokens drops them in the same release. A color alias leaf can carry `"$extensions": { "io.goorm.vapor": { "opacity": 0.32 } }` to emit `color-mix(in oklch, var(--vapor-color-…) 32%, transparent)`.

`@vapor-ui/core` checks in `src/styles/themes.test.ts` that its theme CSS declares the same variable names as `@vapor-ui/design-tokens/css`.

## Version policy

This package follows semantic versioning. Removing or renaming an existing token is a major bump. Adding tokens or changing token values, colors included, is a minor. Emit fixes that keep every name and value are a patch.

`@vapor-ui/core` depends on this package at the exact version it was released with, because its `tailwind.css` imports this package's preset and new classes must not point at variables an older core does not declare. A design-tokens release therefore takes the same bump in core: whoever writes the changeset marks `@vapor-ui/core` with the same level.
