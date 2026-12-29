package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.NockerlButtonRadius

/** Where the words in a line stand, in pixels from its start. The pieces of the line go between them. */
@Immutable
internal data class LinePlaces(
    /** How high the row is. The line runs right above its middle. */
    val high: Int = 0,
    /** Where the piece behind the words can begin: behind the kind, and behind all of them. */
    val afterKind: Int = 0,
    val afterWords: Int = 0,
    /** Where it ends. */
    val beforeTime: Int = 0,
    /** Where the piece at the end begins. */
    val atEnd: Int = 0,
)

/**
 * The line, and the box that it becomes. Closed, it has three pieces: at both ends, and between the words and the time.
 * Then the outer two bend down, and the sides and the bottom of the box come out of them.
 *
 * @param part how open it is, from 0 to 1.
 * @param below how far the box reaches below the line.
 * @param leaves whether the words behind the kind leave the line, so that it can close the gap behind them.
 */
internal fun DrawScope.drawLine(
    places: LinePlaces,
    part: Float,
    below: Float,
    leaves: Boolean,
    color: Color,
) {
    // Whole pixels, so that it is as sharp as every other line of ours.
    val thick = EDGE.roundToPx().toFloat()
    val box = Edge(places, thick, size.width, below, round = minOf(NockerlButtonRadius.toPx(), below / 2))
    val gone = if (leaves) rises(part, 0.1f, 0.75f) else 0f
    val from = places.afterWords + (places.afterKind - places.afterWords) * gone
    val seen = rises(below, 3.dp.toPx(), 16.dp.toPx())
    val hasMiddle = places.beforeTime < places.atEnd && places.beforeTime - from >= SHORTEST.toPx()
    // Without an arrow and without a time, the piece behind the words goes on to the end.
    val atEnd = if (places.beforeTime < places.atEnd) places.atEnd.toFloat() else from

    val ends =
        Path().apply {
            moveTo(AT_START.toPx(), box.top)
            start(box)
            // Open, all of it is one line. Where two of them meet, one could see it.
            if (seen == 1f) belowTheRow(box) else moveTo(box.right, box.top + box.round)
            end(box)
            lineTo(atEnd, box.top)
            if (hasMiddle) {
                moveTo(from, box.top)
                lineTo(places.beforeTime.toFloat(), box.top)
            }
        }
    scale(scaleX = if (layoutDirection == LayoutDirection.Rtl) -1f else 1f, scaleY = 1f) {
        drawPath(ends, color, style = Stroke(thick))
        if (seen > 0f && seen < 1f) {
            val rest =
                Path().apply {
                    moveTo(box.left, box.top + box.round)
                    belowTheRow(box)
                }
            drawPath(rest, color, alpha = seen, style = Stroke(thick))
        }
    }
}

/** Where the line goes around the box: the middle of it, as thick as it is. Closed, it has no height and no corners. */
private class Edge(
    places: LinePlaces,
    thick: Float,
    val width: Float,
    below: Float,
    val round: Float,
) {
    val left = thick / 2
    val right = width - thick / 2
    val top = places.high / 2 - thick / 2
    val bottom = top + below
}

/** From the words to the start, and around the corner. */
private fun Path.start(box: Edge) {
    if (box.round == 0f) return lineTo(0f, box.top)
    lineTo(box.left + box.round, box.top)
    arcTo(Rect(box.left, box.top, box.left + 2 * box.round, box.top + 2 * box.round), 270f, -90f, forceMoveTo = false)
}

/** Down, along the bottom, and up again. */
private fun Path.belowTheRow(box: Edge) {
    val turn = 2 * box.round
    lineTo(box.left, box.bottom - box.round)
    arcTo(Rect(box.left, box.bottom - turn, box.left + turn, box.bottom), 180f, -90f, forceMoveTo = false)
    lineTo(box.right - box.round, box.bottom)
    arcTo(Rect(box.right - turn, box.bottom - turn, box.right, box.bottom), 90f, -90f, forceMoveTo = false)
    lineTo(box.right, box.top + box.round)
}

/** Around the corner, and toward the words. */
private fun Path.end(box: Edge) {
    if (box.round == 0f) return moveTo(box.width, box.top)
    arcTo(Rect(box.right - 2 * box.round, box.top, box.right, box.top + 2 * box.round), 0f, -90f, forceMoveTo = false)
}

/** 0 up to [from], 1 from [to] on, and a soft way up in between. */
internal fun rises(
    value: Float,
    from: Float,
    to: Float,
): Float {
    val part = ((value - from) / (to - from)).coerceIn(0f, 1f)
    return part * part * (3 - 2 * part)
}

/** The piece in front of the words. */
internal val AT_START = 22.dp

/** A shorter piece behind the words would look like a dash. */
private val SHORTEST = 12.dp
