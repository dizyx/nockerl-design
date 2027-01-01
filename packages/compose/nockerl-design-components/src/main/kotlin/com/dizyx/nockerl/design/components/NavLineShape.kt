package com.dizyx.nockerl.design.components

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

/*
 * What the line at the side of an app looks like in each moment. It is a string: whoever pulls it makes a peak out of it,
 * with straight sides, and the peak is the same one from small to large. The web can draw it from the same numbers.
 *
 * Everything here is in dp, along the line and away from it, toward the page. So it is the same for a line down the side of
 * a wide screen and for one across the top of a small one.
 */

/** The numbers of the line down the side, and of the one across the top. */
internal enum class NavLineShape(
    /** How far the tip is pulled when the feet are as far away from it as they get. */
    val reach: Double,
    /** How far the feet are away then. */
    val farthest: Double,
    /** With less than 1 they run apart early, so that a name has room after a short pull already. */
    val sooner: Double,
    /** Less than that is no pull. Across the top, one can't read a long name before, and nobody should let go of that. */
    val leastPull: Double,
    /** So far the tip comes out by itself when a finger slides along the line. */
    val comesOut: Double,
) {
    /** There, a name stands beside each sign. So the peak gets nearly flat, and has room for all of them. */
    SIDE(reach = 311.0, farthest = 1700.0, sooner = 1.0, leastPull = NAV_LEAST_PUSH, comesOut = 320.0),

    /** There, only one name has room, in the peak itself. So one still sees that it is a peak. */
    TOP(reach = 131.0, farthest = 560.0, sooner = 0.45, leastPull = 56.0, comesOut = 158.0),
}

/** The peak at rest: how far its tip is away from the line, and how far its feet are away from the tip, along the line. */
internal const val NAV_PEAK_DEEP = 27.0
internal const val NAV_PEAK_HALF = 24.0

/** How far from the line a finger can reach the peak, including a small margin past its tip. */
internal const val NAV_PEAK_TOUCH = 33.0

/** How far the feet of the peak are away from its tip, when that is pulled by so much from its place at rest. */
internal fun NavLineShape.feetAt(pulled: Double): Double =
    NAV_PEAK_HALF * (farthest / NAV_PEAK_HALF).pow((pulled / reach).coerceIn(0.0, 1.0).pow(sooner))

/** A piece of the line, from where to where. */
internal data class NavLinePiece(
    val from: Double,
    val to: Double,
)

/** What is left of a line that is [length] long, when there is a gap for each sign and the peaks stand where they stand. */
internal fun straightPieces(
    length: Double,
    gaps: List<NavLinePiece>,
): List<NavLinePiece> {
    val pieces = mutableListOf<NavLinePiece>()
    var from = 0.0
    for (gap in gaps.sortedBy { it.from }) {
        if (gap.from > from) pieces += NavLinePiece(from, min(gap.from, length))
        from = max(from, gap.to)
        if (from >= length) return pieces
    }
    return pieces + NavLinePiece(from, length)
}

/** A point of the line: how far along it, and how far away from it, toward the page. */
internal data class NavLinePoint(
    val along: Double,
    val away: Double,
)

/**
 * A peak of the line: where its tip is, along the line, how far that is away, and how far the foot in front of the tip and
 * the one behind it are away from that.
 */
internal data class NavLinePeak(
    val at: Double,
    val deep: Double = NAV_PEAK_DEEP,
    val before: Double = NAV_PEAK_HALF,
    val after: Double = before,
) {
    /** What it takes of the line. */
    val span: NavLinePiece get() = NavLinePiece(at - before, at + after)
}

/**
 * The peak across the top of a screen that is so [wide], with its feet [half] away. Close to an edge, one half of it is
 * outside. As long as it is small, the other half gets what is missing there, so that a name has room in it.
 */
internal fun peakAcross(
    at: Double,
    pulled: Double,
    half: Double,
    wide: Double,
): NavLinePeak {
    val gives = 1 - softly(pulled, 60.0, NavLineShape.TOP.reach)
    return NavLinePeak(
        at = at,
        deep = NAV_PEAK_DEEP + pulled,
        before = half + max(0.0, half - (wide - at)) * gives,
        after = half + max(0.0, half - at) * gives,
    )
}

/**
 * The line from point to point, in as many pieces as it has. What it goes out of and into beside a peak is one piece with
 * it, so that its feet are corners, too.
 */
internal fun lineWithPeaks(
    length: Double,
    gaps: List<NavLinePiece>,
    peaks: List<NavLinePeak>,
): List<List<NavLinePoint>> {
    val spans = peaks.sharedSpans()
    val straight =
        straightPieces(length, gaps + spans).map { listOf(NavLinePoint(it.from, 0.0), NavLinePoint(it.to, 0.0)) }
    val pointed =
        peaks.zip(spans) { peak, (from, to) ->
            listOf(NavLinePoint(from, 0.0), NavLinePoint(peak.at, peak.deep), NavLinePoint(to, 0.0))
        }
    val pieces = mutableListOf<List<NavLinePoint>>()
    for (next in (straight + pointed).sortedBy { it.first().along }) {
        val last = pieces.lastOrNull()
        if (last?.last() == next.first()) pieces[pieces.lastIndex] = last + next.drop(1) else pieces += next
    }
    return pieces
}

