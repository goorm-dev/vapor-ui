---
'@vapor-ui/core': patch
---

Fix `Textarea` dropping `Field.Control` when `render` is passed. `render` now replaces only the underlying `<textarea>`, so `onValueChange` and `Field` integration keep working.
