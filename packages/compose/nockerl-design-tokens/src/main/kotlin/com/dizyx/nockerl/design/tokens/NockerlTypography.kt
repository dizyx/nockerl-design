// Hand-written semantic type layer for the Compose tokens package.
// This is NOT generated. It binds the generated NockerlType ramp (NockerlTokens.kt)
// to a Material 3 Typography backed by the bundled Outfit variable font, and has Space Mono for code.

package com.dizyx.nockerl.design.tokens

import androidx.compose.material3.Typography
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontSynthesis
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle

/**
 * Outfit: the ratified Nockerl typeface.
 *
 * A single variable font ([R.font.nockerl_outfit_variable]) exposed as one [Font] per weight
 * actually used by the thin-forward ramp, driven through Compose variable-font support
 * ([FontVariation.weight]). Space Grotesk (the apps' legacy face) is intentionally NOT ported.
 */
@OptIn(ExperimentalTextApi::class)
private val Outfit =
    FontFamily(
        Font(
            R.font.nockerl_outfit_variable,
            weight = FontWeight.Thin,
            variationSettings = FontVariation.Settings(FontVariation.weight(100)),
        ),
        Font(
            R.font.nockerl_outfit_variable,
            weight = FontWeight.ExtraLight,
            variationSettings = FontVariation.Settings(FontVariation.weight(200)),
        ),
        Font(
            R.font.nockerl_outfit_variable,
            weight = FontWeight.Light,
            variationSettings = FontVariation.Settings(FontVariation.weight(300)),
        ),
        Font(
            R.font.nockerl_outfit_variable,
            weight = FontWeight.Normal,
            variationSettings = FontVariation.Settings(FontVariation.weight(400)),
        ),
        Font(
            R.font.nockerl_outfit_variable,
            weight = FontWeight.Medium,
            variationSettings = FontVariation.Settings(FontVariation.weight(500)),
        ),
    )

/**
 * **Space Mono**, for code, commands, ticket numbers, model names and other technical words, and
 * where digits have to stand below each other. It has one weight and an italic of its own.
 *
 * For a whole text, use [nockerlMono] with a style. This is for a few words inside of another text.
 */
val NockerlMono: FontFamily =
    FontFamily(
        Font(R.font.nockerl_space_mono_regular),
        Font(R.font.nockerl_space_mono_italic, style = FontStyle.Italic),
    )

/**
 * The same size, line height and color in [NockerlMono]:
 * `MaterialTheme.typography.bodySmall.nockerlMono()`.
 *
 * Its letters reach higher and lower than those of Outfit, often further than the line height. Compose
 * would make the first and the last line higher for them, and every row with such a text would grow.
 * Here each line has exactly the line height, as on the web. Only the room above and below the letters
 * gets smaller, not the letters.
 */
fun TextStyle.nockerlMono(): TextStyle {
    val reachesFurther = lineHeight.value < fontSize.value * MONO_LINE
    return copy(
        fontFamily = NockerlMono,
        fontWeight = FontWeight.Normal,
        fontSynthesis = FontSynthesis.Style,
        lineHeightStyle =
            LineHeightStyle(
                alignment = LineHeightStyle.Alignment.Center,
                // Both only takes away what the letters have too much, and None adds what they lack.
                trim = if (reachesFurther) LineHeightStyle.Trim.Both else LineHeightStyle.Trim.None,
                mode = LineHeightStyle.Mode.Tight,
            ),
    )
}

/** How high Space Mono is by nature, for letters of size 1. */
private const val MONO_LINE = 1.481f

/**
 * Builds a Material 3 [TextStyle] for one role from a generated [NockerlTextStyle], so the ramp
 * (weight + size + line-height) is single-sourced from [NockerlType]. Nothing is hardcoded here.
 *
 * Our boldest weight is 500. Whoever asks for a bolder one gets that. Android would draw the letters twice,
 * a little beside each other, and call that bold. It may only slant them, because Outfit has no italic.
 */
private fun role(s: NockerlTextStyle): TextStyle =
    TextStyle(
        fontFamily = Outfit,
        fontWeight = FontWeight(s.fontWeight),
        fontSynthesis = FontSynthesis.Style,
        fontSize = s.fontSize,
        lineHeight = s.lineHeight,
    )

/**
 * Material 3 [Typography] for Nockerl on Compose.
 *
 * The thin-forward type system on the **Outfit** typeface (ratified): weight ramps
 * *down* as size goes *up* (a display is the thinnest thing on the page), and **500 (medium) is
 * the hard bold cap**, so the system never sets type heavier than 500.
 *
 * Every role is assembled from the matching [NockerlType] entry via [role], so the family, weight,
 * size, and line-height all flow from the generated tokens (NockerlTokens.kt). There are no
 * hardcoded weights or sizes in this file.
 */
val NockerlTypography: Typography =
    Typography(
        displayLarge = role(NockerlType.displayLarge),
        displayMedium = role(NockerlType.displayMedium),
        displaySmall = role(NockerlType.displaySmall),
        headlineLarge = role(NockerlType.headlineLarge),
        headlineMedium = role(NockerlType.headlineMedium),
        headlineSmall = role(NockerlType.headlineSmall),
        titleLarge = role(NockerlType.titleLarge),
        titleMedium = role(NockerlType.titleMedium),
        titleSmall = role(NockerlType.titleSmall),
        bodyLarge = role(NockerlType.bodyLarge),
        bodyMedium = role(NockerlType.bodyMedium),
        bodySmall = role(NockerlType.bodySmall),
        labelLarge = role(NockerlType.labelLarge),
        labelMedium = role(NockerlType.labelMedium),
        labelSmall = role(NockerlType.labelSmall),
    )

/**
 * The section **eyebrow** role (v1.18.0), the ONE shared uppercase-overline style: Outfit /
 * 12sp / **500** / 16sp line-height (the generated [NockerlType.eyebrow]). This is NOT a Material 3
 * [Typography] slot, so it is exposed as a standalone [TextStyle] (assembled via the same [role]
 * helper, so family/weight/size/line-height still flow from the generated tokens, with nothing
 * hardcoded). Consumers apply the `.uppercase()` + the surface-appropriate muted ink at the call
 * site (see [com.dizyx.nockerl.design.components.NockerlFormSection]).
 */
val NockerlEyebrow: TextStyle = role(NockerlType.eyebrow)
