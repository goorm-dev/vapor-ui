---
'@vapor-ui/core': minor
---

Align token names with the Figma Foundation codeSyntax (VAPOR-373).

- Add `--vapor-color-progressBar-indicator-background`, `-background-error`, `-background-gradientFrom`, `-background-gradientTo`. The lowercase `--vapor-color-progressbar-indicator-*` names are deprecated aliases that resolve to the new tokens; override the new names instead.
- Add `--vapor-color-background-canvas-backdrop` (`vars.color.background['canvas-backdrop']`, sprinkle `bg-canvas-backdrop`). `--vapor-color-background-canvas-dim`, `vars.color.background['canvas-dim']` and the `bg-canvas-dim` sprinkle are deprecated aliases; Dialog, AlertDialog and Sheet overlays now read `canvas-backdrop`, so override that name instead.
- Add `--vapor-size-dimension-350` (28px), `--vapor-size-borderRadius-circle` (999px), `--vapor-color-link-foreground-accent` (blue-700) and `--vapor-color-link-foreground-default` (gray-500).
