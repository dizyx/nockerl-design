package com.dizyx.nockerl.design.components

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** The name in the peak of the line across the top, and the name of its organization below it. */
internal data class NavNameInPeak(
    /** How large it is. At 1 it has its full size. */
    val scale: Double,
    /** Where its middle is, along the line, and how far its upper edge is away from that. */
    val middle: Double,
    val top: Double,
    /** The same for the organization. It stands below the middle of the name, or as close to that as it has room. */
    val groupMiddle: Double,
    val groupTop: Double,
    /** How much one sees of both, from 0 to 1. */
    val seen: Double,
    val groupSeen: Double,
)

/**
 * Where a name stands in this peak. **It never sticks out:** it is as large as it has room there, and stands above the finger
 * as far as it can. Only numbers, in dp, and nothing of Android. So the web can take them as they are.
 *
 * @param wide how wide the name is in its [full] size.
 * @param group how wide the name of its organization is, in the size [groupFull].
 * @param screen how wide the screen is.
 */
internal fun NavLinePeak.nameIn(
    wide: Double,
    group: Double,
    screen: Double,
    full: Double = 32.0,
    groupFull: Double = 14.0,
): NavNameInPeak {
    val top = SHORT_TOP + (FULL_TOP - SHORT_TOP) * softly(deep - NAV_PEAK_DEEP, 40.0, NavLineShape.TOP.reach)

    /** How much room there is between the two sides, so far away from the line. */
    fun roomAt(away: Double): NavLinePiece {
        val left = max(0.0, 1 - away / deep)
        return NavLinePiece(
            from = max(TO_EDGE, at - before * left + BESIDE),
            to = min(screen - TO_EDGE, at + after * left - BESIDE),
        )
    }

    /** The narrowest place for a name in this size is where its letters end. */
    fun roomFor(scale: Double) = roomAt(top + full * scale)
    var (scale, tooLarge) = 0.0 to 1.0
    repeat(STEPS) {
        val next = (scale + tooLarge) / 2
        if (wide * next <= roomFor(next).run { to - from }) scale = next else tooLarge = next
    }
    val (from, to) = roomFor(scale)
    val half = wide * scale / 2
    val middle = max(from + half, min(to - half, at))

    val groupTop = top + full * NAME_LINE * scale
    val below = roomAt(groupTop + groupFull * GROUP_LINE)
    val isInside = below.from < middle - group / 2 && below.to > middle + group / 2
    return NavNameInPeak(
        scale = scale,
        middle = middle,
        top = top,
        groupMiddle = max(below.from + group / 2, min(below.to - group / 2, middle)),
        groupTop = groupTop,
        seen = softly(full * scale, 10.0, 14.0),
        groupSeen =
            if (isInside || abs(middle - at) < 4) softly(below.to - below.from - group, 0.0, 16.0) else 0.0,
    )
}

/** Its upper edge is so far away from the line after a short pull, and after a full one. */
private const val SHORT_TOP = 7.0
private const val FULL_TOP = 26.0

/** So much stays free beside it in the peak, and to the edge of the screen. */
private const val BESIDE = 7.0
private const val TO_EDGE = 14.0

/** How high its line is, for each dp of its size, and the one of its organization. */
private const val NAME_LINE = 1.1875
private const val GROUP_LINE = 18 / 14.0

/** So often the search for its size is cut in half. That is closer than one sees. */
private const val STEPS = 12
