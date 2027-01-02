package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlTaskState.BACKLOG
import com.dizyx.nockerl.design.components.NockerlTaskState.CANCELLED
import com.dizyx.nockerl.design.components.NockerlTaskState.DONE
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_PROGRESS
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_REVIEW
import com.dizyx.nockerl.design.components.NockerlTaskState.TODO

/*
 * How high the peak of a task stands, how many tasks there are of each state, and how all of it sounds. The web has the same
 * numbers and the same words.
 */

/** Whether there is still something to do about it. */
internal val NockerlTaskState.isOpen: Boolean get() = this != DONE && this != CANCELLED

/** Whether somebody still has to do something about it. */
internal val NockerlTask.isWaiting: Boolean get() = waits && state.isOpen

/** All of them, each one with the tasks below it right behind it. */
internal fun allOf(tasks: List<NockerlTask>): List<NockerlTask> =
    if (tasks.all { it.tasks.isEmpty() }) tasks else tasks.flatMap { listOf(it) + allOf(it.tasks) }

/** How many of them wait for whoever reads the list, and of the ones below them. */
internal fun countWaiting(tasks: List<NockerlTask>): Int = allOf(tasks).count { it.isWaiting }

/** What is still open. Whatever is open below a task that is over stands there on its own, so it can't get lost. */
internal fun stillOpen(tasks: List<NockerlTask>): List<NockerlTask> =
    tasks.flatMap { task ->
        val below = stillOpen(task.tasks)
        when {
            !task.state.isOpen -> below
            task.tasks.isEmpty() -> listOf(task)
            else -> listOf(task.copy(steps = task.itsSteps, tasks = below))
        }
    }

/** Its own steps, or the tasks right below it. Whatever is cancelled is none of them. */
internal val NockerlTask.itsSteps: NockerlTaskSteps?
    get() = steps ?: countOf(tasks, more, below = false).run { NockerlTaskSteps(done, all) }.takeIf { it.of > 0 }

/** Whether it has tasks of its own below it: some that it has, or some that `more` counts. */
internal val NockerlTask.hasTasks: Boolean
    get() = tasks.isNotEmpty() || countOf(tasks = emptyList(), more = more, below = false).all > 0

/** Which part of the steps is done, from 0 to 1. Without any steps nobody knows. */
private val NockerlTaskSteps.share: Double?
    get() = if (of > 0) (done / of.toDouble()).coerceIn(0.0, 1.0) else null

/**
 * How high the line of a task stands, from 0 to 1. Whatever has begun can be seen, and only a task in review reaches the top.
 */
internal fun riseOf(
    state: NockerlTaskState,
    steps: NockerlTaskSteps? = null,
): Double =
    when (state) {
        IN_REVIEW, DONE -> 1.0
        IN_PROGRESS -> 0.2 + 0.7 * (steps?.share ?: 0.3)
        BACKLOG, TODO, CANCELLED -> 0.0
    }

/** "3 of 5", as long as it says more than the state does. */
internal fun stepsOf(
    state: NockerlTaskState,
    steps: NockerlTaskSteps?,
): String? =
    when {
        steps == null || steps.of <= 0 -> null
        state == DONE && steps.done >= steps.of -> null
        else -> "${steps.done} of ${steps.of}"
    }

internal val NockerlTaskState.said: String
    get() =
        when (this) {
            BACKLOG -> "in the backlog"
            TODO -> "to do"
            IN_PROGRESS -> "in progress"
            IN_REVIEW -> "in review"
            DONE -> "done"
            CANCELLED -> "cancelled"
        }

private const val WAITS = "waits for you"

private const val WITH_TASKS = "with tasks below it"

/** The sign alone, in words: "In progress, waits for you, 3 of 5 done". */
internal fun signSaid(
    state: NockerlTaskState,
    steps: NockerlTaskSteps?,
    waits: Boolean,
    hasTasks: Boolean = false,
): String =
    listOfNotNull(
        state.said.replaceFirstChar { it.uppercaseChar() },
        WAITS.takeIf { waits && state.isOpen },
        stepsOf(state, steps)?.let { "$it done" },
        WITH_TASKS.takeIf { hasTasks },
    ).joinToString()

/** The whole row, in the order in which it stands there. */
internal fun NockerlTask.said(): String =
    listOfNotNull(
        name,
        state.said,
        WAITS.takeIf { isWaiting },
        flag?.let { "${it.label} priority" },
        stepsOf(state, itsSteps)?.let { "$it done" },
        number,
        note,
    ).filter { it.isNotEmpty() }.joinToString()

/**
 * How many there are of each state, in the list and besides. Cancelled ones don't count.
 *
 * @param below whether the tasks below others count as well.
 */
internal fun countOf(
    tasks: List<NockerlTask>,
    more: NockerlTaskCounts = NockerlTaskCounts(),
    below: Boolean = true,
): NockerlTaskCounts {
    val each = (if (below) allOf(tasks) else tasks).groupingBy { it.state }.eachCount()

    fun all(
        state: NockerlTaskState,
        besides: Int,
    ): Int = maxOf(0, besides) + (each[state] ?: 0)
    return NockerlTaskCounts(
        backlog = all(BACKLOG, more.backlog),
        todo = all(TODO, more.todo),
        inProgress = all(IN_PROGRESS, more.inProgress),
        inReview = all(IN_REVIEW, more.inReview),
        done = all(DONE, more.done),
    )
}

/** How many are still open, and how many there are at all. */
internal val NockerlTaskCounts.open: Int get() = backlog + todo + inProgress + inReview
internal val NockerlTaskCounts.all: Int get() = open + done

/** All of them in one sentence: "4 done, 2 in progress, 7 to do, 1 waits for you". */
internal fun NockerlTaskCounts.said(waiting: Int = 0): String {
    val inOrder =
        listOf(done to DONE, inProgress to IN_PROGRESS, inReview to IN_REVIEW, todo to TODO, backlog to BACKLOG)
            .filter { (many) -> many > 0 }
            .map { (many, state) -> "$many ${state.said}" }
    return (inOrder + listOfNotNull(waitingSaid(waiting))).joinToString()
}

/** "2 wait for you", or nothing. */
private fun waitingSaid(waiting: Int): String? =
    when (waiting) {
        0 -> null
        1 -> "1 waits for you"
        else -> "$waiting wait for you"
    }

/** A project in one sentence, like "Greenhouse, 5 open, 1 waits for you". */
internal fun projectSaid(
    name: String,
    open: Int,
    waiting: Int,
): String = listOfNotNull(name, "$open open", waitingSaid(waiting)).joinToString()
