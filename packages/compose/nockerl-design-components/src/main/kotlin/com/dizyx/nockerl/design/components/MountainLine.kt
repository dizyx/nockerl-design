package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.PeakLine.WITH_WORDS
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Many values as the mountains of the logo, as numbers in dp. All of them stand on one line, in front of each other, and
 * each one has a light face and a shaded one.
 */
internal object MountainLine {
    /** How thick the line below them is, with words and without. */
    const val LINE = 1.8f
    const val SMALL_LINE = 1.2f

    /** The free room between two names is at least this wide, and in a card a little less. */
    const val BETWEEN = 64f
    const val BETWEEN_IN_CARD = 44f

    /** So high is a drawing at most, however much room its card has. */
    const val MOST = 150f

    /** The light face goes this far beyond the middle, as a part of half of its foot. */
    const val LIT = 0.26f

    /** What the number above the highest one needs of the height. */
    private const val NUMBER = 24f

    /** Half of the highest one reaches over this many others. With more of them, nobody could tell one from the next. */
    private const val OVER = 4.5f

    /**
     * So far a mountain goes to each side for each dp of its height. Where many of them share little room, all are steeper.
     */
    fun slopeOf(
        height: Float,
        wide: Float,
        many: Int,
        hasWords: Boolean = height >= WITH_WORDS,
    ): Float =
        if (hasWords) {
            min(0.5f, OVER * wide / many / (height - NUMBER))
        } else {
            min(0.42f, OVER * wide / many / height)
        }

    /** How high the lowest and the highest mountain are. */
    fun heights(
        height: Float,
        hasWords: Boolean = height >= WITH_WORDS,
    ): Heights = if (hasWords) Heights(5f, height - NUMBER) else Heights(3f, height - SMALL_LINE / 2)

    /** How high the mountain of a value is. A zero has none. */
    fun highOf(
        value: Double,
        top: Double,
        height: Float,
    ): Float = heights(height).of(value, top)

    /**
     * The middles of all mountains, at the same distance from each other. The first one begins where the line begins, and
     * the last one ends where it ends. No other one goes beyond the line either: a high one beside a low first one moves
     * all of them a little. With [least], the first and the last middle are at least so far from the ends.
     */
    fun middlesOf(
        highs: FloatArray,
        wide: Float,
        slope: Float,
        least: Float = 0f,
    ): FloatArray {
        if (highs.isEmpty()) return FloatArray(0)
        val last = highs.lastIndex
        if (last == 0) return floatArrayOf(wide / 2)
        var left = least
        var right = least
        // Both ends depend on each other, but only a little. So after a few times nothing changes any more.
        repeat(AGAIN) {
            for ((i, high) in highs.withIndex()) {
                val half = slope * high
                val part = i / last.toFloat()
                if (i < last) left = max(left, (half - (wide - right) * part) / (1 - part))
                if (i > 0) right = max(right, (half - (wide - left) * (1 - part)) / part)
            }
        }
        val step = max(0f, wide - left - right) / last
        return FloatArray(highs.size) { left + step * it }
    }

    private const val AGAIN = 6

    /** The names that may have room: the first and the last one, the middle one, those in the middle between them, and so on. */
    fun namesThere(
        many: Int,
        wide: Float,
        between: Float = BETWEEN,
    ): List<Int> {
        var parts = 1
        while (parts * 2 < many && parts * 2 * between < wide) parts *= 2
        return List(parts + 1) { (it * (many - 1) / parts.toFloat()).roundToInt() }
    }

    /**
     * Which of them really have it. The first and the last one always.
     *
     * @param widths how wide the names of [there] are.
     */
    fun namesWithRoom(
        there: List<Int>,
        widths: List<Float>,
        middles: FloatArray,
        wide: Float,
        between: Float = BETWEEN,
    ): List<Int> {
        val last = there.lastIndex

        fun from(at: Int): Float =
            when (at) {
                0 -> 0f
                last -> wide - widths[at]
                else -> middles[there[at]] - widths[at] / 2
            }
        var every = 1
        while (every < last) {
            val some = there.indices.filter { it % every == 0 }
            val haveRoom = some.drop(1).all { from(it) - from(it - every) - widths[it - every] >= between }
            if (haveRoom) return some.map { there[it] }
            every *= 2
        }
        return listOf(there.first(), there.last())
    }
}