/** What each peak takes of the line. Two that come close share a foot, or the line would go back along itself there. */
private fun List<NavLinePeak>.sharedSpans(): List<NavLinePiece> {
    val spans = map { it.span }.toTypedArray()
    for ((last, next) in indices.sortedBy { this[it].at }.zipWithNext()) {
        val foot = (spans[next].from + spans[last].to) / 2
        if (spans[next].from >= foot) continue
        spans[last] = spans[last].copy(to = foot)
        spans[next] = spans[next].copy(from = foot)
    }
    return spans.asList()
}

/**
 * What is left of a peak when an [other] one is close, like the one of a second page when the first one comes by. It makes
 * room for that, and grows again behind it.
 *
 * @param part how much of it is there, from 0 to 1.
 */
internal fun NavLinePeak.secondBeside(
    other: NavLinePeak,
    part: Double,
): NavLinePeak? {
    val foot = if (at < other.at) other.before else other.after
    val isThere = (other.deep / NAV_PEAK_DEEP).coerceIn(0.0, 1.0)
    val left = part * (1 - isThere * (1 - softly(abs(at - other.at), foot, foot + NAV_PEAK_HALF)))
    return if (left > 0.01) copy(deep = deep * left, before = before * left, after = after * left) else null
}

/**
 * The sign that a finger is at, and nothing when none is close. It has to be a little closer than the last one, so that
 * nothing flickers between the two.
 */
internal fun <T> signAt(
    finger: Double,
    places: Map<T, Double>,
    last: T?,
): T? {
    val (closest, at) = places.minByOrNull { abs(it.value - finger) } ?: return null
    val away = abs(at - finger)
    val awayFromLast = places[last]?.let { abs(it - finger) } ?: Double.MAX_VALUE
    return (if (awayFromLast < away + STAYS) last else closest).takeIf { away <= CLOSE }
}

/** How large a name is, from 0, as in a list, to 1, when the finger is right at it. Its neighbors are a quarter of the way. */
internal fun largeAt(away: Double): Double {
    val steps = abs(away) / NAV_PITCH
    return if (steps < 1) 1 - (1 - NEIGHBOR) * softly(steps, 0.0, 1.0) else NEIGHBOR * (1 - softly(steps, 1.0, 2.0))
}

/** What happens when the finger lets go. */
internal sealed interface NavLineLetsGo<out T> {
    /** Everything is as before. */
    data object Back : NavLineLetsGo<Nothing>

    /** The line stays pulled out, and the names stay with it. */
    data object StaysOut : NavLineLetsGo<Nothing>

    /** To the page of this sign. */
    data class To<T>(
        val sign: T,
    ) : NavLineLetsGo<T>
}

/**
 * Whoever brings the finger back takes everything back.
 *
 * @param away how far the finger is away from the line.
 * @param slides whether it goes along the line. Then the names come by themselves, and stay with nobody.
 */
internal fun <T> NavLineShape.letsGo(
    away: Double,
    slides: Boolean,
    sign: T?,
    isOpen: (T) -> Boolean,
): NavLineLetsGo<T> {
    val goal = sign?.takeUnless(isOpen)
    return when {
        if (slides) goal == null else away < leastPull -> NavLineLetsGo.Back
        goal == null -> NavLineLetsGo.StaysOut
        else -> NavLineLetsGo.To(goal)
    }
}

/**
 * The line right after somebody has let go of it: the tip swings back to its place at rest, a little too far and back, like
 * a string, and the feet run together meanwhile.
 *
 * @param pulled how far the tip was pulled from its place at rest.
 * @param staysOut whether the line comes after it, and stays there. Then nothing swings.
 */
internal class NavLineLetGo(
    pulled: Double,
    private val shape: NavLineShape,
    private val staysOut: Boolean = false,
) {
    private val tip = Moving(pulled)
    private val wide = Moving((pulled / shape.reach).coerceIn(0.0, 1.0))

    /** How far the tip is still away from its place at rest. It gets a little less than nothing for a moment. */
    val pulled: Double get() = tip.at

    /** How far the feet are away from the tip. */
    val feet: Double get() = shape.feetAt(wide.at * shape.reach)

    val isStill: Boolean get() = tip.isStill(0.0, close = 0.05) && wide.isStill(0.0)

    /** One thousandth of a second further. */
    fun step() {
        tip.step(0.0, if (staysOut) NAV_STAYS_OUT else SNAPS)
        wide.step(0.0, if (staysOut) NAV_STAYS_OUT else FEET)
    }
}

/** A string that swings once. The feet follow it without swinging, or the peak would turn around. */
private val SNAPS = Pull(666.0, 0.58)
private val FEET = Pull(900.0, 1.0)

/** The peak runs along the line to another sign after a tap, and the line stays pulled out at its place. */
internal val NAV_RUNS_ALONG = Pull(420.0, 0.9)
internal val NAV_STAYS_OUT = Pull(380.0, 0.9)

/** How far a finger can be away from a sign, and how much closer another one has to be than the last one. */
private const val CLOSE = 38.0
private const val STAYS = 4.0

/** The neighbors of what the finger is at are larger than the other names, so that one sees where it goes. */
private const val NEIGHBOR = 0.25

/** Less than that is no push, only a finger that was not still. */
internal const val NAV_LEAST_PUSH = 40.0
