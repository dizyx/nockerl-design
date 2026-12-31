package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlTaskState.CANCELLED
import com.dizyx.nockerl.design.components.NockerlTaskState.DONE
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_PROGRESS
import com.dizyx.nockerl.design.components.NockerlTaskState.TODO
import org.junit.Assert.assertEquals
import org.junit.Test

/** Which projects have a row among the tasks of all projects, and what stands in it. */
class OpenProjectTest {
    private fun project(
        name: String,
        vararg states: NockerlTaskState,
        letters: String? = null,
    ) = NockerlTaskProject(
        id = name.lowercase(),
        name = name,
        tasks = states.mapIndexed { at, state -> NockerlTask("$at", "Task $at", state, waits = at == 0) },
        letters = letters,
    )

    @Test
    fun `it counts what is open, also what the app has somewhere else, and what waits`() {
        val pond = project("Pond", TODO, IN_PROGRESS, DONE, CANCELLED)
        val more = pond.copy(more = NockerlTaskCounts(backlog = 3, todo = 2, done = 9))
        assertEquals(listOf(2 to 1, 7 to 1), openOf(listOf(pond, more)).map { it.open to it.waiting })
        assertEquals(listOf(0), openOf(listOf(project("Pond", DONE, TODO))).map { it.waiting })
    }

    @Test
    fun `one without an open task is not there, unless the app has some somewhere else`() {
        val over = project("Attic", DONE, CANCELLED)
        assertEquals(emptyList<OpenProject>(), openOf(listOf(over, project("Cellar"))))
        assertEquals(1, openOf(listOf(over.copy(more = NockerlTaskCounts(todo = 1)))).size)
    }

    @Test
    fun `its letters are the own ones, or the ones on the line, or some out of its name`() {
        val projects = listOf("Pond", "Kitchen", "Grapes").map { project(it, TODO) }
        val onLine = mapOf("greenhouse" to "Gr", "pond" to "P2", "grapes" to "Ga")

        fun letters(onLine: Map<String, String>) =
            openOf(listOf(project("Greenhouse", TODO, letters = "GH")) + projects, onLine).map { it.letters }
        assertEquals(listOf("GH", "P2", "Ki", "Ga"), letters(onLine))
        assertEquals(listOf("GH", "Po", "Ki", "Gr"), letters(emptyMap()))
        // Nobody gets other letters because one of them has nothing to do any more.
        val without = openOf(listOf(project("Grape", DONE), projects.last())).single()
        assertEquals("Ga", without.letters)
    }
}
