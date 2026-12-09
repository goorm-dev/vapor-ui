---
'@vapor-ui/core': patch
---

Lift the focus ring of every component that uses the `interaction()` mixin with `z-index: 1` while it has keyboard focus, so a later sibling with a surface no longer covers the ring. Nothing changes while an element is not focused.
