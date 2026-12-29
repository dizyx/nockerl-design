package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.focus.FocusRequester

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

    /** For the keyboard. */
    val focus = FocusRequester()

    /** Where it stands, how much of it is there, and how much of its ring. */
    val along = Moving(0.0)
    val part = Moving(0.0)
    val ring = Moving(0.0)

    /** How much of the line is free before and behind its middle. The ring needs a little more than letters. */
    val free: Double get() = part.at * (sign.kind.free + ring.at * (NAV_AROUND_RING - sign.kind.free))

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
