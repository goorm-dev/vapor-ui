---
'@vapor-ui/core': minor
---

feat(Skeleton): align with the legacy vapor-components Skeleton (VAPOR-436)

**The default `shape` is now `square` (8px) instead of `rounded`. To keep the previous pill shape, pass `shape="rounded"`.** Calls that omit `shape` change shape, for example in `edu-core`, `tokenhub` and `gem-site`.

- `shape="rounded"` now uses `--vapor-size-borderRadius-circle` instead of a hard-coded `9999px`, so it follows the radius factor.
- Skeleton renders `aria-hidden="true"` by default. Pass `aria-hidden={false}` to override it.
- `prefers-reduced-motion: reduce` now stops the `shimmer` and `pulse` animations. Before, the variant styles overrode it.
- The `shimmer` animation now takes `2s` instead of `1s`. The highlight crosses the whole width each cycle, so `1s` swept wide skeletons too fast.
- In forced colors mode (`forced-colors: active`), Skeleton paints `CanvasText` so it no longer disappears.
- Add three component color tokens and use them for the background and the shimmer gradient (`gradientFrom` → `gradientTo` → `gradientFrom`):
    - `--vapor-color-skeleton-background`: light `gray-100`, dark `gray-200`
    - `--vapor-color-skeleton-background-gradientFrom`: light `gray-100`, dark `gray-200`
    - `--vapor-color-skeleton-background-gradientTo`: light `gray-025`, dark `gray-500`
- Set width, height and animation speed with `$css` (`$css={{ width: '200px', height: '1.25rem', animationDuration: '1.2s' }}`). There are no `width`, `height` or `animationDuration` props. The deprecated `width`/`height` sprinkle props still compile, so migrate them to `$css`. `$css` values are injected as CSS variables: use unit strings (`'200px'`) or tokens (`'$500'`), not numbers (`200`).
