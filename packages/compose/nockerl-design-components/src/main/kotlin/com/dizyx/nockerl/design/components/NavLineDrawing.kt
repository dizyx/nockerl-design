package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import kotlin.math.roundToInt

/**
 * The line right now, with its peak at the open sign. At the side it has a gap for each sign, and the triangles behind it
 * go through. Across the top it is the lower edge of a solid head, and the page scrolls below that.
 */
internal fun DrawScope.drawNavLine(
    model: NavLineModel,
    colors: NockerlColors,
) {
    model.frame
    val room = model.room ?: return
    val isSide = room.shape == NavLineShape.SIDE
    // Whole pixels, so that it is as sharp as every other line of ours.
    val thick = NockerlFloatingBorderWidth.roundToPx().toFloat()
    val base = (room.base.dp.toPx() - thick / 2).roundToInt() + thick / 2

    fun at(
        along: Double,
        away: Double = 0.0,
    ): Offset {
        val (x, y) = along.dp.toPx() to base + away.dp.toPx()
        return if (isSide) Offset(y, x) else Offset(x, y)
    }

    val length = if (isSide) room.height else room.width
    val gaps = if (isSide) model.signs.map { it.gap(room.grown) } else emptyList()
    val line = Path()
    for (piece in lineWithPeak(length, gaps, model.peak.at)) {
        piece.forEachIndexed { i, (along, away) ->
            val point = at(along, away)
            if (i == 0) line.moveTo(point.x, point.y) else line.lineTo(point.x, point.y)
        }
    }
    inReadingDirection {
        if (!isSide) {
            val head =
                Path().apply {
                    addPath(line)
                    lineTo(size.width, 0f)
                    lineTo(0f, 0f)
                    close()
                }
            val shadow = colors.shadowTint.copy(alpha = colors.shadowTint.alpha * NockerlShadowTintAlpha.level3)
            translate(top = Elevation.level3.toPx()) { drawPath(head, shadow) }
            drawPath(head, colors.chromeSurface)
        }
        drawPath(line, colors.accentPrimary, style = Stroke(thick, cap = StrokeCap.Round, join = StrokeJoin.Round))
    }
}

private fun NavSignState.gap(grown: Double) = NavLinePiece(along.at - free * grown, along.at + free * grown)
