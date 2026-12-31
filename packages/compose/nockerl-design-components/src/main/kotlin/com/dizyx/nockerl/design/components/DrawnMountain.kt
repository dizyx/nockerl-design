package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.luminance
import com.dizyx.nockerl.design.tokens.NockerlColors

internal val NockerlColors.areDark: Boolean get() = cardSurface1.luminance() < 0.5f

/**
 * The light side of a mountain, and the shaded one. The light comes from the left, so that side is the lighter one in both
 * themes. Both are solid, because mountains lie in front of each other.
 */
internal fun NockerlColors.mountainFaces(): Pair<Color, Color> {
    val (light, shade) = if (areDark) 0.85f to 0.48f else 0.5f to 0.78f
    return onCardMuted.copy(alpha = light).compositeOver(cardSurface1) to
        onCardMuted.copy(alpha = shade).compositeOver(cardSurface1)
}

/**
 * A mountain with its light side and its shaded one, in dp.
 *
 * @param path is used for both, one after the other.
 * @param foot the middle of its foot.
 * @param half so far it goes to each side there.
 */
internal fun DrawScope.drawMountain(
    path: Path,
    faces: Pair<Color, Color>,
    foot: Offset,
    high: Float,
    half: Float,
) {
    val (x, low) = foot
    val tip = Offset(x, low - high)
    val (light, shade) = faces
    // The shaded one goes a little below the light one, so there is no gap between them.
    drawFace(path, shade, listOf(foot, tip, Offset(x + half, low)))
    drawFace(path, light, listOf(Offset(x - half, low), tip, Offset(x + MountainLine.LIT * half, low)))
}

private fun DrawScope.drawFace(
    path: Path,
    ink: Color,
    corners: List<Offset>,
) {
    path.rewind()
    path.goAlong(corners, density)
    path.close()
    drawPath(path, ink)
}
