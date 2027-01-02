package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp

/*
 * A page that scrolls through below its filter: its cards come so close to the pill that their words stand beside its
 * own. So the page gets fainter as it goes towards the pill, whole again above it, and whole at its end, where nothing is
 * behind the pill any more. The ground behind the page stays as it is, and so do the pill and its card.
 */

/** From so far above the pill on, the page is whole again. */
private val FADE_ABOVE = 82.dp

/**
 * The fading of the page below a filter, as a modifier on the box that holds only the page.
 *
 * @param around how much of the page the pill and the system need below it, in pixels.
 * @param page what scrolls the page. Without it, or when the end of the page is not in view, the page counts as long.
 */
internal fun Modifier.filterFade(
    motion: FilterMotion,
    around: FilterAround,
    page: ScrollableState?,
): Modifier =
    graphicsLayer {
        compositingStrategy =
            if (strength(motion, around, page) > 0f) CompositingStrategy.Offscreen else CompositingStrategy.Auto
    }.drawWithContent {
        drawContent()
        val fade = strength(motion, around, page)
        if (fade <= 0f) return@drawWithContent
        val whole = size.height - around.high - FADE_ABOVE.toPx()
        val top = whole.coerceAtLeast(0f)
        drawRect(
            brush =
                Brush.verticalGradient(
                    listOf(Color.Black, Color.Black.copy(alpha = 1f - fade)),
                    startY = whole,
                    endY = size.height,
                ),
            topLeft = Offset(0f, top),
            size = Size(size.width, size.height - top),
            blendMode = BlendMode.DstIn,
        )
    }

/**
 * How much of the fading is there, from 0 to 1. It goes while the pill falls off the page, and again as the end of the
 * page comes into view. It is asked for in each picture, so that nothing is composed again while the page scrolls.
 */
private fun Density.strength(
    motion: FilterMotion,
    around: FilterAround,
    page: ScrollableState?,
): Float {
    val high = around.high + FADE_ABOVE.toPx()
    if (high <= 0f) return 0f
    val stands = (1.0 - motion.look().fallen / FALLEN).coerceIn(0.0, 1.0).toFloat()
    if (stands <= 0f) return 0f
    val rest = page?.rest() ?: return stands
    return stands * (rest / high).coerceIn(0f, 1f)
}
