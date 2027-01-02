### Every platform

- **New: `NockerlCutCard`,** a card cut into parts by 3-degree slanted lines whose parts open in place, turning the name and sign straight in cyan. Stacked below 980 of its own width, side by side from 980 on, with lazy mounting of closed content and shared slanted-strip geometry on React and Android.
- **Tilted names in stacked `NockerlGroundChoice`:** when the ground strips stack below each other, closed strip names follow the slanted line and the chosen name turns straight, on React and Android.

### React

- **Flush quiet `NockerlSelect` in `NockerlListItem`:** a quiet select at the end of a row lines its arrow up with other trailing controls without an extra 8 px inset.

### Android

- **New: `NockerlCutCard` owns its scrolling page,** with `contentPadding`, `above`, and `scrollState`, filling the remaining viewport on the first frame when bounded and falling back to its natural height inside an already-scrolling parent.
- **New: `NockerlListItem`,** a flat row for settings and action lists with leading icon, primary and secondary text, trailing controls, navigation chevron, danger tone, hairline dividers, 56 dp minimum height, and TalkBack row merging with independent trailing controls.
