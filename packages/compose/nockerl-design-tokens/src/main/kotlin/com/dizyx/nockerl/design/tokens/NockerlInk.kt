package com.dizyx.nockerl.design.tokens

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.luminance

/**
 * The color for words or a sign on a full [fill], like the ones on a button. For small words in a tone there is
 * [softInk].
 *
 * On our cyan that is [NockerlColors.onAccent]: dark in the dark theme, and white in the light one. The colors
 * `accentPrimary`, `statusInfo` and `engineCloud` are all this cyan, so the color decides here and not its name. On any
 * other fill it is nearly white or nearly black, by how light the fill is.
 *
 * @param fill the fill as it is painted. A control that is off passes its dimmed one: that is no cyan any more but a
 *   dark teal, and dark words would vanish on it.
 */
fun NockerlColors.inkOn(fill: Color): Color =
    when {
        fill == accentPrimary -> onAccent
        fill.luminance() > 0.55f -> Color(0xFF1A1A1A)
        else -> Color(0xFFF7F7F7)
    }

/**
 * The color for small words in a [tone], on a card or on a soft ground of that tone, like the ones of a soft badge: half
 * the tone, and half the color of the other words there. A pure tone is hard to read: red has a contrast of 2.9, and a
 * text needs 4.5. The soft ground itself and a dot keep the pure tone.
 *
 * All of our tones reach 4.5 like that. A color that somebody has chosen for a label usually gets between 4 and 8. A very
 * pale one in the light theme, or a very dark one in the dark theme, gets about 3.
 *
 * @param on the color of the other words, where the surface is no card.
 */
fun NockerlColors.softInk(
    tone: Color,
    on: Color = onCard,
): Color =
    // The two are mixed in sRGB, as on the web. Compose's `lerp` would mix them in another way.
    tone.copy(alpha = 0.5f).compositeOver(on)
