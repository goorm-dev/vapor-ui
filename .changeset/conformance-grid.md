---
'@vapor-ui/core': patch
---

Fix `Grid.Root` and `Grid.Item` dropping a function `style`. They now call the function and merge the result with their grid variables.
