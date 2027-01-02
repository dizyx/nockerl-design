### Every platform

- **New: `NockerlCutCard`,** one card that is cut into parts by slanted lines. A closed part shows only its name and its sign, along the slant. A tap opens it in its place, and both turn straight and cyan. Below 980 of its own width the parts lie below each other, and from there on beside each other. It is for React and Android.
- **The names in `NockerlGroundChoice` lie along the slant** when the grounds lie below each other, and the chosen one turns straight. On React and Android.

### React

- **A quiet `NockerlSelect` at the end of a `NockerlListItem`** has its arrow in one line with the other controls there.

### Android

- **`NockerlCutCard` is the page itself:** it scrolls, with `contentPadding`, with `scrollState`, and with `above` for what scrolls away with it. Closed parts fill the rest of the screen. In something that scrolls already, it is as high as its parts need.
- **New: `NockerlListItem`,** a flat row for settings and lists: a sign, one or two lines of words, controls at its end, an arrow, a tone for what is dangerous, and a thin line between two of them. A screen reader says it as one, and the controls in it stay on their own.
