package com.dizyx.nockerl.design.gallery

import com.dizyx.nockerl.design.components.NockerlProduct
import com.dizyx.nockerl.design.components.NockerlProductMark
import com.dizyx.nockerl.design.components.NockerlTask
import com.dizyx.nockerl.design.components.NockerlTaskCounts
import com.dizyx.nockerl.design.components.NockerlTaskFlag
import com.dizyx.nockerl.design.components.NockerlTaskProject
import com.dizyx.nockerl.design.components.NockerlTaskState.BACKLOG
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_PROGRESS
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_REVIEW
import com.dizyx.nockerl.design.components.NockerlTaskState.TODO
import com.dizyx.nockerl.design.components.NockerlTaskSteps

/** What there is to do around a garden. */
internal object GardenTasks {
    private val greenhouse =
        listOf(
            NockerlTask(
                id = "12",
                name = "The heating believes a broken sensor",
                state = IN_PROGRESS,
                steps = NockerlTaskSteps(3, 5),
                flag = NockerlTaskFlag.HIGH,
                number = "#12",
            ),
            NockerlTask("14", "Water the tomatoes by the weather", IN_PROGRESS, NockerlTaskSteps(6, 9), number = "#14"),
            NockerlTask("9", "A new sensor for the door", IN_REVIEW, number = "#9"),
            NockerlTask(
                id = "21",
                name = "Which beans have room beside the wall in spring",
                state = TODO,
                flag = NockerlTaskFlag.URGENT,
                number = "#21",
            ),
            NockerlTask("30", "A second pane of glass", TODO, number = "#30", note = "in May"),
            NockerlTask("31", "Seeds for the summer", TODO, number = "#31"),
            NockerlTask("33", "Mend the ladder", TODO, number = "#33"),
            NockerlTask("34", "A shelf for the pots", TODO, number = "#34"),
            NockerlTask("40", "A bench in the sun", BACKLOG, number = "#40"),
        )

    /** A few of them, for beside a chat. */
    val inPane =
        listOf(
            greenhouse[0],
            greenhouse[1],
            greenhouse[2].copy(state = TODO),
            greenhouse[3].copy(flag = null),
            greenhouse[4].copy(state = BACKLOG, note = null),
        )

    private val pond =
        listOf(
            NockerlTask(
                id = "3",
                name = "How deep may the new part be?",
                state = IN_PROGRESS,
                steps = NockerlTaskSteps(4, 7),
                waits = true,
                number = "#3",
            ),
            NockerlTask("5", "A quiet pump for the night", IN_PROGRESS, NockerlTaskSteps(1, 3), number = "#5"),
            NockerlTask("6", "A net for the leaves", TODO, number = "#6"),
        )

    private val kitchen =
        listOf(
            NockerlTask("7", "Shelves up to the ceiling", IN_PROGRESS, NockerlTaskSteps(2, 6), number = "#7"),
            NockerlTask("8", "Sharpen the knives", TODO, number = "#8"),
        )

    private val lamp = listOf(NockerlTask("2", "A lamp above the bench", IN_REVIEW, number = "#2"))

    val all =
        listOf(
            NockerlTaskProject("greenhouse", "Greenhouse", greenhouse, NockerlTaskCounts(todo = 14, done = 312)),
            NockerlTaskProject("pond", "Pond", pond, NockerlTaskCounts(done = 24)),
            NockerlTaskProject("kitchen", "Kitchen", kitchen, NockerlTaskCounts(done = 58)),
            NockerlTaskProject(
                id = "voice",
                name = "Voice for the workshop",
                tasks = lamp,
                more = NockerlTaskCounts(done = 7),
                picture = { NockerlProductMark(NockerlProduct.VOICE, contentDescription = null) },
            ),
        )
}
