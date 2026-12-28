---
'@vapor-ui/core': patch
---

Fix `Spinner` dropping a function `className`. `<Spinner className={() => 'x'} />` now applies `x`, like every other component.
