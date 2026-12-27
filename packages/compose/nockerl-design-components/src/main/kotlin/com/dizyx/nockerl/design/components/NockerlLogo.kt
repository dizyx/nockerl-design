package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.NockerlDarkColors
import com.dizyx.nockerl.design.tokens.NockerlLightColors

/**
 * The **Nockerl logo**: three overlapping peaks on a cyan line. The peaks have three
 * different grays, and that is what gives them depth. One flat color would be wrong.
 *
 * It follows the theme of the app: light peaks in the dark theme, dark ones in the light
 * theme, and the line in `accentPrimary`. On a surface that keeps its color in both
 * themes, pass a [tone]. The line then has the cyan that belongs to it.
 *
 * Beside a word use [NockerlLockup], and for one of our products [NockerlProductMark].
 *
 * @param modifier outer modifier.
 * @param size the height. The width follows, at 9 to 7.
 * @param tone force the colors for a dark or a light surface, or `null` (default) to
 *   follow the theme.
 * @param contentDescription the a11y name, or `null` when a word beside it already names
 *   it (then the logo is decoration).
 */
@Composable
fun NockerlLogo(
    modifier: Modifier = Modifier,
    size: Dp = 24.dp,
    tone: NockerlLogoTone? = null,
    contentDescription: String? = "Nockerl",
) {
    Mark(
        drawing = MarkDrawings.logo,
        height = size,
        tone = tone,
        contentDescription = contentDescription,
        modifier = modifier,
    )
}

/** The colors of a logo, named by the surface it stands ON. */
enum class NockerlLogoTone {
    /** For a DARK surface: LIGHT ink. */
    ON_DARK,

    /** For a LIGHT surface: DARK ink. */
    ON_LIGHT,
    ;

    /** The three peak shades (left, center, right). The one in the center is the ink of a product's sign, too. */
    fun ink(): Triple<Color, Color, Color> =
        when (this) {
            ON_DARK -> MarkDrawings.inkOnDark
            ON_LIGHT -> MarkDrawings.inkOnLight
        }

    /** The cyan of the theme that has such a surface. */
    internal val cyan: Color
        get() =
            when (this) {
                ON_DARK -> NockerlDarkColors.accentPrimary
                ON_LIGHT -> NockerlLightColors.accentPrimary
            }

    /** The text color of that theme, for the words beside a logo. */
    internal val text: Color
        get() =
            when (this) {
                ON_DARK -> NockerlDarkColors.onCanvas
                ON_LIGHT -> NockerlLightColors.onCanvas
            }
}
