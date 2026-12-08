---
'@vapor-ui/core': patch
---

Fix `SegmentedControl.IndicatorPrimitive` dropping a function `style`. It now calls the function and merges the result with its position variables.
