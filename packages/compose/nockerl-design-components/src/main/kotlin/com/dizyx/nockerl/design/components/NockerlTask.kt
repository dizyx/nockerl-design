package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable

/** Where a task stands. The sign before its name shows it. */
enum class NockerlTaskState {
    /** For some day. Its sign is the line in pieces. */
    BACKLOG,

    /** Nobody has begun. Its sign is the flat line. */
    TODO,

    /** Somebody works on it. Its sign is a peak, which rises with every step that is done. */
    IN_PROGRESS,

    /** The work is done, and somebody looks at it. Its sign is the highest peak, with a dot in it. */
    IN_REVIEW,

    /** There is nothing more to do. Its sign is a gray mountain. */
    DONE,

    /** Nobody will do it. Its sign is the flat line, with an x above it. */
    CANCELLED,
}

/**
 * For a task that matters more than others.
 *
 * @property label the word beside the flag.
 */
enum class NockerlTaskFlag(
    val label: String,
) {
    /** Orange. */
    HIGH("High"),

    /** Red. */
    URGENT("Urgent"),
}

/**
 * How much of a task is done.
 *
 * @property done how many of its steps are done.
 * @property of how many there are.
 */
@Immutable
data class NockerlTaskSteps(
    val done: Int,
    val of: Int,
)

/**
 * One task in a [NockerlTaskList].
 *
 * @property id `onOpen` and `onHold` are called with it.
 * @property name what there is to do. It has two lines at most in the list.
 * @property state where it stands. The sign before the name shows it.
 * @property steps how many of its steps are done, and how many there are. The more are done, the higher its peak is. Without it,
 *   the tasks below it are counted.
 * @property waits it waits for whoever reads the list. Its line is yellow, and a yellow hand stands at the end of its row.
 *   One that is done or cancelled waits for nobody.
 * @property flag for a task that matters more than others. `URGENT` is red, and `HIGH` is orange.
 * @property number its number, as the app writes it, like "#12".
 * @property note one more short text at the end, like a day, or who works on it.
 * @property tasks the tasks below it, in the order in which they stand. In a list, an arrow at the end of its row shows and
 *   hides them.
 * @property more how many more there are below it that [tasks] does not have, like `NockerlTaskCounts(done = 5)`. The `more` of
 *   the list has them, too.
 */
@Immutable
data class NockerlTask(
    val id: String,
    val name: String,
    val state: NockerlTaskState,
    val steps: NockerlTaskSteps? = null,
    val waits: Boolean = false,
    val flag: NockerlTaskFlag? = null,
    val number: String? = null,
    val note: String? = null,
    val tasks: List<NockerlTask> = emptyList(),
    val more: NockerlTaskCounts = NockerlTaskCounts(),
)

/**
 * How many tasks there are of each state, for those that a list does not have. The line of the project counts them, too.
 *
 * @property backlog how many are for some day.
 * @property todo how many nobody has begun.
 * @property inProgress on how many somebody works.
 * @property inReview at how many somebody looks.
 * @property done how many are done.
 */
@Immutable
data class NockerlTaskCounts(
    val backlog: Int = 0,
    val todo: Int = 0,
    val inProgress: Int = 0,
    val inReview: Int = 0,
    val done: Int = 0,
)
