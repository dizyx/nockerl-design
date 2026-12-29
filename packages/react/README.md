# @dizyx/nockerl-react

The Nockerl design system as React components: token-pure, SSR-safe (each component
brings its own styles, so there is **zero consumer CSS/bundler config**), and
contract-checked (every component declares a `compose` contract; misuse warns in dev).

> Source of truth: **dizyx/nockerl-design**. Do not fork components into an app. Add or
> change them upstream and bump the version.

## Install

Public on npm. No registry configuration and no token:

```bash
npm install @dizyx/nockerl-react @dizyx/nockerl-tokens
```

`react` (>=19) is a peer dependency.

## Use

Import the tokens **once** at your app root (they define the `--color-*` / `--font-*` /
`--space-*` custom properties every component reads), then use components anywhere:

```tsx
import '@dizyx/nockerl-tokens/tokens.css';
import { NockerlButton, NockerlSurface } from '@dizyx/nockerl-react';

export function Example() {
  return (
    <NockerlSurface level={2}>
      <NockerlButton text="Save" variant="primary" onClick={() => {}} />
    </NockerlSurface>
  );
}
```

No stylesheet import from this package is required. Every component brings its styles along, and
React puts each sheet into the page once, however many of these components there are.

Every component and its parameters are at [design.nockerl.ai](https://design.nockerl.ai), and as
plain text in [llms.txt](https://design.nockerl.ai/llms.txt).

To change how a component looks, give it a class of your own and name both classes in your CSS.
That wins wherever the two sheets stand in the page:

```css
.my-card.nk-surface { background: var(--color-card-surface2); }
```

## With Tailwind 4

Import the tokens in your style sheet and not in a script, above Tailwind and in a layer of their own:

```css
@import "@dizyx/nockerl-tokens/tokens.css" layer(nockerl);
@import "tailwindcss";
```

Both have `--font-weight-semibold` and `--font-weight-bold`: 500 in our tokens, 600 and 700 in Tailwind. In the
layer, your own bold text is as bold as Tailwind says, as long as `dark` is on `<html>`. Our components don't use
the two, and they go from our tokens with 3.0.

## Load the brand fonts

The tokens name **Outfit** (`--font-family-sans`) and **Space Mono** (`--font-family-mono`),
but a token file cannot ship a typeface. If you don't load the fonts, every component
silently falls back to system fonts (off-brand, no error). Self-host with
[Fontsource](https://fontsource.org) and import once at your app entry:

```bash
npm install @fontsource/outfit @fontsource/space-mono
```

```ts
import '@fontsource/outfit/100.css';         // Outfit (sans)
import '@fontsource/outfit/200.css';
import '@fontsource/outfit/300.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/space-mono/400.css';     // Space Mono: code / mono
import '@fontsource/space-mono/700.css';
```

Nockerl draws in all five weights from 100 to 500. Without 100 and 200, large headings and the name beside a
logo are thicker than they should be.

Use `@fontsource/outfit` (family `Outfit`), **not** `@fontsource-variable/outfit` (whose
family is `Outfit Variable` and won't match the token). Any other Outfit / Space Mono
delivery works too, whether Google Fonts or a local `@font-face`, as long as the loaded
family names match.

Then give your page this font. Many components take it from the page around them, like the
words in a list, a tab or a card. Without this rule they are in the font of the system:

```css
body { font-family: var(--font-family-sans); font-weight: var(--font-weight-light); }
```

## Theming & dark mode

**Dark is the brand default.** The tokens define both themes; you choose which is active by a
class or attribute on a high ancestor (usually `<html>`):

```html
<html class="dark">        <!-- or: <html data-theme="dark"> -->
```

`tokens.css` scopes the dark values to `.dark` **and** `[data-theme='dark']`, so either works.
Light is the `:root` default and dark overrides it. Nothing switches until you set one of them.

Paint the page surface with the canvas token so the app isn't components-on-white:

```css
body { background: var(--color-canvas); color: var(--color-on-canvas); }
```

Follow the OS preference by reflecting it onto `<html>` once at startup:

```ts
const dark = matchMedia('(prefers-color-scheme: dark)');
const apply = () => document.documentElement.classList.toggle('dark', dark.matches);
apply();
dark.addEventListener('change', apply);
```

## What's in it

Everything from buttons and form fields to menus, dialogs, tables and toasts. The docs have
a page for almost every component, with a live example and its props.

## Developing against a checkout (local path)

Consuming the **published** package (registry install or a packed tarball) is the happy path
and needs nothing special. But if you point at a **local checkout** (`file:../nockerl-design/packages/react`,
`bun link` / `npm link`, a git submodule, or a monorepo), a production build can crash with:

```
TypeError: Cannot read properties of null (reading 'useId')
```

That's **two copies of React** in one bundle: the bundler resolves the library's `import 'react'`
by realpath, which walks into *this repo's* `node_modules`, while your app bundles its own
React. `vite dev` hides it (esbuild dedupes); `vite build` surfaces it. Fix it by forcing a
single React in your consumer config:

```ts title="vite.config.ts"
export default defineConfig({
  resolve: { dedupe: ['react', 'react-dom'] },
});
```

(`react`/`react-dom` are peer dependencies for exactly this reason. The component library must
use *your* React instance, not one of its own.)

---

MIT. The full text ships in this package as [`LICENSE`](./LICENSE). Some of the signs come from Lucide, Feather and
Google's Material Icons. Their licenses are in [`licenses`](./licenses), and
[`THIRD-PARTY.md`](https://github.com/dizyx/nockerl-design/blob/main/THIRD-PARTY.md) names each sign.
