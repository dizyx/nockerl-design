package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Path
import kotlin.math.PI
import kotlin.math.acos
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.sqrt
import kotlin.math.tan

/*
 * The outline of the message box for one moment. y = 0 is the upper edge of the message row, and up is negative. All
 * numbers are dp. The web draws the same one.
 */

/**
 * @property height of the message row.
 * @property lift how much higher the open box is.
 * @property tagLeft where the tag begins, and with it the peak.
 * @property tagWidth how wide the peak is at its top.
 * @property above the radius of the upper corners.
 * @property below the radius of the lower corners.
 */
internal class BoxSize(
    val width: Double,
    val height: Double,
    val lift: Double,
    val tagLeft: Double,
    val tagWidth: Double,
    val above: Double,
    val below: Double = above,
)

/**
 * The outline for one moment. The first piece says where it begins, and it closes by itself.
 *
 * @param inset moves all of it inwards: half a line for the edge itself.
 * @param down moves all of it down, for the shadow.
 */
internal fun outline(
    heights: EdgeHeights,
    size: BoxSize,
    inset: Double,
    down: Double = 0.0,
): List<OutlinePiece> {
    fun top(height: Double) = -size.lift * height + inset + down
    val (left, right) = inset to size.width - inset
    val bottom = size.height - inset + down
    val (above, below) = size.above - inset to size.below - inset
    val peak = top(heights.tag.at)
    return polygon(
        listOf(
            Corner(left, bottom, below),
            Corner(left, top(heights.left.at), above),
            Corner(size.tagLeft, peak, PEAK_START),
            Corner(size.peakEnd(heights, right), peak, PEAK_END),
            Corner(right, top(heights.right.at), above),
            Corner(right, bottom, below),
        ),
    )
}

/** The peak is as wide as the tag at first, and becomes the whole upper edge while the shoulders arrive. */
private fun BoxSize.peakEnd(
    heights: EdgeHeights,
    right: Double,
): Double {
    val end = tagLeft + tagWidth
    return end + (right - above - end) * softly(heights.right.at, 0.0, 1.0)
}

/** How high the edge is at [x], from 0 to 1: on the peak, or on one of the slopes that lead down to the shoulders. */
internal fun EdgeHeights.at(
    x: Double,
    size: BoxSize,
): Double {
    val end = size.peakEnd(this, size.width)
    return when {
        x < size.tagLeft -> left.at + (tag.at - left.at) * x / size.tagLeft
        x <= end -> tag.at
        else -> tag.at + (right.at - tag.at) * (x - end) / (size.width - end)
    }
}

/** How round the two corners of the peak are. Its sides are straight. */
private const val PEAK_START = 7.0
private const val PEAK_END = 14.0

/** A piece of an outline, and where it ends. */
internal sealed interface OutlinePiece {
    val x: Double
    val y: Double

    class Line(
        override val x: Double,
        override val y: Double,
    ) : OutlinePiece

    class Arc(
        val radius: Double,
        val clockwise: Boolean,
        override val x: Double,
        override val y: Double,
    ) : OutlinePiece
}

private class Corner(
    val x: Double,
    val y: Double,
    val r: Double,
)

/** A corner with the directions to its neighbors, and how far away from it the round part begins. */
private class Turn(
    val corner: Corner,
    val before: Pair<Double, Double>,
    val after: Pair<Double, Double>,
    val toNext: Double,
    val half: Double,
    var from: Double,
)

/** A polygon with round corners. A corner never takes more than its share of an edge, and a flat one has no arc. */
private fun polygon(corners: List<Corner>): List<OutlinePiece> {
    val turns =
        corners.mapIndexed { i, corner ->
            val (before, _) = corner.toward(corners[(i + corners.size - 1) % corners.size])
            val (after, toNext) = corner.toward(corners[(i + 1) % corners.size])
            val angle = acos((before.first * after.first + before.second * after.second).coerceIn(-1.0, 1.0))
            val half = tan(angle / 2)
            Turn(corner, before, after, toNext, half, if (corner.r > 0 && PI - angle > FLAT) corner.r / half else 0.0)
        }
    turns.forEachIndexed { i, turn ->
        val next = turns[(i + 1) % turns.size]
        val over = (turn.from + next.from) / turn.toNext
        if (over > 1) {
            turn.from /= over
            next.from /= over
        }
    }
    return turns.flatMap { turn ->
        val (x, y) = turn.corner.x to turn.corner.y
        val (inX, inY) = turn.before
        val (outX, outY) = turn.after
        val start = OutlinePiece.Line(x + inX * turn.from, y + inY * turn.from)
        if (turn.from <= SHARP) return@flatMap listOf(start)
        val clockwise = inX * outY - inY * outX < 0
        listOf(start, OutlinePiece.Arc(turn.from * turn.half, clockwise, x + outX * turn.from, y + outY * turn.from))
    }
}

/** The direction to another corner, with a length of 1, and how far away it is. */
private fun Corner.toward(other: Corner): Pair<Pair<Double, Double>, Double> {
    val far = hypot(other.x - x, other.y - y).takeIf { it != 0.0 } ?: 1.0
    return ((other.x - x) / far to (other.y - y) / far) to far
}

private const val FLAT = 0.002
private const val SHARP = 0.05

/** The outline as a path, in pixels. */
internal fun List<OutlinePiece>.toPath(density: Float): Path =
    Path().also { path ->
        var from = Offset.Zero
        forEachIndexed { i, piece ->
            val to = Offset(piece.x.toFloat(), piece.y.toFloat()) * density
            when (piece) {
                is OutlinePiece.Line -> if (i == 0) path.moveTo(to.x, to.y) else path.lineTo(to.x, to.y)
                is OutlinePiece.Arc -> path.arc(from, to, piece.radius.toFloat() * density, piece.clockwise)
            }
            from = to
        }
        path.close()
    }

/** The short way around. */
private fun Path.arc(
    from: Offset,
    to: Offset,
    radius: Float,
    clockwise: Boolean,
) {
    val way = to - from
    val long = hypot(way.x, way.y)
    if (long < 0.01f) return
    val r = max(radius, long / 2)
    val toCenter = sqrt(max(0f, r * r - long * long / 4)) * if (clockwise) 1 else -1
    val center = (from + to) / 2f + Offset(-way.y, way.x) / long * toCenter

    fun angle(at: Offset) = Math.toDegrees(atan2((at.y - center.y).toDouble(), (at.x - center.x).toDouble())).toFloat()
    val start = angle(from)
    val turn = (angle(to) - start).let { if (clockwise) (it + 720) % 360 else (it - 720) % 360 }
    arcTo(Rect(center, r), start, turn, forceMoveTo = false)
}
