package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/**
 * A line with one peak for each value, as numbers in dp. Every peak has the same room and stands in the middle of it. A
 * high one is steep, and a low one is flat.
 */
internal object PeakLine {
    /** How thick the line is. */
    const val THICK = 1.8f

    /** With a height below this, it has no words. */
    const val WITH_WORDS = 48f

    /** So many peaks have a name and a number each. */
    const val FEW = 10

    /** So high is a drawing at most, however much room its card has. */
    const val MOST = 132f

    /** So far a peak goes to each side for each dp of its height. */
    private const val SLOPE = 0.4f

    /** The smallest one is still a peak. */
    private const val LEAST = 6f

    /** What the number above the highest one needs of the height. */
    private const val NUMBER = 18f

    /** At least so far are two names from each other that stand beside each other. */
    const val NAMES_APART = 2f

    /** So far the tip stands above the place where the middle of both sides meets, at that slope. */
    private val TIP = THICK / 2 * hypot(1f, 1 / SLOPE)

    /** How high the lowest and the highest peak are, without their tips. */
    fun heights(
        height: Float,
        hasWords: Boolean = height >= WITH_WORDS,
    ): Heights {
        val most = if (hasWords) height - NUMBER else height - THICK / 2 - TIP
        return Heights(min(LEAST, most), most)
    }

    /** How high the peak of a value is, without its tip. With a zero, the line stays flat. */
    fun highOf(
        value: Double,
        top: Double,
        height: Float,
    ): Float = heights(height).of(value, top)

    /** Half of its width at its foot. It stays in its room, so between two of them there is always a piece of the line. */
    private fun footOf(
        high: Float,
        room: Float,
    ): Float = min(max(1f, room / 2 - 1), high * SLOPE)

    /**
     * The steeper a peak is, the longer is its tip, and it would look higher than its value. So the place where its sides
     * meet is lower then, and what one sees is right.
     */
    private fun apexOf(
        high: Float,
        foot: Float,
    ): Float {
        if (foot >= high * SLOPE) return high
        val half = THICK / 2
        val seen = high + TIP
        val side = sqrt(foot * foot + seen * seen - half * half)
        return foot * (foot * seen - half * side) / (foot * foot - half * half)
    }

    /** The line in pieces, from 0 to [wide]. Each one is a row of points. [low] is where it is flat. */
    fun lines(
        peaks: List<PeakAt>,
        wide: Float,
        low: Float,
    ): PeakLines {
        val room = wide / peaks.size
        val gray = mutableListOf(mutableListOf(Offset(0f, low)))
        val cyan = mutableListOf<List<Offset>>()
        for ((i, peak) in peaks.withIndex()) {
            if (peak.high <= 0) continue
            val x = (i + 0.5f) * room
            val foot = footOf(peak.high, room)
            val left = Offset(x - foot, low)
            val tip = Offset(x, low - apexOf(peak.high, foot))
            val right = Offset(x + foot, low)
            if (peak.isCyan) {
                // It has a little of the line at both feet, or there would be a notch in the corner.
                cyan += listOf(left - LITTLE, left, tip, right, right + LITTLE)
                gray.last() += left
                gray += mutableListOf(right)
            } else {
                gray.last() += listOf(left, tip, right)
            }
        }
        gray.last() += Offset(wide, low)
        return PeakLines(gray, cyan)
    }

    private val LITTLE = Offset(0.5f, 0f)

    /**
     * Whether every number has its room. One is as wide as the room of its peak, because the sides of the next one may be
     * there. The highest one stands above all of them, so only the number beside it can be in its way.
     *
     * @param line how high a line of words is.
     */
    fun haveRoom(
        widths: List<Float>,
        highs: List<Float>,
        room: Float,
        line: Float,
    ): Boolean {
        val best = highs.indexOfHighest()

        fun touch(other: Int) =
            other in widths.indices &&
                abs(highs[best] - highs[other]) < line &&
                (widths[best] + widths[other]) / 2 > room
        return widths.withIndex().all { (i, wide) -> if (i == best) !touch(i - 1) && !touch(i + 1) else wide <= room }
    }

