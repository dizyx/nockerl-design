# What comes from others

Nockerl Design is under the MIT license, see [LICENSE](LICENSE). Two fonts and some of the signs in it are not ours. They
keep the licenses of those who made them, and every package brings the license of what is in it.

## The fonts

Both are under the SIL Open Font License 1.1:

- **Outfit:** Copyright 2021 The Outfit Project Authors (https://github.com/Outfitio/Outfit-Fonts).
  [The whole license](Sources/NockerlDesign/Resources/Fonts/OFL-Outfit.txt)
- **Space Mono:** Copyright 2016 The Space Mono Project Authors (https://github.com/googlefonts/spacemono).
  [The whole license](Sources/NockerlDesign/Resources/Fonts/OFL-SpaceMono.txt)

## The signs

The names are the ones that the signs have there:

| From | License | In `@dizyx/nockerl-react` | In `design-components` |
| --- | --- | --- | --- |
| [Lucide](https://lucide.dev) 1.96.0 | [ISC, and MIT for what it has from Feather](packages/react/licenses/ISC-Lucide.txt) | `arrow-up`, `ban`, `bot`, `braces`, `brain`, `check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `chevrons-down-up`, `circle-alert`, `circle-check`, `circle-x`, `clock`, `code`, `cog`, `copy`, `cpu`, `external-link`, `git-branch`, `hand`, `info`, `layout-grid`, `mic`, `minus`, `plus`, `scissors`, `square`, `sun`, `triangle-alert`, `x` | `ban`, `bot`, `brain`, `check`, `chevron-down`, `chevrons-down-up`, `circle-alert`, `clock`, `cog`, `copy`, `cpu`, `git-branch`, `hand`, `scissors`, `square`, `triangle-alert`, `x` |
| [Feather](https://feathericons.com) 4.29.2 | [MIT](packages/react/licenses/MIT-Feather.txt) | `alert-triangle`, `file-text`, `folder`, `image`, `list`, `menu`, `moon`, `user` | |
| [Material Icons](https://github.com/google/material-design-icons) from Google | [Apache License 2.0](packages/react/licenses/Apache-Material-Icons.txt) | `send`, `star` | `content_copy`, `mic`, `schedule` |

We changed some of them: they are smaller, have rounder numbers, or miss a small line. All other signs are our own, and so
are the logos. The website has more signs from Lucide and Feather in its examples.

A new sign from one of these sets gets its name beside the drawing in the code, such as `Lucide: hand`, and in this table.
A test compares the two.

## Where the licenses are

- **npm:** `@dizyx/nockerl-react` has them in `licenses`. There is no font in our packages on npm.
- **Android:** `design-tokens` has those of the fonts in `META-INF/nockerl-design`, and `design-components` those of the
  signs. From there they get into your app.
- **Swift:** the texts stand beside the fonts, in the resources of the package. Its signs come from the system.
