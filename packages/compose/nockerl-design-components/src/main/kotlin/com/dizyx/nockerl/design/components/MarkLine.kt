package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/**
 * A line with a mark at each time when something was wrong, as numbers in dp. A mark is a peak, and all of them are equally
 * high. Two that are close to each other are one ridge with two tips, so nothing lies on something else.
 */
internal object MarkLine {
    /** So high is a mark. */
    const val HIGH = 34f

    /** So far does it go to each side for each dp of its height. */
    const val SLOPE = 0.45f

    /** Whoever points further away than this means none of them. */
    const val REACH = 24f

    /** A mark right now, with its tip at [x]. */
    data class Mark(
        val x: Float,
        val high: Float,
    ) {
        val from get() = x - SLOPE * high
        val to get() = x + SLOPE * high

        /** Whether the [other] one lies inside of this one, so nobody sees it. */
        fun covers(other: Mark): Boolean = from <= other.from && to >= other.to
    }

    /** The pieces of the line, for each of its two colors. */
    class Lines(
        val gray: List<List<Offset>>,
        val red: List<List<Offset>>,
    )

    /** Where a mark stands. [at] goes from 0 to 1, and no foot goes beyond an end of the line. */
    fun placeOf(
        at: Float,
        wide: Float,
        high: Float,
    ): Float = max(SLOPE * high, min(wide - SLOPE * high, at * wide))

    /** The ones that somebody sees, from left to right. */
    private fun seenOf(marks: List<Mark>): List<Mark> {
        val seen = mutableListOf<Mark>()
        for (one in marks.filter { it.high > 0 }.sortedBy { it.x }) {
            while (seen.isNotEmpty() && one.covers(seen.last())) seen.removeAt(seen.lastIndex)
            if (seen.isEmpty() || !seen.last().covers(one)) seen += one
        }
        return seen
    }

    /** All of it, from 0 to [wide]. [low] is where the line is flat. The gray one has a gap where a mark stands. */
    fun lines(
        marks: List<Mark>,
        wide: Float,
        low: Float,
    ): Lines {
        fun at(
            x: Float,
            high: Float = 0f,
        ) = Offset(x.coerceIn(0f, wide), low - high)
        val gray = mutableListOf(mutableListOf(at(0f)))
        val red = mutableListOf<MutableList<Offset>>()
        val seen = seenOf(marks)
        for ((i, one) in seen.withIndex()) {
            val end = seen.getOrNull(i - 1)?.to
            if (end != null && end > one.from) {
                // Both sides meet halfway between their feet.
                red.last() += at((one.from + end) / 2, (end - one.from) / 2 / SLOPE)
            } else {
                // It has a little of the line at both feet, or there would be a notch in the corner.
                gray.last() += at(one.from)
                red += mutableListOf(at(one.from - LITTLE), at(one.from))
            }
            red.last() += at(one.x, one.high)
            val next = seen.getOrNull(i + 1)
            if (next != null && next.from < one.to) continue
            red.last() += listOf(at(one.to), at(one.to + LITTLE))
            gray += mutableListOf(at(one.to))
        }
        gray.last() += at(wide)
        return Lines(gray, red)
    }

    /**
     * Which mark is meant at the place [x]: the nearest one, and nobody when it is too far away. Of two at the same place,
     * the first one is meant at their left, and the last one at their right.
     */
    fun nearest(
        places: List<Float>,
        x: Float,
    ): Int? {
        var best: Int? = null
        var least = REACH
        for ((i, place) in places.withIndex()) {
            val away = abs(place - x)
            if (away > least || (best != null && away == least && x <= place)) continue
            best = i
            least = away
        }
        return best
    }

    /** The room of one goes to the middle between it and the next one, and no further than somebody would mean it. */
    fun roomOf(
        places: List<Float>,
        i: Int,
        wide: Float,
    ): Pair<Float, Float> {
        val x = places[i]
        val from = maxOf(0f, x - REACH, places.getOrNull(i - 1)?.let { (it + x) / 2 } ?: 0f)
        val to = minOf(wide, x + REACH, places.getOrNull(i + 1)?.let { (x + it) / 2 } ?: wide)
        return from to max(from, to)
    }

    private const val LITTLE = 0.5f
}
