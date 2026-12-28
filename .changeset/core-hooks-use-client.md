---
'@vapor-ui/core': patch
---

Add `'use client'` to internal hooks that call React client APIs (`useVaporId`, `useForcedRerendering`, `useOpenChangeComplete`, `useResizeNotifier`), so the directive survives in the built output.
