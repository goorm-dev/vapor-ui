---
'@vapor-ui/core': patch
---

Fix text that uses `--vapor-typography-letterSpacing-000` (such as `Badge` and `Text typography="code1"`) inheriting its parent's letter spacing. The token now resolves to a zero length, so the text keeps zero letter spacing. The variable name is unchanged.
