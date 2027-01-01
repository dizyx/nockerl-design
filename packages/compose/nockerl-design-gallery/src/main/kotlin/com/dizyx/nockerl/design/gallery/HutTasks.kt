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

    /** One that holds others, and in one of them there is another one. In the second one something waits. */
    val roof =
        listOf(
            NockerlTask(
                id = "50",
                name = "A new roof for the hut, before the first snow",
                state = NockerlTaskState.IN_PROGRESS,
                number = "#50",
                tasks =
                    listOf(
                        NockerlTask("51", "Order the shingles", NockerlTaskState.IN_REVIEW, number = "#51"),
                        NockerlTask(
                            id = "52",
                            name = "Take the old roof down, and keep whatever still is good for the shed",
                            state = NockerlTaskState.IN_PROGRESS,
                            number = "#52",
                            tasks =
                                listOf(
                                    NockerlTask("53", "A long ladder", NockerlTaskState.DONE, number = "#53"),
                                    NockerlTask("54", "Who has a day?", NockerlTaskState.TODO, waits = true),
                                ),
                        ),
                        NockerlTask("55", "A gutter", NockerlTaskState.TODO, number = "#55"),
                    ),
                more = NockerlTaskCounts(done = 3),
            ),
            NockerlTask(
                id = "60",
                name = "Everything for the winter",
                state = NockerlTaskState.IN_PROGRESS,
                number = "#60",
                tasks = listOf(NockerlTask("61", "Which stove?", NockerlTaskState.TODO, waits = true)),
                more = NockerlTaskCounts(done = 5),
            ),
            NockerlTask("9", "A bench at the lake", NockerlTaskState.IN_REVIEW, number = "#9"),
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
