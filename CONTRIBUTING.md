# Contributing

Thanks for taking a look. This is a design system that generates three platform outputs
from one token source, so the most useful thing to understand before changing anything is
where a value is allowed to live.

## Setup

```bash
bun install
bun run build      # generate tokens for web, Compose, and Swift
bun run check      # typecheck + build + verify + the dash gate

git config core.hooksPath .githooks   # optional, catches dash problems before a commit
```

Bun is the runtime. There is no Node fallback.

## Two writing rules

Em dashes, en dashes, and their lookalikes are not allowed anywhere in this repository:
not in prose, not in code comments, not in string literals. `bun run check:dashes`
enforces it, and the same check runs in CI, so a pull request carrying one will not pass.

There is no ignore pragma, deliberately. When the gate stops a text, rewrite the sentence
rather than swapping in a hyphen: a colon introduces a definition or a list, a comma
carries a mild aside, parentheses subordinate a real interruption, a full stop splits two
welded thoughts, and deleting the clause is often the honest answer. A hyphen is right
only for a genuinely hyphenated compound.

The sole exemption is verbatim third-party legal text, which keeps its original wording.

The docs speak like a theory: they say what something is, and what happens then. So nobody in
them says "we" or "our", and they talk to nobody: "the app passes it", and not "you pass it".
That goes for every page, every README, the notes of a version, and the comments that
become the tables of the parameters. `scripts/theory.test.ts` finds what speaks of somebody.

## Where values live

Tokens are layered, and each layer may only reference the one below it:

| Layer | Holds | Example |
|-------|-------|---------|
| `tokens/core/` | raw primitives: the palette, the spacing scale | `cyan400: #0CC0DF` |
| `tokens/semantic/` | roles that reference core | `accentPrimary: {core.cyan400}` |
| platform output | generated, never edited by hand | `--color-accent-primary` |

**Components consume semantic tokens.** A component that hardcodes a hex, a pixel value,
or a font name will fail `bun run lint:tokens`. For a value that doesn't exist,
add the semantic token rather than inlining it.

Anything under `build/` is generated. Edit `tokens/`, run `bun run build`, and commit the
regenerated output.

## Making a change

**Changing a token value.** Edit the JSON in `tokens/`, run `bun run build`, and check
`bun run verify` still passes. That command re-reads the generated CSS, Kotlin, and Swift
and asserts every value matches its source token, so it will catch an emitter that drifted.

**Adding a component.** It needs to exist on the platforms it claims to support, consume
only semantic tokens, and come with a docs page under `site/src/content/docs/components/`
showing live examples and a props table. Props tables are extracted from the source, so
run `bun run props:extract` rather than writing them by hand.

**Changing a color in code.** Which word gets which color stands in `packages/react/src/codeRules.ts`.
Run `bun run code:rules` afterwards, which writes the same rules for Android. The place it is about
belongs into `code-examples.txt`, with the color of each letter below its line. Both platforms
have that file as their test, and the test prints the lines to copy.

**Writing an example in the docs.** Every example that imports a package from here is compiled in CI,
also one in a README. Write it for a reader: call `openSession()` without explaining it, and
leave out the imports of React's hooks, Compose and SwiftUI. Then give each made-up name a
stand-in, under the name of the page, in `stand-ins.tsx`, `stand-ins.kt` or `stand-ins.swift`
in `scripts/`. If one is missing, the check says which, and where it goes. A Swift example has
to work on the oldest supported Mac and iPhone. If it needs more, it says so in a comment,
such as "needs macOS 13 or iOS 16", or "only on macOS".

**Changing something visual.** Say so explicitly in the PR description. Visual changes
are the ones that ripple out to every consuming app. A check compares pictures of the web
components with approved ones and is red until somebody has looked at the new ones and approved them.
`pictures/README.md` says how.

## What CI checks

Everything below runs on every push, and all of it must pass:

- typecheck, lint, and unit tests
- `verify`, the token round-trip across all three platforms
- `lint:tokens`, no hardcoded design values in components
- `check:deps`, a small component never imports a larger one, and no two import each other. In the web
  package, the folder of a component says how large it is
- `check:docs`, a docs page only shows what the packages really have
- `check:examples`, every example in the docs compiles
- one version line, so all package manifests agree
- `check:marks`, every logo on every platform is the official one
- `pictures`, the web components look as approved, in both themes
- `check:links`, every link inside the docs site leads somewhere

Swift and Compose build and test in their own workflows.

## Pull requests

Keep them focused: one concern per PR. Describe what changed and why, and call out
anything visual. What an app gets from it, or has to change, stands in a file of its own in
[`changes/`](changes/README.md), and becomes the notes of the next version. For something large, open an issue first, so that its shape is
clear before anybody builds it.

## Versioning

All packages ship on one version line, following [semver](https://semver.org/): a renamed
or removed token is a major, added tokens are a minor, and a changed value is a patch.
