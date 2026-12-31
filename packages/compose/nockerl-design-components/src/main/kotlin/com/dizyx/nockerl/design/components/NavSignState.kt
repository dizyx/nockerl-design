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

    /** In somebody's hand it is so far away from the other signs, toward the page, and has come up from between them. */
    val away = Moving(0.0)
    private val up = Moving(0.0)

    /** How far it has come up, from 0 to 1, and how much of a disc of its own is there. A row has a card for that. */
    val inHand: Double get() = up.at.coerceIn(0.0, 1.0)
    val disc: Double get() = if (isRow) 0.0 else inHand

    /** Whether its whole row comes up with it, or the sign alone. */
    var isRow by mutableStateOf(false)

    /** Whether it lies above all others, as long as one sees anything of that. A row has a card of its own then. */
    var isAbove by mutableStateOf(false)
        private set
    val hasCard: Boolean get() = isAbove && isRow

    /** How much larger it is in somebody's hand. A row is as large as before. */
    val grows: Double get() = if (isRow) 1.0 else 1 + HELD_GROWS * up.at

    /** How much of the line is free before and behind its middle. The ring needs a little more than letters. */
    val free: Double get() = part.at * (1 - inHand) * (sign.free + ring.at * (NAV_AROUND_RING - sign.free))

    /**
     * One thousandth of a second further.
     *
     * @param goal its place. Whoever has none leaves where he is.
     * @param isHeld whether somebody holds it. Then his finger says where it is.
     */
    fun step(
        goal: Double?,
        works: Boolean,
        isHeld: Boolean,
    ) {
        if (goal != null && !isHeld) {
            along.step(goal, NAV_RUNS_ALONG)
            away.step(0.0, NAV_RUNS_ALONG)
        }
        up.step(if (isHeld) 1.0 else 0.0, COMES)
        part.step(if (goal != null) 1.0 else 0.0, if (goal != null) COMES else GOES)
        ring.step(if (works) 1.0 else 0.0, COMES)
        hasRing = works || ring.at > 0.01
        isAbove = isHeld || up.at != 0.0 || away.at != 0.0
    }

    fun isStill(
        goal: Double?,
        works: Boolean,
        isHeld: Boolean,
    ): Boolean =
        (goal == null || isHeld || along.isStill(goal, close = 0.05) && away.isStill(0.0, close = 0.05)) &&
            up.isStill(if (isHeld) 1.0 else 0.0) &&
            part.isStill(if (goal != null) 1.0 else 0.0) &&
            ring.isStill(if (works) 1.0 else 0.0)

    fun rest(
        goal: Double?,
        works: Boolean,
        isHeld: Boolean,
    ) {
        if (goal != null && !isHeld) {
            along.rest(goal)
            away.rest(0.0)
        }
        up.rest(if (isHeld) 1.0 else 0.0)
        part.rest(if (goal != null) 1.0 else 0.0)
        ring.rest(if (works) 1.0 else 0.0)
        isSeen = goal != null
        hasRing = works
        isAbove = isHeld
    }
}
