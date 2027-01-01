package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlTaskState.CANCELLED
import com.dizyx.nockerl.design.components.NockerlTaskState.DONE
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_PROGRESS
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_REVIEW
import com.dizyx.nockerl.design.components.NockerlTaskState.TODO
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** How the tasks below another one are counted. The part on the web has the same tests. */
class TasksBelowTest {
    private fun some(
        id: String,
        state: NockerlTaskState,
        vararg tasks: NockerlTask,
        waits: Boolean = false,
    ) = NockerlTask(id, "Task $id", state, waits = waits, tasks = tasks.toList())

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
}
