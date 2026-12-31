package com.dizyx.nockerl.design.gallery

import com.dizyx.nockerl.design.components.NockerlTask
import com.dizyx.nockerl.design.components.NockerlTaskCounts
import com.dizyx.nockerl.design.components.NockerlTaskFlag
import com.dizyx.nockerl.design.components.NockerlTaskState
import com.dizyx.nockerl.design.components.NockerlTaskSteps

/** The tasks of a mountain hut. */
internal object HutTasks {
    val all =
        listOf(
            NockerlTask(
                id = "12",
                name = "The new trail map",
                state = NockerlTaskState.IN_PROGRESS,
                steps = NockerlTaskSteps(3, 5),
                flag = NockerlTaskFlag.HIGH,
                number = "#12",
            ),
            NockerlTask(
                id = "38",
                name = "New windows for the loft",
                state = NockerlTaskState.IN_PROGRESS,
                steps = NockerlTaskSteps(6, 9),
                waits = true,
                number = "#38",
            ),
            NockerlTask(
                id = "9",
                name = "A bench at the lake, there where the old one stood until last winter",
                state = NockerlTaskState.IN_REVIEW,
                steps = NockerlTaskSteps(4, 4),
                number = "#9",
            ),
            NockerlTask(
                id = "21",
                name = "Order wood for the stove",
                state = NockerlTaskState.TODO,
                steps = NockerlTaskSteps(0, 3),
                flag = NockerlTaskFlag.URGENT,
                number = "#21",
            ),
            NockerlTask("22", "Clean the spring", NockerlTaskState.TODO, number = "#22", note = "in May"),
            NockerlTask("30", "A second room under the roof", NockerlTaskState.BACKLOG, number = "#30"),
            NockerlTask("7", "A lock for the back door", NockerlTaskState.DONE, number = "#7"),
            NockerlTask("5", "A swing for the children", NockerlTaskState.CANCELLED),
        )

    /** Nine more are done. */
    val more = NockerlTaskCounts(done = 9)

    /** So many tasks of a larger project, and nobody has written down their names. */
    fun counted(
        running: Int,
        reviews: Int,
        waiting: Int = 0,
    ) = List(running + reviews) {
        val state = if (it < running) NockerlTaskState.IN_PROGRESS else NockerlTaskState.IN_REVIEW
        NockerlTask("$it", "Task $it", state, NockerlTaskSteps(it % 5, 5), waits = it < waiting)
    }
}
