package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/** Where everything on the line has to stand on a screen of this size. All of it in dp from the edges of the screen. */
@Immutable
internal data class NavLineRoom(
    val shape: NavLineShape,
    val width: Double,
    val height: Double,
    /** Where the line is: so far from the side, or from the top. */
    val base: Double,
    /** Where it is when it stays pulled out, and whether the page then stands beside it. */
    val outBase: Double,
    val isBeside: Boolean,
    /** Where it is with the list of all projects. */
    val allBase: Double,
    /** What the system needs above it. */
    val top: Double,
    /** Where the page begins, and how much room beside the line that is. */
    val strip: Double,
    /** How much larger the signs are, with large letters. */
    val grown: Double,
    /** The middle of each sign, along the line. */
    val at: Map<String, Double>,
    /** Whoever has no room. */
    val hidden: List<NavSign>,
) {
    fun placeOf(id: String): Double = at[id] ?: at[NAV_DOTS.id] ?: at.values.first()

    fun isSameScreenAs(other: NavLineRoom): Boolean =
        copy(at = emptyMap(), hidden = emptyList()) == other.copy(at = emptyMap(), hidden = emptyList())
}

/** The line in one moment, in dp. */
internal class NavLineNow(
    /** Where it is: so far from the side, or from the top. */
    val base: Double,
    /** Where the tip of its peak is, along the line. */
    val along: Double,
    /** How far that is pulled from its place at rest, and how far the feet of the peak are away from it. */
    val pulled: Double,
    val feet: Double,
    /** How much one sees of the ground with the names. */
    val solid: Double,
    /** How much larger the name is that the finger is at, from 0 to 1. */
    val large: Double,
    /** How far the whole line is pulled out, from 0 to 1: with the names, and with all projects. */
    val out: Double,
    val all: Double,
) {
    /** How much one sees of the names that stay, and of all projects. What was there before goes first. */
    val namesSeen: Float get() = (softly(out, HALF_GONE, 1.0) * (1 - softly(all, 0.0, HALF_GONE))).toFloat()
    val allSeen: Float get() = softly(all, HALF_GONE, 1.0).toFloat()

    /** Across the top, the signs go before their names come. */
    val acrossSeen: Float get() = (1 - softly(maxOf(out, all), 0.0, HALF_GONE)).toFloat()

    private companion object {
        const val HALF_GONE = 0.35
    }
}

/** A sign on the line, also while it comes or goes. */
@Stable
internal class NavSignState(
    sign: NavSign,
) {
    var sign by mutableStateOf(sign)

    /** Whether the app still has it. */
    var isThere = true

    /** Whether one sees it, and its ring. */
    var isSeen by mutableStateOf(true)
    var hasRing by mutableStateOf(false)

    /** Where it stands, how much of it is there, and how much of its ring. */
    val along = Moving(0.0)
    val part = Moving(0.0)
    val ring = Moving(0.0)

    /** How much of the line is free before and behind its middle. The ring needs a little more than letters. */
    val free: Double get() = part.at * (sign.kind.free + ring.at * (AROUND_RING - sign.kind.free))

    fun step(
        goal: Double?,
        works: Boolean,
    ) {
        if (goal != null) along.step(goal, NAV_RUNS_ALONG)
        part.step(if (goal != null) 1.0 else 0.0, if (goal != null) COMES else GOES)
        ring.step(if (works) 1.0 else 0.0, COMES)
        hasRing = works || ring.at > 0.01
    }

    fun isStill(
        goal: Double?,
        works: Boolean,
    ): Boolean =
        (goal == null || along.isStill(goal, close = 0.05)) &&
            part.isStill(if (goal != null) 1.0 else 0.0) &&
            ring.isStill(if (works) 1.0 else 0.0)

    fun rest(
        goal: Double?,
        works: Boolean,
    ) {
        if (goal != null) along.rest(goal)
        part.rest(if (goal != null) 1.0 else 0.0)
        ring.rest(if (works) 1.0 else 0.0)
        isSeen = goal != null
        hasRing = works
    }
}

/** So much is free around a ring: the line ends in the middle of its edge. */
private const val AROUND_RING = 17.75
