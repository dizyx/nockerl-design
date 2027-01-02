package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.focus.FocusRequester

/** Everything that the app has put on the line of the message box. */
@Immutable
internal data class OnLine(
    val question: NockerlQuestion? = null,
    val plan: NockerlPlan? = null,
    val running: NockerlRunning? = null,
    val notice: NockerlNotice? = null,
    val stop: StopReply? = null,
) {
    val jobs: List<NockerlRunningJob> get() = running?.jobs.orEmpty()
    val steps: List<NockerlTodoItem> get() = plan?.items.orEmpty()

    /** Whether there is something to open for this. */
    fun has(content: BoxContent?): Boolean =
        when (content) {
            BoxContent.QUESTION -> question != null
            BoxContent.PLAN -> steps.isNotEmpty()
            BoxContent.NOTICE -> notice?.saysMore == true
            BoxContent.JOBS -> jobs.isNotEmpty()
            null -> false
        }
}

/** "Stop", while a reply runs. */
@Immutable
internal data class StopReply(
    val isStopping: Boolean,
    val onStop: () -> Unit,
)

/** What the box can open for. When it should be open for several of them, the first one counts. */
internal enum class BoxContent { QUESTION, PLAN, NOTICE, JOBS }

/**
 * A tag on the line, and what it [says]. It grows out of the line, first as a point, and goes back into it in the same
 * way. Until nobody sees it any more, it still says what it said.
 */
@Stable
internal class TagState<T : Any>(
    says: T?,
) {
    var says by mutableStateOf(says)
        private set

    /** Whether it should be there. */
    var isWanted by mutableStateOf(says != null)
        private set

    /** Whether it has room beside the others. Without any it goes back into the line, until there is some again. */
    private var hasRoom by mutableStateOf(true)
    private val stays: Boolean get() = isWanted && hasRoom

    private val there = Moving(if (says != null) 1.0 else 0.0)

    /** Also while it is just coming or going. */
    var isSeen by mutableStateOf(says != null)
        private set
    val exists: Boolean get() = isWanted || isSeen

    /** How wide it is with its words, in dp, and with an arrow at its end, while the box is open for it. */
    private val closed = Measured()
    private val open = Measured()

    /** Whether the arrow has room while the box is open for this tag. */
    private var wantsArrow by mutableStateOf(false)
    private val arrow = Moving(0.0)

    /** How much of the arrow is shown: 0 without room for it, 1 with it. */
    val arrowPart: Double get() = arrow.at.coerceIn(0.0, 1.0)

    /** Who is in what it opens with the keyboard is here when that closes. */
    val focus = FocusRequester()

    /** How much of it is there: 0 is nothing but the line, and 1 all of it. */
    val part: Double get() = there.at.coerceIn(0.0, 1.0)

    /** The words come last, when they have room. */
    val words: Double get() = softly(there.at, 0.6, 1.0)

    fun show(
        says: T?,
        isWanted: Boolean = true,
    ) {
        if (says != null) this.says = says
        this.isWanted = says != null && isWanted
    }

    /** @param isOpen how far the box is open for it. Not every tag opens something. */
    fun width(isOpen: Double = 0.0): Double {
        val whole = closed.at + (open.at - closed.at) * softly(isOpen, 0.05, 0.85)
        return POINT + (whole - POINT) * softly(there.at, 0.15, 0.95)
    }

    fun measured(
        closed: Double,
        open: Double,
        hasRoom: Boolean,
        hasArrow: Boolean = open > closed,
        keepOpen: Boolean = false,
        snapOpen: Boolean = false,
    ) {
        // What never had any room was never there.
        if (!hasRoom && this.closed.goal == 0.0) {
            there.rest(0.0)
            isSeen = false
        }
        val first = this.closed.goal == 0.0
        this.hasRoom = hasRoom
        this.closed.measured(closed)
        if (!keepOpen) {
            this.open.measured(open)
            wantsArrow = hasArrow
            if (first || snapOpen) {
                this.open.rest()
                arrow.rest(if (hasArrow) 1.0 else 0.0)
            }
        }
    }

    /** @param waits it does not go yet, because the box has to close first. */
    fun step(waits: Boolean) {
        val holds = stays || waits
        there.step(if (holds) 1.0 else 0.0, if (holds) COMES else GOES)
        closed.step()
        open.step()
        arrow.step(if (wantsArrow) 1.0 else 0.0, if (wantsArrow) COMES else GOES)
        isSeen = there.at > UNSEEN
    }

    fun isStill(waits: Boolean): Boolean {
        val goal = if (stays || waits) 1.0 else 0.0
        val arrowGoal = if (wantsArrow) 1.0 else 0.0
        return there.isStill(goal) && closed.isStill(0.1) && open.isStill(0.1) && arrow.isStill(arrowGoal)
    }

    fun rest(waits: Boolean) {
        isSeen = stays || waits
        there.rest(if (isSeen) 1.0 else 0.0)
        closed.rest()
        open.rest()
        arrow.rest(if (wantsArrow) 1.0 else 0.0)
        // The next one begins with its own width.
        if (!isWanted) {
            listOf(closed, open).forEach { it.forget() }
            wantsArrow = false
            arrow.rest(0.0)
        }
    }

    /** Whatever can start a movement. */
    val goals: List<Any?> get() = listOf(stays, closed.goal, open.goal, wantsArrow)

    private companion object {
        /** How wide it is at first, as wide as it is high. */
        const val POINT = 22.0
        const val UNSEEN = 0.01
    }
}

/** A length that was measured. The first time it is taken as it is. When it changes later, it moves there. */
@Stable
internal class Measured {
    var goal by mutableStateOf(0.0)
        private set
    private var of by mutableStateOf<Any?>(null)
    private val now = Moving(0.0)

    val at: Double get() = now.at

    /** The one that it will have for [what]. `null` as long as something else was measured, or nothing. */
    fun goalFor(what: Any?): Double? = goal.takeIf { it > 0 && of == what }

    /** @param of what is so long, when that can be something else later. */
    fun measured(
        length: Double,
        of: Any? = null,
    ) {
        if (goal == 0.0) now.rest(length)
        goal = length
        this.of = of
    }

    fun step() = now.step(goal, if (goal > now.at) COMES else GOES)

    fun isStill(close: Double): Boolean = now.isStill(goal, close)

    fun rest() = now.rest(goal)

    /** It is gone from the screen. */
    fun forget() {
        goal = 0.0
    }
}
