---
'@vapor-ui/core': patch
---

Fix `FloatingBar.PositionerPrimitive` ignoring a function `style`. It now calls the function and merges the result with its position styles.
