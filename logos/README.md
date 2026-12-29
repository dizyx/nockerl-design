# Logos

Every logo is drawn in `app-icons/`, and nowhere else. Everything in this repository that shows one is
made from these files: the components, the favicons, the icon sets, and the images for a README or a
slide. So a change to a drawing reaches all of them at once.

## The drawings

| Product | Its sign | On a light surface | On a dark surface |
|---------|----------|--------------------|-------------------|
| Nockerl | three peaks on a line | `app-icons/nockerl.svg` | `app-icons/nockerl-on-dark.svg` |
| Nockerl Voice | a microphone | `app-icons/voice.svg` | `app-icons/voice-on-dark.svg` |
| Nockerl CtxMS | a document | `app-icons/ctxms.svg` | `app-icons/ctxms-on-dark.svg` |
| Nockerl Security | a padlock | `app-icons/security.svg` | `app-icons/security-on-dark.svg` |
| Nockerl Design | a palette | `app-icons/design.svg` | `app-icons/design-on-dark.svg` |

- **The logo of Nockerl** is three gray peaks on a cyan line. The three grays give it its depth, so it
  is never one flat color, and the line is part of it.
- **Every product has a sign of its own:** a drawing in one color, with one cyan line around it. It
  stands in front of the name of the product, where the peaks stand in front of "Nockerl".

The colors are the ones of the tokens:

| Part | Token on a light surface | Token on a dark surface |
|------|--------------------------|-------------------------|
| left peak | `color.core.logo.ink` | `color.core.logo.inverse` |
| center peak, and the drawing of every sign | `color.core.logo.inkHi` | `color.core.logo.inverseHi` |
| right peak | `color.core.logo.inkLo` | `color.core.logo.inverseLo` |
| every line | `color.accent.primary` in the light theme | `color.accent.primary` in the dark theme |

## Using one

In an app, take the components. They follow the theme, and a lockup finds the sign of a product by
itself: `NockerlLogo`, `NockerlProductMark` and `NockerlLockup`.

Everywhere else, take a file from here:

| | On a light surface | On a dark surface |
|--|--------------------|-------------------|
| "Nockerl" with its logo | `lockups/nockerl.svg` | `lockups/nockerl-on-dark.svg` |
| A product with its sign, such as "Nockerl Voice" | `lockups/voice.svg` | `lockups/voice-on-dark.svg` |
| The logo alone, as it stands beside text | `nockerl-mark.svg` | `nockerl-mark-on-dark.svg` |

The words are drawings in these files, so they look right without the font. Pick the file by the surface
below it, and don't change its colors. Leave half its height free on every side, and don't go below 16
pixels, because the three grays can't be told apart there.

A README on GitHub can follow the theme of the reader:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logos/lockups/design-on-dark.svg">
  <img alt="Nockerl Design" src="logos/lockups/design.svg" height="64">
</picture>
```

## Changing one

1. Change both files of the drawing in `app-icons/`. Apart from the colors they have to be the same.
2. Run `python3 scripts/crop-icons.py --write` when its outline has changed. It fits the box to the
   drawing again.
3. Run `bun run marks`. It makes everything else, and needs `rsvg-convert` and Pillow.
4. Commit all of it.

Every pull request runs `bun run check:marks`. It makes each file again and fails when one of them
stayed behind, was changed by hand, or has a color that is no longer the one of the token.

| What is made from the drawings | Where |
|--------------------------------|-------|
| The logo beside text | `nockerl-mark.svg`, `nockerl-mark-on-dark.svg` |
| Every name beside its sign | `lockups/` |
| Web icons at 16, 32, 48 and 180 pixels, and an SVG that follows light and dark | `favicons/` |
| macOS icon sets, both scales of every size, with `Contents.json` | `app-icons/<product>.appiconset/` |
| React components | `packages/react/src/marks.ts` |
| Swift components | `Sources/NockerlDesign/NockerlLogoDrawing.swift` and `Sources/NockerlDesign/Resources/Marks.xcassets` |
| Android components | `MarkDrawings.kt` in `packages/compose/nockerl-design-components` |
| The icons of the docs | `site/src/icons/`, and once more in `site/public/` for whoever asks for one at its fixed address |

### The macOS icon sets

macOS does not mask app icons the way iOS does, so the rounded plate and Apple's margin are drawn into
the artwork itself. Every size is rendered from the vector rather than resampled from one large PNG, so
the small sizes stay crisp.

A macOS app consumes its set by copying the directory into its asset catalog and pointing
`ASSETCATALOG_COMPILER_APPICON_NAME` at it.

## Adding a product

Draw its two files, add its name to `PRODUCTS` in `scripts/marks.ts` and to `NockerlProduct` in Swift
and Kotlin, and run `bun run marks`.

The cyan line is a true offset of the drawing and no scaled copy of it. So corners push outward,
narrow notches fill in, and one line goes around all parts. Keep the parts close together, and look at
the result at 16 pixels before it counts as done.
