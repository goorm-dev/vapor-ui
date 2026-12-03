---
'@vapor-ui/core': patch
'@vapor-ui/composites': patch
'@vapor-ui/icons': patch
---

Fix `Spinner` dropping a function `className`. `<Spinner className={() => 'x'} />` now applies `x`, like every other component.

Remove the `clsx` dependency from `@vapor-ui/core`, `@vapor-ui/composites`, and `@vapor-ui/icons`. Core joined only strings with it, and composites and icons did not import it.
