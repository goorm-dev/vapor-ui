---
'eslint-plugin-vapor': minor
---

add `vapor/no-deprecated-style-props` rule that reports the deprecated flat style props (`padding`, `gap`, `color`, ...) on Vapor UI components

The rule is enabled as `error` in the `flat` preset. **Projects that still pass flat style props to `@vapor-ui/core` components will fail lint after upgrading.** The rule only detects. It has no autofix and no suggestions, because color tokens and `paddingX` / `paddingY` do not map one-to-one to `$css`.

Move the styles to the `$css` prop, or use `colorPalette` for theme colors on `Button`, `IconButton`, `Badge`, and `Callout.Root`. To report it as a warning or turn it off, override the severity after the preset:

```js
export default defineConfig([
    vapor.configs.flat,
    { rules: { 'vapor/no-deprecated-style-props': 'warn' } }, // or 'off'
]);
```
