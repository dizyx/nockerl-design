package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import kotlin.math.roundToInt

/**
 * The line right now, with its peak at the open sign, or at the finger that pulls it. At the side it has a gap for each
 * sign, and the triangles behind it go through. Pulled, it is the edge of a solid ground with the names. Across the top it
 * always is.
 */
internal fun DrawScope.drawNavLine(
    model: NavLineModel,
    names: NavLineNames,
    colors: NockerlColors,
) {
    model.frame
    val room = model.room ?: return
    val now = model.now(room)
    val isSide = room.shape == NavLineShape.SIDE
    val length = if (isSide) room.screen.height else room.screen.width
    // Whole pixels, so that it is as sharp as every other line of ours.
    val thick = NockerlFloatingBorderWidth.roundToPx().toFloat()
    val base = (now.base.dp.toPx() - thick / 2).roundToInt() + thick / 2

    fun Path.go(piece: List<NavLinePoint>): Path {
        piece.forEachIndexed { i, (along, away) ->
            val (x, y) = along.dp.toPx() to base + away.dp.toPx()
            val at = if (isSide) Offset(y, x) else Offset(x, y)
            if (i == 0) moveTo(at.x, at.y) else lineTo(at.x, at.y)
        }
        return this
    }

    val whole = lineWithPeaks(length, emptyList(), now.peaks).single()
    val ground = Path().go(whole + listOf(whole.last(), whole.first()).map { NavLinePoint(it.along, -now.base - 1) })
    ground.close()
    // As soon as the line leaves the signs, it needs no room for them any more.
    val open = room.screen.grown * (1 - softly(now.base, room.base, room.base + NAV_PEAK_HALF))
    val gaps =
        if (isSide) {
            model.signs.map {
                NavLinePiece(it.along.at - it.free * open, it.along.at + it.free * open)
            }
        } else {
            emptyList()
        }
    val line = Path()
    for (piece in lineWithPeaks(length, gaps, now.peaks)) line.go(piece)

    inReadingDirection {
        if (now.solid > 0) {
            val shadow = colors.shadowTint.copy(alpha = colors.shadowTint.alpha * NockerlShadowTintAlpha.level3)
            // Something at the side is lit from above and from the side of the screen.
            val falls =
                if (isSide) {
                    Offset(
                        Elevation.level3.toPx(),
                        4.dp.toPx(),
                    )
                } else {
                    Offset(0f, Elevation.level3.toPx())
                }
            translate(falls.x, falls.y) { drawPath(ground, shadow, alpha = now.solid.toFloat()) }
            drawPath(ground, colors.chromeSurface, alpha = now.solid.toFloat())
        }
        drawPath(line, colors.accentPrimary, style = Stroke(thick, cap = StrokeCap.Round, join = StrokeJoin.Round))
        // Twice mirrored is not mirrored, so the names can be read.
        if (now.solid > 0 || now.out > 0) {
            clipPath(ground) { inReadingDirection { drawNavNames(model, names, room, now, colors) } }
        }
    }
    val isAtRest = now.out == 0.0 && now.all == 0.0 && now.pulled <= 0
    if (isAtRest && model.hovered != null) drawNameForMouse(model, names, room, colors)
}
