### Every platform

- **Session chips edge fades scale with remaining overflow:** `NockerlSessionChipsBar` on React and Android scales its start and end fades linearly with the scroll room behind them, so a few pixels of overflow no longer dim the trailing plus button.
- **`NockerlProjectPage` takes `defaultToolOpen`:** opens `tool` in the beginning also where it comes from below, as for an address that leads right to a tool.
- **The all-projects list keeps the open organization by `id`:** `NockerlNavGroup` accepts an optional `id` (defaulting to `name`), and `NockerlNavLine` tracks the open group by `id` so renaming it while open or sharing a name with another group keeps the selection.

### React

- **Form fields respect a caller `id`:** `NockerlTextArea`, `NockerlTextField`, and `NockerlCheckbox` keep the `id` passed by an app and wire the label, helper text, and error text to it.
- **`NockerlFacetedBackground` uses CSS size times `devicePixelRatio` when `devicePixelContentBoxSize` disagrees:** prevents half-resolution canvases in browsers with an emulated scale factor, without changing real displays or transformed boxes.

### Android

- **`NockerlSelect` and `NockerlCombobox` take `optionEnabled`:** disables options with dimmed ink, no press wash, disabled semantics, and keyboard skip, while still allowing a disabled option to be the chosen one.
- **`NockerlTextArea` and `NockerlSearchField` keep their accessible name in the Android accessibility tree:** `NockerlTextArea` exposes its label on a non-zero child inside the field even when `showLabel` is `false` and `placeholder` matches `label`, and `NockerlSearchField` binds `contentDescription` on its leading icon so TalkBack and UI Automator read it whether empty or filled.
