### Android

- **A fork flies.** A session that has found two ideas gets a row for each of them in its panel, and one tap starts a session for each row. Every row then goes up into the pill and is the chip of its session from that moment on. `Modifier.nockerlPanelRow(id)` marks such a row, and `from` at a `NockerlSession` says which one it has come out of. The app gives the new sessions and takes `panel` away in one go. Without `from`, a session grows into the pill as before.
- **A `NockerlButton` takes something behind its words,** with `trailingContent`, as with `trailingIcon` on the web: a small arrow that says that a menu opens, for example. Long words make room for it.
