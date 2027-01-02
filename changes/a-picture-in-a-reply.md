### React

- **Pictures in `NockerlProse` are capped at 70 % of the window height** in `compact` and `comfortable` (never wider than the text, keeping explicit `width` attributes, stable while scrolling on a phone, uncapped in `page`).
- **New: `NockerlProsePicture`,** for Markdown `img`: centered on a line of its own with block spacing (without jumping from the left while loading), inline for small badges up to 32 px, left-aligned in table cells, plain inside a link and on a server, keeps native image context menus, and opens all pictures of the text in `NockerlPhotoViewer` without bundling the viewer into `NockerlProse`.

### Android

- **New: `NockerlProsePicture` and `NockerlProseStyle.pictureHeightShare`,** for a `Painter` in formatted text: 1 dp per point, capped at the text width and `pictureHeightShare` of the app window height (`0.7f` in `COMPACT` and `COMFORTABLE`, `null` in `PAGE`, following split-screen and unfolding), 180 dp high until its size is known, centered without widening a user message, and opens `NockerlPhotoViewer` out of its place on tap.
