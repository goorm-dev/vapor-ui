---
'@vapor-ui/core': minor
---

Add `List` (`List.Root`, `List.Item`), a static list whose items are separated by dividers. It replaces `ListGroup` and `ListGroupItem` from `@goorm-dev/vapor-components`. `List.Root` renders a `<ul>` with `role="list"`, and `render={<ol />}` gives an ordered list. It has no visual props and no outer border, so wrap it in `Card.Root` for a boxed list.
