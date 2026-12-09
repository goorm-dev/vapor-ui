---
'@vapor-ui/core': minor
---

Add `TopBanner` (`TopBanner.Root`, `TopBanner.Icon`, `TopBanner.Label`, `TopBanner.Close`), a full-width notice strip for the top of a page. It replaces the `vapor-components` `TopBanner`. `TopBanner.Root` takes `colorPalette` (`primary`, `danger`, `contrast`) and keeps no open state, so render it conditionally. `TopBanner.Close` is an `IconButton` with a close icon and `aria-label="Close banner"` by default, and it closes with Enter and Space as well as a click.
