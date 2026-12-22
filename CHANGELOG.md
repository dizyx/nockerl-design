# Changelog

Every artifact in this project ships on one version line. The npm packages
(`@dizyx/nockerl-tokens`, `@dizyx/nockerl-react`), the Maven Central artifacts
(`com.dizyx.nockerl:design-tokens`, `com.dizyx.nockerl:design-components`) and the Swift
package all carry the same version, so a single entry below covers all of them unless it
says otherwise.

Each section is published as a GitHub Release when its tag is pushed, so you can read these
notes from the Releases page as well as here.

Patch and minor versions are drop in. A major version signals a rename or a changed token
value you should look at before upgrading.

## 2.2.1

Not yet released.

A patch release with no API changes. Upgrading is drop in and nothing is required of you.

**Fixed**

- `NockerlSelect` rendered on a server no longer breaks hydration. The option rows produced
  different markup on the server and on the client, so a server-rendered page using the
  component logged a hydration mismatch and could discard the list on the first client
  render. If you render with Astro, Next.js or any other server-side setup, this is the fix
  worth upgrading for.
- `NockerlInfoTip` no longer takes the initial focus when a window opens. Opening a view that
  contained an info tip moved focus into the tip rather than leaving it where the user
  expected, which also meant a screen reader announced the tip before the content it belongs
  to.

**Documentation**

- The component pages now state what actually ships on each platform rather than implying
  parity, and the Kotlin and Swift tabs say plainly what they are showing.
- Android consumers are pointed at Maven Central rather than at a setup that needed a token.

## 2.2.0

Released 2026-08-06.

**Added**

- The product marks ship inside the Swift package, as an asset catalog. Swift consumers no
  longer have to vendor the artwork separately to render a lockup or a HUD.
- The leading mark in the HUD and the brand lockup is substitutable, so a product can supply
  its own mark instead of the default.

**Changed**

- Maven Central releases now happen from the tag, with no manual step in the portal. This
  does not change the artifacts, but it does mean an Android release lands at the same time
  as the npm one rather than whenever somebody finished the upload.

## 2.1.1

Released 2026-08-05. **npm only.** The Maven Central artifacts were unchanged, so there is
no 2.1.1 there; Android consumers go from 2.1.0 to 2.2.0.

**Fixed**

- `@dizyx/nockerl-react` can be loaded by Node, not only by Bun. The published package
  failed to import under Node, which broke any consumer whose build or test runner is Node
  based, including server-side rendering, Jest and most Next.js setups. If you tried
  `@dizyx/nockerl-react` at 2.1.0 and it would not import, this is why, and this release
  fixes it. The packaged tarballs are now imported under Node as part of the release, so it
  cannot regress silently.

## 2.1.0

Released 2026-08-05. The first version published to a public registry: before this, the
version line existed but nothing was downloadable.

**Added**

- `@dizyx/nockerl-tokens` and `@dizyx/nockerl-react` published to npm, with provenance
  attested to the source commit.
- `com.dizyx.nockerl:design-tokens` and `com.dizyx.nockerl:design-components` published to
  Maven Central.
- Callout and banner components.
- Platform icon ladders, and a corrected application icon set that is full bleed and centred.

**Changed**

- Selected states are drawn with an outline rather than a fill. If you relied on the previous
  selection fill, selected rows, tabs and navigation items will look different after
  upgrading. Nothing is renamed and no API changed, so this needs no code change, but it is a
  visible difference and the one thing in this release worth looking at.

## 2.0.0

Tagged 2026-08-02. **Never published to a registry.** The tag exists and the version line was
set, but no npm or Maven Central artifact was ever released at 2.0.0, so there is nothing to
upgrade from. The first installable version is 2.1.0.
