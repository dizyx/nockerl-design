package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import kotlin.math.abs

/**
 * What stays as it was while a row for several messages is open.
 *
 * @property fresh the ones that were new when the row was opened, and each one that has come since then. The app may have
 *   marked them as read in between.
 * @property many so many of them stand there. The rest is behind "Show all".
 */
internal data class InboxKnown(
    val ones: List<NockerlInboxOne>,
    val fresh: Set<String>,
    val many: Int,
) {
    val hasMore: Boolean get() = many < ones.size

    companion object {
        private const val MOST = 8

        /** One that comes adds itself to the ones that stand there, and none of those goes behind "Show all". */
        fun of(
            ones: List<NockerlInboxOne>,
            before: InboxKnown? = null,
        ): InboxKnown {
            val stood = before?.let { it.ones.take(it.many) }.orEmpty().map { it.id }
            val last = ones.indexOfLast { it.id in stood } + 1
            val hadMore = before != null && before.hasMore
            return InboxKnown(
                ones = ones,
                fresh = before?.fresh.orEmpty() + ones.filter { it.isNew }.map { it.id },
                many = if (hadMore && last > 0) last else maxOf(MOST, last),
            )
        }
    }
}

/** What has come in one part of the time, and whether one of them is new. */
internal data class InboxPart(
    val many: Int,
    val isNew: Boolean,
)

/** The line has so many parts of the same length, whether it is about an hour or a week. */
private const val PARTS = 24

/** Fewer messages than that say nothing that the list below does not say. */
private const val ENOUGH = 5

/**
 * What has come when, by the parts of the line: the first one is in part 0, and [now] is part 23. There is no line when it
 * would say nothing, or something wrong, because the app does not know the time of each of them.
 */
internal fun dayOf(
    ones: List<NockerlInboxOne>,
    fresh: Set<String>,
    now: Long,
): Map<Int, InboxPart>? {
    val moments = ones.map { it.time ?: return null }
    if (moments.size < ENOUGH) return null
    val first = moments.min()
    val long = maxOf(now, moments.max()) - first
    if (long == 0L) return null
    return ones
        .withIndex()
        .groupBy { (at) -> minOf(PARTS - 1, ((moments[at] - first) * PARTS / long).toInt()) }
        .mapValues { (_, there) -> InboxPart(there.size, there.any { it.value.id in fresh }) }
        .takeIf { it.size > 1 }
}

/** The highest peak. */
internal const val INBOX_PEAK = 40f

/** A peak is so wide at each side of its foot, for each dp that it is high. */
private const val SLOPE = 0.45f

/**
 * So far the middle of the outermost peak is away from the end of the line. The highest one begins right where the line
 * begins, and none of them sticks out.
 */
private const val ENDS = INBOX_PEAK * SLOPE

/** Where so many messages have come, the line is so high. */
internal fun highOf(many: Int): Float = minOf(INBOX_PEAK, 12f + 9 * many)

/** Where the peak of a [part] stands on a line that is [wide]. */
internal fun placeOf(
    part: Int,
    wide: Float,
): Float = ENDS + part / (PARTS - 1f) * (wide - 2 * ENDS)

/** One peak of the line, with its tip above [x]. */
internal data class InboxPeak(
    val x: Float,
    val high: Float,
    val isNew: Boolean,
) {
    val foot: Float get() = high * SLOPE

    /** Whether one sees nothing of it, because the [other] one is around it. */
    fun isIn(other: InboxPeak): Boolean = other.foot - abs(x - other.x) >= foot

    fun meets(next: InboxPeak): Boolean = x + foot > next.x - next.foot
}

/** A piece of the line in one color, from one point to the next. */
internal data class InboxStroke(
    val points: List<Offset>,
    val isNew: Boolean,
)

/**
 * The line, from its beginning to its end. Where peaks lie on each other, one sees the higher one, and its color. All sides
 * are equally steep, so a peak is either in another one, or it meets the next one at one place between them.
 *
 * @param low where the flat line is.
 */
internal fun strokesOf(
    peaks: List<InboxPeak>,
    wide: Float,
    low: Float,
): List<InboxStroke> {
    val all = peaks.filter { it.high > 0 }.sortedBy { it.x }
    val seen =
        all.filterIndexed { at, one ->
            all.withIndex().none { (place, other) ->
                place != at && one.isIn(other) && (other.high > one.high || place < at)
            }
        }
    val strokes = mutableListOf(InboxStroke(listOf(Offset(0f, low)), isNew = false))

    fun go(
        x: Float,
        high: Float,
        isNew: Boolean,
    ) {
        val last = strokes.last()
        val to = Offset(x, low - high)
        if (last.isNew == isNew) {
            strokes[strokes.lastIndex] = last.copy(points = last.points + to)
        } else {
            strokes += InboxStroke(listOf(last.points.last(), to), isNew)
        }
    }
    for ((at, peak) in seen.withIndex()) {
        val before = seen.getOrNull(at - 1)
        val next = seen.getOrNull(at + 1)
        if (before == null || !before.meets(peak)) go(peak.x - peak.foot, 0f, isNew = false)
        go(peak.x, peak.high, peak.isNew)
        if (next != null && peak.meets(next)) {
            val x = (peak.x + peak.foot + next.x - next.foot) / 2
            go(x, (peak.x + peak.foot - x) / SLOPE, peak.isNew)
        } else {
            go(peak.x + peak.foot, 0f, peak.isNew)
        }
    }
    go(wide, 0f, isNew = false)
    return strokes
}
