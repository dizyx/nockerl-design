package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Path
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt
import kotlin.math.tan

/*
 * The outline of the message box for one moment. y = 0 is the upper edge of the message row, and up is negative. All
 * numbers are dp. The web draws the same one.
 */

/**
 * @property height of the message row.
 * @property lift how much higher the open box is.
 * @property tagLeft where the tag begins that pulls the line up.
 * @property tagWidth how wide it is.
 * @property round the radius of the upper corners of the open box. They are as round as the ends of the closed one with
 *   one line of text.
 */
internal class BoxSize(
    val width: Double,
    val height: Double,
    val lift: Double,
    val tagLeft: Double,
    val tagWidth: Double,
    val round: Double,
)

/** How round the upper corners are. Closed, both ends are half circles, however many lines somebody has written. */
private fun BoxSize.corner(heights: EdgeHeights): Double {
    val closed = height / 2
    return closed + (min(closed, round) - closed) * softly(heights.tag.at, 0.0, 0.3)
}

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
    // Only the upper corners change, and only while it opens.
    val (above, below) = size.corner(heights) - inset to size.height / 2 - inset
    val (start, end) = size.peak(heights, right)
    val peak = top(heights.tag.at)
    return polygon(
        listOfNotNull(
            Corner(left, bottom, below),
            Corner(left, top(heights.left.at), above),
            Corner(start, peak, PEAK_START),
            // A peak without any width has one corner.
            Corner(end, peak, PEAK_END).takeIf { end > start },
            Corner(right, top(heights.right.at), above),
            Corner(right, bottom, below),
        ),
    )
}

/**
 * Where the peak begins and ends. It begins at the tag, but not before the edge is straight, so that no corner jumps
 * when it begins to rise. It is as wide as the tag at first, and becomes the whole upper edge while the shoulders arrive.
 *
 * With several lines of text, the ends of the box are so round that a short tag ends before the edge is straight. Then
 * the peak has no width at first. It never ends before it begins.
 */
private fun BoxSize.peak(
    heights: EdgeHeights,
    right: Double,
): Pair<Double, Double> {
    val corner = corner(heights)
    val start = max(tagLeft, corner)
    val end = max(start, tagLeft + tagWidth)
    return start to end + (right - corner - end) * softly(heights.right.at, 0.0, 1.0)
}

/** How high the edge is at [x], from 0 to 1: on the peak, or on one of the slopes that lead down to the shoulders. */
internal fun EdgeHeights.at(
    x: Double,
    size: BoxSize,
): Double {
    val (start, end) = size.peak(this, size.width)
    return when {
        x < start -> left.at + (tag.at - left.at) * x / start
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

/**
 * A corner with the directions to its neighbors, and how far away from it the round part begins.
 *
 * @property isFlat it lies on a straight edge, as those of the peak do while the box is closed. Nothing there is round.
 */
private class Turn(
    val corner: Corner,
    val before: Pair<Double, Double>,
    val after: Pair<Double, Double>,
    val toNext: Double,
    val half: Double,
    val isFlat: Boolean,
) {
    // One that turns all the way back stays sharp. Its round part would never end, and nobody would see the box.
    var from = if (isFlat || corner.r <= 0 || half < FLAT) 0.0 else corner.r / half

    /** Whether another one, a flat one, lies where this one is round. */
    fun covers(other: Corner): Boolean {
        val (x, y) = other.x - corner.x to other.y - corner.y

        fun isOn(way: Pair<Double, Double>) =
            abs(way.first * y - way.second * x) < 0.01 && way.first * x + way.second * y > 0
        return hypot(x, y) < from && (isOn(before) || isOn(after))
    }
}

/** A polygon with round corners. When two of them have no room beside each other, both get smaller. */
private fun polygon(corners: List<Corner>): List<OutlinePiece> {
    val all =
        corners.mapIndexed { i, corner ->
            val (before, _) = corner.toward(corners[(i + corners.size - 1) % corners.size])
            val (after, toNext) = corner.toward(corners[(i + 1) % corners.size])
            val angle = acos((before.first * after.first + before.second * after.second).coerceIn(-1.0, 1.0))
            Turn(corner, before, after, toNext, tan(angle / 2), isFlat = PI - angle <= FLAT)
        }
    val turns = all.filterNot { it.isFlat }
    turns.forEachIndexed { i, turn ->
        val next = turns[(i + 1) % turns.size]
        val over = (turn.from + next.from) / all.roomAfter(turn)
        if (over > 1) {
            turn.from /= over
            next.from /= over
        }
    }
    return all.filterNot { flat -> flat.isFlat && turns.any { it.covers(flat.corner) } }.flatMap { turn ->
        val (x, y) = turn.corner.x to turn.corner.y
        val (inX, inY) = turn.before
        val (outX, outY) = turn.after
        val start = OutlinePiece.Line(x + inX * turn.from, y + inY * turn.from)
        if (turn.from <= SHARP) return@flatMap listOf(start)
        val clockwise = inX * outY - inY * outX < 0
        listOf(start, OutlinePiece.Arc(turn.from * turn.half, clockwise, x + outX * turn.from, y + outY * turn.from))
    }
}

/** How far it is from one corner to the next one that is not flat. */
private fun List<Turn>.roomAfter(turn: Turn): Double {
    var i = indexOf(turn)
    var room = 0.0
    do {
        room += this[i % size].toNext
        i++
    } while (this[i % size].isFlat)
    return room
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
