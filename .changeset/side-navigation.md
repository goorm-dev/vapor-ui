---
'@vapor-ui/core': minor
---

Add the `SideNavigation` compound component for sidebar menus, replacing `SideNav` from `@goorm-dev/vapor-components`. `Link` points to a top-level page, and `Group` with `Trigger` and `Panel` opens a list of `SubLink` pages. `Link` and `SubLink` take `current` and `disabled`, and `Label` cuts a long name to one line. Each group opens and closes on its own with `open`, `defaultOpen`, and `onOpenChange`. An action button goes in `Item` next to the link.
