### Every platform

- **The row of sessions fades only as far as something stands behind its edge,** on React and Android. So a row that is a few pixels too long no longer covers its plus.
- **`NockerlProjectPage` has `defaultToolOpen`,** on React and Android: it opens `tool` in the beginning also where that comes from below, as for an address that leads right to a tool.
- **A `NockerlNavGroup` can have an `id`,** on React and Android. With it, the list of all projects stays at the same organization when that gets another name, and two of them can have the same one. `onEditGroup` calls with that `id`, and with the name where there is none.

### React

- **The `id` of an app counts** in `NockerlTextArea`, `NockerlTextField` and `NockerlCheckbox`. Before, the label and the words below the field pointed to another one.
- **`NockerlFacetedBackground` is sharp in a browser that only pretends to be a phone,** as in tests with a scale of 2. On a real screen nothing changes.

### Android

- **`NockerlSelect` and `NockerlCombobox` have `optionEnabled`,** for an option that nobody can choose right now. It is gray, the keys go past it, and a screen reader says so. What is chosen already can be one of these.
- **`NockerlTextArea` and `NockerlSearchField` say their name to a screen reader,** also when the placeholder says the same.
