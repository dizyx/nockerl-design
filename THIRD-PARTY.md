# What comes from others

Nockerl Design is under the MIT license, see [LICENSE](LICENSE). Two fonts and some of the signs in it come from others.
They keep the licenses of those who made them, and every package brings the license of what is in it.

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
| [Lucide](https://lucide.dev) 1.96.0 | [ISC, and MIT for what it has from Feather](packages/react/licenses/ISC-Lucide.txt) | `alarm-clock`, `archive`, `arrow-down`, `arrow-left`, `arrow-right`, `arrow-up`, `ban`, `bot`, `braces`, `brain`, `check`, `check-check`, `chevron-down`, `chevron-left`, `chevron-right`, `chevron-up`, `chevrons-down-up`, `circle-check`, `circle-x`, `clock`, `code`, `cog`, `copy`, `corner-down-right`, `cpu`, `ellipsis`, `external-link`, `file`, `file-exclamation-point`, `file-question-mark`, `file-text`, `file-x`, `flag`, `git-branch`, `hand`, `image-off`, `inbox`, `info`, `layers`, `layout-grid`, `mic`, `minus`, `move`, `pencil`, `plus`, `refresh-cw`, `repeat`, `rotate-cw`, `scissors`, `search`, `square`, `sun`, `triangle-alert`, `undo-2`, `x`, `zap` | `alarm-clock`, `archive`, `arrow-down`, `arrow-left`, `arrow-right`, `ban`, `bot`, `brain`, `check`, `check-check`, `chevron-down`, `chevrons-down-up`, `circle-check`, `circle-x`, `clock`, `cog`, `copy`, `corner-down-right`, `cpu`, `ellipsis`, `external-link`, `file`, `file-exclamation-point`, `file-question-mark`, `file-text`, `file-x`, `flag`, `git-branch`, `hand`, `image-off`, `images`, `inbox`, `layers`, `layout-grid`, `maximize-2`, `mic`, `minimize-2`, `minus`, `move`, `pencil`, `plus`, `refresh-cw`, `repeat`, `rotate-cw`, `scissors`, `search`, `square`, `triangle-alert`, `undo-2`, `x`, `zap` |
| [Feather](https://feathericons.com) 4.29.2 | [MIT](packages/react/licenses/MIT-Feather.txt) | `alert-triangle`, `file-text`, `folder`, `image`, `list`, `menu`, `message-square`, `moon`, `user` | `folder`, `message-square` |
| [Material Icons](https://github.com/google/material-design-icons) from Google | [Apache License 2.0](packages/react/licenses/Apache-Material-Icons.txt) | `send`, `star` | `mic`, `schedule` |

Some of them are changed: they are smaller, have rounder numbers, or miss a small line. All other signs were made for
Nockerl Design, and so were the logos. The website has more signs from Lucide and Feather in its examples.

A new sign from one of these sets gets its name beside the drawing in the code, such as `Lucide: hand`, and in this table.
A test compares the two.

## The signs of languages

In the head of a code box, a small gray sign says which language it is. They come from [Simple Icons](https://simpleicons.org)
16.42.0, which is in the public domain (CC0 1.0), and have rounder numbers here. **The signs themselves belong to the projects
behind them,** and most of them are trademarks. They only say which language stands in a box, and none of those projects
stands behind Nockerl.

In `@dizyx/nockerl-react` and in `design-components`: `astro`, `bash`, `c`, `clojure`, `cpp`, `css`, `dart`, `docker`, `dotnet`, `elixir`, `erlang`, `fsharp`, `go`, `gradle`, `graphql`, `haskell`, `html`, `javascript`, `json`, `julia`, `kotlin`, `markdown`, `mdx`, `python`, `react`, `rust`, `scala`, `svelte`, `swift`, `toml`, `typescript`, `xml`, `yaml`.

Three of them ask for more:

- **Rust:** the logo is from the Rust Foundation, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The one here has
  one color and rounder numbers.
- **JavaScript:** [MIT](packages/react/licenses/MIT-JavaScript-Logo.txt), Copyright 2011 Christopher Williams.
- **Bash:** [MIT](packages/react/licenses/MIT-Bash-Logo.txt), Copyright 2016 ol' dirty bashnerds.

PHP, Ruby, R and Zig have none. Their logos may only be passed on under a license that the packages don't have.

## Where the licenses are

- **npm:** `@dizyx/nockerl-react` has them in `licenses`. There is no font in the packages on npm.
- **Android:** `design-tokens` has those of the fonts in `META-INF/nockerl-design`, and `design-components` those of the
  signs. From there they get into every app that uses it.
- **Swift:** the texts stand beside the fonts, in the resources of the package. Its signs come from the system.
