---
title: Composites
description: '@vapor-ui/composites 패키지의 릴리즈 노트입니다.'
---

# @vapor-ui/composites

## 1.0.0

### Etc.

- Declare explicit subpath exports (`.`, `./alert-dialog`, `./dialog`, `./menu`) instead of a `./*` wildcard, and add `"type": "module"` and `engines.node`. Add `'use client'` to `AlertDialog` and `Menu` so they can be imported from a server component without breaking. ([#922](https://github.com/goorm-dev/vapor-ui/pull/922)) - Thanks [@MaxLee-dev](https://github.com/MaxLee-dev)!

### Updated Dependencies

- @vapor-ui/core@1.8.0

## 0.1.1

### Updated Dependencies

- @vapor-ui/core@1.7.1
- @vapor-ui/icons@1.3.3

## 0.1.0

### Alert Dialog

- add new `AlertDialog` composites ([#725](https://github.com/goorm-dev/vapor-ui/pull/725)) - Thanks [@noahchoii](https://github.com/noahchoii)!

### Dialog

- add new `Dialog` component ([#686](https://github.com/goorm-dev/vapor-ui/pull/686)) - Thanks [@noahchoii](https://github.com/noahchoii)!

### Menu

- add new `Menu` composites ([#728](https://github.com/goorm-dev/vapor-ui/pull/728)) - Thanks [@noahchoii](https://github.com/noahchoii)!

### Updated Dependencies

- @vapor-ui/core@1.7.0
- @vapor-ui/icons@1.3.2
