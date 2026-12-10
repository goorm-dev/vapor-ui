---
'@vapor-ui/composites': patch
---

Declare explicit subpath exports (`.`, `./alert-dialog`, `./dialog`, `./menu`) instead of a `./*` wildcard, and add `"type": "module"` and `engines.node`. Add `'use client'` to `AlertDialog` and `Menu` so they can be imported from a server component without breaking.
