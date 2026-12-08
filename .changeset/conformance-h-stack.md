---
'@vapor-ui/core': patch
---

Fix `HStack` losing its row direction when `$css` is passed. `$css` now merges with the direction, and a `$css` `flexDirection` still overrides it.
