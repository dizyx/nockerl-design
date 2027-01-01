package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import com.dizyx.nockerl.design.components.NockerlTaskState.CANCELLED
import com.dizyx.nockerl.design.components.NockerlTaskState.DONE
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_PROGRESS
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_REVIEW
import com.dizyx.nockerl.design.components.NockerlTaskState.TODO
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.round

/** How the tasks below another one are counted. The part on the web has the same tests. */
class TasksBelowTest {
    private fun some(
        id: String,
        state: NockerlTaskState,
        vararg tasks: NockerlTask,
        waits: Boolean = false,
    ) = NockerlTask(id, "Task $id", state, waits = waits, tasks = tasks.toList())

    private fun short(value: Float) = round(value * 100) / 100

    private fun List<Offset>.said() = joinToString(" ") { (x, y) -> "${short(x)},${short(y)}" }

    /** The two short lines below the line, one after the other. */
    private fun SignDrawing.belowSaid(): String? =
        below?.joinToString("; ") { (points, ink) -> "${points.said()} at ${short(ink)}" }

    /** Everything else that there is of a sign, so one sees that the lines below change nothing of it. */
    private fun SignDrawing.rest(): String =
        listOfNotNull(
            line.said().takeIf { lineInk > 0 },
            gap?.let { "in pieces of ${short(SignDrawing.PIECE - it)} and ${short(it)}" },
            "the ground".takeIf { groundInk > 0 },
            sides?.let { (light, shade) -> "${light.said()} and ${shade.said()}" },
            dot?.let { "a dot of ${short(it)}" },
            arm?.let { "an x of ${short(it)}" },
        ).joinToString("; ")

    private val epic =
        some(
            "1",
            IN_PROGRESS,
            some("2", DONE),
            some("3", IN_REVIEW, waits = true),
            some("4", CANCELLED),
            some("5", TODO, some("6", TODO, waits = true)),
        ).copy(more = NockerlTaskCounts(done = 3))

    @Test
    fun `the steps of a task are its own, and without any they are the tasks right below it`() {
        // One is done and two are open in the list, and three more are done. What is cancelled is no step.
        assertEquals(NockerlTaskSteps(4, 6), epic.itsSteps)
        assertEquals("Task 1, in progress, 4 of 6 done", epic.said())
        val own = NockerlTaskSteps(1, 2)
        assertEquals(own, epic.copy(steps = own).itsSteps)
        assertNull(some("1", TODO).itsSteps)
        assertNull(some("1", TODO, some("2", CANCELLED)).itsSteps)
    }

    @Test
    fun `whoever counts, counts the tasks below others, too`() {
        val tasks = listOf(epic, some("7", TODO))
        assertEquals(listOf("1", "2", "3", "4", "5", "6", "7"), allOf(tasks).map { it.id })
        val counts = countOf(tasks, NockerlTaskCounts(done = 10))
        assertEquals("11 done, 1 in progress, 1 in review, 3 to do, 2 wait for you", counts.said(countWaiting(tasks)))
        assertEquals(listOf(5, 9), listOf(countOf(tasks), countOf(tasks, NockerlTaskCounts(todo = 4))).map { it.open })
        // On the line of the project, each one has its place.
        val shown = TasksToShow.of(tasks, NockerlTaskCounts())
        assertEquals(listOf("task 1", "task 3"), shown.running.map { it.id })
        assertEquals(0.2 + 0.7 * 4 / 6, shown.running.first().rise, 0.001)
        assertEquals(listOf(1, 3), listOf(shown.done, shown.todo))
    }

    @Test
    fun `no open task gets lost with one that is over`() {
        val over = some("a", DONE, epic, some("8", DONE))
        val left = stillOpen(listOf(over, some("b", CANCELLED, some("9", TODO)), some("7", TODO)))
        assertEquals(listOf("1", "9", "7"), left.map { it.id })
        // An epic loses the rows of whatever is over, and not its number.
        assertEquals(listOf("3", "5") to NockerlTaskSteps(4, 6), left.first().run { tasks.map { it.id } to steps })
    }

    @Test
    fun `a task has tasks below it when it has some, or when more counts them`() {
        assertTrue(some("1", TODO, some("2", TODO)).hasTasks)
        assertTrue(some("1", TODO).copy(more = NockerlTaskCounts(done = 5)).hasTasks)
        // The last open one below it is done, and the list leaves its row away. What is left is `more`.
        assertTrue(some("1", TODO).copy(more = NockerlTaskCounts(todo = 1)).hasTasks)
        assertFalse(some("1", TODO).hasTasks)
        assertFalse(some("1", TODO).copy(more = NockerlTaskCounts(done = 0)).hasTasks)
        assertFalse(some("1", TODO).copy(more = NockerlTaskCounts(done = -2)).hasTasks)
    }

    @Test
    fun `a task with tasks below it has two short lines below its line, and they grow out of the middle`() {
        fun below(
            at: Float,
            state: NockerlTaskState = TODO,
        ): String? = SignDrawing.of(SignShape.of(state).copy(below = at)).belowSaid()
        // Nothing at 0, and nothing that nobody would see.
        assertNull(below(0f))
        assertNull(below(0.01f))
        // Halfway there, both of them lie in the middle, and one is as strong as it ever is.
        assertEquals("12.0,28.4 24.0,28.4 at 0.7; 14.5,32.8 21.5,32.8 at 0.45", below(0.5f))
        assertEquals("6.0,28.4 30.0,28.4 at 0.7; 11.0,32.8 25.0,32.8 at 0.45", below(1f))
        // They look the same in every state, and the lower one stands below the box.
        val all = List(NockerlTaskState.entries.size) { below(1f) }
        assertEquals(all, NockerlTaskState.entries.map { below(1f, it) })
        val lower =
            SignDrawing
                .of(SignShape.of(IN_PROGRESS, hasTasks = true))
                .below!!
                .last()
                .first
        assertTrue("the lower one stands below the box", lower.all { it.y > SIGN_HIGH })

        // Without them a sign is drawn exactly as it was.
        fun restOf(
            state: NockerlTaskState,
            hasTasks: Boolean,
        ): String = SignDrawing.of(SignShape.of(state, NockerlTaskSteps(3, 5), hasTasks)).rest()
        assertEquals(
            NockerlTaskState.entries.map { restOf(it, false) },
            NockerlTaskState.entries.map { restOf(it, true) },
        )
        // They are there only when the task has tasks of its own.
        assertEquals(setOf(0f), NockerlTaskState.entries.map { SignShape.of(it).below }.toSet())
        assertEquals(1f, SignShape.of(TODO, hasTasks = true).below)
    }

    @Test
    fun `a sign says that there are tasks below it`() {
        assertEquals(
            "In progress, 3 of 5 done, with tasks below it",
            signSaid(IN_PROGRESS, NockerlTaskSteps(3, 5), waits = false, hasTasks = true),
        )
        assertEquals("Done, with tasks below it", signSaid(DONE, null, waits = false, hasTasks = true))
        // Every state says it at the end, and whatever else it says comes first.
        val each = NockerlTaskState.entries.map { signSaid(it, NockerlTaskSteps(3, 5), waits = false) }
        assertEquals(
            each.map { "$it, with tasks below it" },
            NockerlTaskState.entries.map { signSaid(it, NockerlTaskSteps(3, 5), waits = false, hasTasks = true) },
        )
        assertEquals("To do", signSaid(TODO, null, waits = false, hasTasks = false))
    }
}
