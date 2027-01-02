# Nockerl Design: Compose (Android)

The Kotlin/Jetpack-Compose side of the Nockerl design system, published to **Maven Central**.
Source of truth: **dizyx/nockerl-design**. Clients consume it as a versioned dependency and
never re-invent the tokens/theme.

## Modules

| Coordinate | What |
|---|---|
| `com.dizyx.nockerl:design-tokens` | The token + theme layer: `NockerlColors` + palettes, `ThemeMode` / `LocalNockerlColors`, `NockerlGround` / `LocalNockerlGround`, `NockerlTheme` (Activity-safe), `NockerlTypography` (**Outfit**, thin-forward), `NockerlShapes` (**card = 16**), and the "lit from above" material (`NockerlElevation`, `nockerlShadow`, `nockerlLitSurface`, `NockerlSurface`, `NockerlCard`). Two fonts are bundled in the library: Outfit for text, and Space Mono for code (`nockerlMono()` on any text style). |
| `com.dizyx.nockerl:design-components` | The component layer: buttons and controls (`NockerlButton`, `NockerlIconButton`, `NockerlChip`, `NockerlSegmented`, `NockerlSwitch`), inputs and form rows (`NockerlTextField`, `NockerlTextArea`, `NockerlSelect`, `NockerlCombobox`, `NockerlCheckbox`, `NockerlFormSection`, `NockerlSettingsRow`), the eight geometric grounds (`NockerlFacetedBackground`, `NockerlGroundChoice`, `LocalNockerlWaves`), what opens above the page (`NockerlBottomSheet`, `NockerlDialog`, `NockerlMenu`, `NockerlFileViewer`), rows (`NockerlListItemRow`), lists (`NockerlChanges`), trees (`NockerlTree`), navigation (`NockerlNavLine`, `NockerlProjectPage`, `NockerlSessionChipsBar`, `NockerlPageHead`, `NockerlTabs`, `NockerlNavSurface`), feedback (`NockerlBanner`, `NockerlCallout`, `NockerlToast`, `NockerlSpinner`, `NockerlStatusDot`), a chat (`NockerlMessage`, `NockerlSystemLine`, `NockerlCodeBlock`, `NockerlToolCard`, `NockerlThinking`, `NockerlKeyValue`, `NockerlDiff`, `NockerlSubagentCard`, `nockerlProseStyle` for text from a parser, `NockerlChatInput`, `NockerlApprovalContent`), and a recording (`NockerlRecordingHud`). Plus `Modifier.longPressPop`. This layer depends on `design-tokens`. |
| `:nockerl-design-gallery` *(never published)* | The maintained Showkase gallery + the Roborazzi golden rail (galleries live with the libraries). Every shipped component has a curated `@ShowkaseComposable` entry; the screenshot test renders each entry to a version-controlled golden PNG in dark + light (headless, no emulator). |

## The visual-regression rail (goldens)

Golden PNGs live at `nockerl-design-gallery/src/test/screenshots/gallery/<theme>/<slug>.png`.
Every gallery entry has one in dark and one in light, and some docs pages show them.

```bash
./gradlew :nockerl-design-gallery:verifyRoborazziDebug   # gate: FAIL on any pixel diff
./gradlew :nockerl-design-gallery:recordRoborazziDebug   # re-record after a DELIBERATE visual change, then commit the PNGs
```

Without an Android build on the own computer: push the branch. When the pictures are the reason why `Compose` fails there, it draws
them again and hands them out as the artifact `android-pictures`, with the same folders as `gallery/`.

Diff artifacts from a failed verify land under `build/outputs/roborazzi/compare/`, never the
tracked tree. The gallery module is dev tooling only: it may use `material-icons-extended`;
the published modules must not.

## Consuming it

Both artifacts are on **Maven Central**, so there is nothing to authenticate and no
repository to add beyond the one that almost every project already declares. No account,
no token.

### 1. Make sure Maven Central is in the repository list

```kotlin
// consumer settings.gradle.kts
dependencyResolutionManagement {
    repositories {
        google()
        mavenCentral()
    }
}
```

### 2. Depend on it

```kotlin
// consumer module build.gradle.kts
dependencies {
    implementation("com.dizyx.nockerl:design-tokens:2.22.0")
    implementation("com.dizyx.nockerl:design-components:2.22.0")   // optional: the component layer
}
```

The app needs **Kotlin 2.3** or newer. An older compiler cannot read the packages.

### 3. Theme the app

```kotlin
import com.dizyx.nockerl.design.tokens.NockerlGround
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode

setContent {
    NockerlTheme(mode = ThemeMode.DEFAULT, ground = NockerlGround.PLATES) {
        // The screens of the app: MaterialTheme is themed; LocalNockerlColors and LocalNockerlGround
        // are provided; Outfit is the type ramp; cards use the 16dp radius; text and icons without
        // a color of their own use onCanvas.
    }
}
```

Outfit and Space Mono ship inside the library (no font wiring needed). `NockerlTheme` is
**Activity-safe** (it no-ops the system-bar sync outside an Activity), so it works in
`@Preview` and non-Activity hosts.

### 4. Use the components

`design-components` builds on the theme. Call the components inside `NockerlTheme`:

```kotlin
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonVariant

NockerlButton(
    text = "Save",
    onClick = { save() },
    variant = NockerlButtonVariant.PRIMARY,
)
```

`NockerlIconButton` and `NockerlChip` follow the same pattern. All read the ambient
`LocalNockerlColors`, so they restyle with the active `ThemeMode` and never hardcode a value.
Every component and its parameters are at [design.nockerl.ai](https://design.nockerl.ai).

## Building / publishing (maintainers)

Compile-only verification runs on any machine with the Android SDK (no emulator needed):

```bash
cd packages/compose
./gradlew :nockerl-design-tokens:assembleRelease :nockerl-design-tokens:ktlintCheck
```

Publishing is **CI-only**, tag-driven, and hardened (version-from-tag must match the module's
`build.gradle.kts`; `ALREADY_PUBLISHED` is a failure). A `vX.Y.Z` git tag publishes this
Maven artifact **in lockstep** with the npm `@dizyx/nockerl-tokens` + `@dizyx/nockerl-react`
packages: one version line across the whole design system.

The token values are generated from the DTCG source (`bun run build` → `NockerlTokens.kt`);
the hand-written semantic layer assembles the palettes from those generated constants, so
there are **no hardcoded design values** in the module.

---

MIT, see the repo-root [`LICENSE`](../../LICENSE). The two fonts and some of the signs
come from others and have licenses of their own. Both packages bring the texts in `META-INF/nockerl-design`, and
[`THIRD-PARTY.md`](../../THIRD-PARTY.md) says what comes from whom.
