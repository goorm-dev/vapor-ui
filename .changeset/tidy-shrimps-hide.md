---
'@vapor-ui/core': minor
---

- sync Meter Value style with Figma: typography `subtitle1` → `body2`, color `foreground.secondary` → `foreground.hint`
- remove built-in top margins from `Meter.Track` (8px) and `Meter.Description` (6px). Core parts no longer assume a label row. When you compose core parts yourself, add the spacing back with `$css={{ marginTop: '$100' }}` on `Meter.Track` and `$css={{ marginTop: '$075' }}` on `Meter.Description`
