---
'@vapor-ui/core': minor
---

Add the `--vapor-color-interaction-border-focus` and `--vapor-color-interaction-border-focusInverse` color tokens. The shared focus ring now reads `interaction-border-focus`, which keeps its old color (gray-900). `TopBanner` with `colorPalette="contrast"` sets it to `interaction-border-focusInverse` (gray-050), so focus rings inside the dark banner stay visible.