    /** The left edges of words that stand in one line, each as near to its middle as the others let it. */
    private fun inOneLine(
        widths: List<Float>,
        middles: List<Float>,
        wide: Float,
        gap: Float,
    ): List<Float> {
        fun pushed(
            sizes: List<Float>,
            places: List<Float>,
        ): List<Float> {
            val lefts = FloatArray(sizes.size)
            for (i in lefts.indices) {
                lefts[i] = max(if (i > 0) lefts[i - 1] + sizes[i - 1] + gap else 0f, places[i] - sizes[i] / 2)
            }
            for (i in lefts.indices.reversed()) {
                lefts[i] = min(lefts[i], (if (i < lefts.lastIndex) lefts[i + 1] - gap else wide) - sizes[i])
            }
            return lefts.toList()
        }
        // Once from the left and once from the right. In the middle of both, each of two that are in each other's way moves
        // by half.
        val fromLeft = pushed(widths, middles)
        val fromRight = pushed(widths.asReversed(), middles.map { wide - it }.asReversed()).asReversed()
        if (fromLeft.any { it < 0 }) return emptyList()
        return widths.indices.map { (fromLeft[it] + wide - fromRight[it] - widths[it]) / 2 }
    }

    /**
     * Where the names of all peaks stand. In one line, exactly below their peaks, also with very little between them. With
     * more between them, they may give way to each other. Otherwise every other one stands a line lower, so each has twice
     * as much room. When that is not enough either, only every second, third or fourth is there, and always the first and
     * the last. Nothing, when there are only a few: then each has room for a long word that breaks.
     *
     * @param letters with less room than this for each name, a word that breaks would fall apart into its letters.
     */
    fun namePlaces(
        widths: List<Float>,
        wide: Float,
        letters: Float,
    ): List<NamePlace?>? {
        val room = wide / widths.size

        fun every(
            step: Int,
            from: Int = 0,
        ) = widths.indices.filter { it % step == from }

        fun places(
            lines: List<List<Int>>,
            gap: Float,
            most: Float,
        ): List<NamePlace?>? {
            val places = arrayOfNulls<NamePlace>(widths.size)
            for ((line, some) in lines.withIndex()) {
                val lefts = inOneLine(some.map { widths[it] }, some.map { (it + 0.5f) * room }, wide, gap)
                for ((at, i) in some.withIndex()) {
                    val left = lefts.getOrNull(at) ?: return null
                    if (abs(left + widths[i] / 2 - (i + 0.5f) * room) > most) return null
                    places[i] = NamePlace(left, line)
                }
            }
            return places.toList()
        }
        val all =
            places(listOf(every(1)), gap = NAMES_APART, most = NAMES_APART)
                ?: places(listOf(every(1)), gap = 6f, most = room / 3)
                ?: places(listOf(every(2), every(2, from = 1)), gap = 6f, most = room / 3)
        if (all != null || room >= letters) return all
        return (2..widths.lastIndex).asSequence().filter { widths.lastIndex % it == 0 }.firstNotNullOfOrNull {
            places(listOf(every(it)), gap = 6f, most = Float.POSITIVE_INFINITY)
        }
    }
}

/** A peak right now. */
internal class PeakAt(
    val high: Float,
    val isCyan: Boolean,
)

/** The pieces of a line, for each of its two colors. */
internal class PeakLines(
    val gray: List<List<Offset>>,
    val cyan: List<List<Offset>>,
)

/** Where a name begins, and in which of the lines. */
internal class NamePlace(
    val left: Float,
    val line: Int,
)

/** The first one of the highest. */
internal fun List<Float>.indexOfHighest(): Int = indexOf(maxOrNull() ?: 0f)

/** Where words of this [size] begin when their middle is at [x], and they don't go beyond an end of the line. */
internal fun within(
    x: Float,
    size: Float,
    wide: Float,
): Float = max(0f, min(x - size / 2, wide - size))
