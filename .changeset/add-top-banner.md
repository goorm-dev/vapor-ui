---
'@vapor-ui/core': minor
---

Add `TopBanner` (`TopBanner.Root`, `TopBanner.Icon`, `TopBanner.Close`), a full-width notice strip for the top of a page. `TopBanner.Root` sets the colors and padding and leaves the layout of its content to you. `TopBanner.Icon` is one line of text tall, so an icon next to a multi-line message lines up with its first line. It replaces the `vapor-components` `TopBanner`. `TopBanner.Root` takes `colorPalette` (`primary`, `danger`, `contrast`) and keeps no open state, so render it conditionally. `TopBanner.Close` is an `IconButton` with a close icon and `aria-label="Close banner"` by default, and it closes with Enter and Space as well as a click.
