package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlTaskState.IN_PROGRESS
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_REVIEW
import com.dizyx.nockerl.design.components.TasksOnLine.Companion.MOUNTAIN
import com.dizyx.nockerl.design.components.TasksOnLine.Companion.PEAK
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.round

/** Where everything stands on the line of a project. The same table is in the tests of the part on the web. */
class TasksOnLineTest {
    private fun works(vararg all: NockerlTaskSteps?) =
        all.mapIndexed { i, steps -> TaskAtWork("$i", riseOf(IN_PROGRESS, steps)) }

    private fun steps(
        done: Int,
        of: Int,
    ) = NockerlTaskSteps(done, of)

    private val review = TaskAtWork("review", rise = 1.0, isReview = true)
    private val half = works(*Array(8) { steps(1, 2) })

    private fun short(value: Double) = round(value * 10) / 10

    /** How many there are, where the first one stands and how high it is, and the same of the last one. */
    private fun ends(all: List<Pair<Double, Double>>): List<Double> =
        listOf(all.size.toDouble()) +
            listOfNotNull(all.firstOrNull(), all.lastOrNull()).flatMap { (x, high) ->
                listOf(short(x), short(high))
            }

    private fun inShort(line: TasksOnLine) =
        listOf(
            ends(line.mountains.map { it.x to it.high }),
            ends(line.peaks.map { it.x to it.high }),
            listOf(short(line.worked), short(line.todo)),
        )

    private fun shown(
        running: List<TaskAtWork> = emptyList(),
        done: Int = 0,
        todo: Int = 0,
        backlog: Int = 0,
        wide: Int = 396,
    ) = inShort(TasksOnLine.of(TasksToShow(running, done, todo, backlog), wide.toDouble()))

    private val nothing = listOf(0.0)

    @Test
    fun `six are done, and three run`() =
        assertEquals(
            listOf(listOf(6.0, 16.6, 29.0, 162.2, 31.2), listOf(3.0, 202.0, 29.1, 290.0, 46.9), listOf(312.0, 364.0)),
            shown(works(steps(3, 5), steps(8, 9)) + review, done = 6, todo = 2, backlog = 1),
        )

    @Test
    fun `one runs and nobody knows how far it is, and one is done`() {
        assertEquals(
            listOf(nothing, listOf(1.0, 198.0, 20.1, 198.0, 20.1), listOf(396.0, 396.0)),
            shown(works(null)),
        )
        assertEquals(listOf(listOf(1.0, 198.0, 29.0, 198.0, 29.0), nothing, listOf(396.0, 396.0)), shown(done = 1))
    }

    @Test
    fun `four have only just begun`() =
        assertEquals(
            listOf(listOf(12.0, 11.9, 20.9, 213.6, 17.4), listOf(4.0, 240.3, 7.1, 340.9, 7.1), listOf(357.7, 396.0)),
            shown(works(*Array(4) { steps(0, 5) }), done = 12, todo = 3),
        )

    @Test
    fun `four hundred, and the same with little room`() {
        assertEquals(
            listOf(listOf(13.0, 11.9, 20.9, 145.8, 28.1), listOf(8.0, 173.0, 13.1, 329.9, 13.1), listOf(341.2, 368.5)),
            shown(half, done = 330, todo = 30, backlog = 32),
        )
        assertEquals(
            listOf(listOf(7.0, 11.9, 20.9, 72.6, 33.1), listOf(7.0, 99.9, 9.8, 200.7, 9.8), listOf(209.1, 234.5)),
            shown(half, done = 330, todo = 30, backlog = 32, wide = 260),
        )
    }

    @Test
    fun `all forty are done, nobody has begun, and there is nothing`() {
        assertEquals(listOf(listOf(33.0, 11.9, 20.9, 376.4, 34.3), nothing, listOf(396.0, 396.0)), shown(done = 40))
        assertEquals(listOf(nothing, nothing, listOf(0.0, 244.6)), shown(todo = 25, backlog = 15))
        assertEquals(listOf(nothing, nothing, listOf(0.0, 0.0)), shown())
    }

    @Test
    fun `with very many, one peak stands for several, and it says when one of them waits`() {
        val running = half.mapIndexed { i, one -> one.copy(waits = i == 3) }

        fun waiting(wide: Double) =
            TasksOnLine.of(TasksToShow(running, done = 330, todo = 30, backlog = 32), wide).peaks.map { it.waits }
        assertEquals(List(8) { it == 3 }, waiting(396.0))
        // Three have room here. The one in the middle stands for the third to the fifth task, and the fourth one waits.
        assertEquals(listOf(false, true, false), waiting(140.0))
    }

    @Test
    fun `whatever a project has, all of it stands within the width, in its order, and can be seen`() {
        // The same numbers each time, so a failure can be repeated.
        var seed = 7L

        fun upTo(most: Int): Int {
            val now = seed
            seed = seed * 48271 % 2147483647
            return floor(now / 2147483647.0 * (most + 1)).toInt()
        }
        repeat(400) { round ->
            val wide = 80.0 + upTo(900)
            val running =
                List(upTo(if (round % 2 == 1) 4 else 40)) {
                    if (upTo(3) > 0) works(steps(upTo(9), 9)).single() else review
                }
            val all =
                TasksToShow(running, done = upTo(if (round % 3 > 0) 12 else 600), todo = upTo(30), backlog = upTo(30))
            if (running.isEmpty() && all.done + all.todo + all.backlog == 0) return@repeat
            val line = TasksOnLine.of(all, wide)
            val about = "$wide: ${running.size}, ${all.done}, ${all.todo}, ${all.backlog}"
            val feet =
                line.mountains.map { it.x to MOUNTAIN * it.high } + line.peaks.map { it.x to PEAK * it.high }
            assertTrue(about, feet.all { (x, half) -> x - half >= -0.01 && x + half <= wide + 0.01 })
            assertEquals(about, feet.map { it.first }.sorted(), feet.map { it.first })
            assertTrue(about, line.peaks.all { it.high >= 2 })
            // Each part that has a task has some room, and together they are as wide as the line.
            val end = if (all.todo + all.backlog > 0) wide else line.worked
            assertTrue(about, line.worked <= line.todo + 0.01 && line.todo <= wide + 0.01 && abs(end - wide) < 0.01)
            if (all.todo > 0) assertTrue(about, line.todo - line.worked > 8)
            if (all.backlog > 0) assertTrue(about, wide - line.todo > 8)
        }
    }

    @Test
    fun `first the ones that somebody works on, then the ones in review, and after each kind the ones besides`() {
        fun task(
            id: String,
            state: NockerlTaskState,
            waits: Boolean = false,
        ) = NockerlTask(id, "The $id", state, waits = waits)
        val tasks =
            listOf(
                task("look", IN_REVIEW),
                task("map", IN_PROGRESS, waits = true),
                task("old", NockerlTaskState.CANCELLED),
                task("wood", NockerlTaskState.TODO),
                task("path", IN_PROGRESS),
            )
        val all = TasksToShow.of(tasks, NockerlTaskCounts(inProgress = 1, inReview = -2, done = 240))
        assertEquals(listOf("task map", "task path", "IN_PROGRESS 0", "task look"), all.running.map { it.id })
        assertEquals(listOf(true, false, false, false), all.running.map { it.waits })
        assertEquals(listOf(240, 1, 0), listOf(all.done, all.todo, all.backlog))
    }
}
