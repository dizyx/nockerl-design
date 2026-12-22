# Changelog

What changed in each version, for somebody upgrading. Every platform shares one version number, so each entry says which platforms it affects. The same notes are on the [Releases page](https://github.com/dizyx/nockerl-design/releases).

## 2.2.1

Three fixes. Nothing to change in your code.

### React

- The option rows of `NockerlSelect` now hydrate when they are rendered on a server. Before, React discarded the server markup for the whole tree and rebuilt it in the browser, with error #418 in the console. The same goes for `NockerlListboxOption` used on its own.
- `NockerlFacetedBackground` follows the system's reduced motion setting by itself, also when it changes while the page is open. You no longer have to pass `reduced` for that. `reduced` can still stop the motion for everybody, but `reduced={false}` no longer overrides somebody who asked for less motion.

### Swift

- On macOS, `NockerlInfoTip` no longer takes a window's first focus. When it was the first control, the window opened with a focus ring around its small icon. You can still reach it with the keyboard like any other button.

### Android

- No code changes.

## 2.2.0

Released 2026-08-06. New in the Swift package. Nothing to change in your code.

### Swift

- The product marks ship with the package. `NockerlProductMark(.nockerl)` is a ready-made view, and `NockerlProduct.nockerl.image` is the plain image. Both follow light and dark mode.
- `NockerlRecordingHUD` and `NockerlLockup` accept a `mark:`, so you can show your own mark instead of the Nockerl one. Existing calls compile unchanged.
- The marks load in apps built with Xcode or `xcodebuild`. They are missing after a plain `swift build`, which does not compile asset catalogs.

### React and Android

- No code changes.

## 2.1.1

Released 2026-08-05. A fix for the React package.

### React

- Node can import `@dizyx/nockerl-react`. In 2.1.0 it could not, so server rendering in Astro and Next.js, tests in Vitest and Jest, and plain Node scripts all failed. Bundlers and Bun were not affected.

### Android

- There is no 2.1.1 on Maven Central. It has no code changes for Android, so go from 2.1.0 straight to 2.2.0.

### Swift

- No code changes.

## 2.1.0

Released 2026-08-05. The packages are on npm and Maven Central, so installing them no longer needs a GitHub token.

### What you have to do

- **React and web tokens:** remove the `@dizyx:registry=https://npm.pkg.github.com` line and its token from your `.npmrc`. While that line is there, npm keeps looking in the old registry, which does not have this version.
- **Android:** remove the GitHub Packages repository and its credentials from `settings.gradle.kts`, and keep `mavenCentral()`. The coordinates are the same.

### React

- New components: `NockerlCallout` and `NockerlBanner`.
- Selected and pressed states are drawn as a cyan outline instead of a tinted fill. This applies to list rows, select options, table and tree rows, radio cards, navigation items, the segmented control, buttons and icon buttons. No API changed, but they look different.
- Hovering a navigation item shows a gray outline instead of a fill.

### Tokens, Android and Swift

- No token values changed, and there are no code changes for Android or Swift.

## 2.0.0

Released 2026-08-02. The first version in this public repository.

It is not on npm or Maven Central. React and Android start at 2.1.0. Swift Package Manager installs from the git tag, so 2.0.0 works there.
