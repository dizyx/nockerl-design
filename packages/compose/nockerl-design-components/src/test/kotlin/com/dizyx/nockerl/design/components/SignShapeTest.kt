package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import com.dizyx.nockerl.design.components.NockerlTaskState.BACKLOG
import com.dizyx.nockerl.design.components.NockerlTaskState.CANCELLED
import com.dizyx.nockerl.design.components.NockerlTaskState.DONE
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_PROGRESS
import com.dizyx.nockerl.design.components.NockerlTaskState.IN_REVIEW
import com.dizyx.nockerl.design.components.NockerlTaskState.TODO
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.round

/** The sign of a task: each state has a shape of its own, one sees how much is done, and between two states nothing jumps. */
class SignShapeTest {
    private fun drawn(
        state: NockerlTaskState,
        steps: NockerlTaskSteps? = null,
    ) = SignDrawing.of(SignShape.of(state, steps))

    private fun List<Offset>.said() = joinToString(" ") { (x, y) -> "${short(x)},${short(y)}" }

    private fun short(value: Float) = round(value * 100) / 100

    /** Everything that there is of it, one after the other. */
    private fun SignDrawing.said(): String =
        listOfNotNull(
            line.said().takeIf { lineInk > 0 },
            gap?.let { "in pieces of ${short(SignDrawing.PIECE - it)} and ${short(it)}" },
            "the ground".takeIf { groundInk > 0 },
            sides?.let { (light, shade) -> "${light.said()} and ${shade.said()}" },
            dot?.let { "a dot of ${short(it)}" },
            arm?.let { "an x of ${short(it)}" },
        ).joinToString("; ")

    @Test
    fun `at rest, each state has a shape of its own`() {
        val flat = "1.0,24.0 35.0,24.0"
        assertEquals(flat, drawn(TODO).said())
        assertEquals("$flat; in pieces of 3.0 and 3.2", drawn(BACKLOG).said())
        assertEquals("$flat; an x of 4.0", drawn(CANCELLED).said())
        assertEquals(
            "1.0,24.0 10.87,24.0 18.0,11.6 25.13,24.0 35.0,24.0",
            drawn(IN_PROGRESS, NockerlTaskSteps(3, 5)).said(),
        )
        assertEquals("1.0,24.0 6.5,24.0 18.0,4.0 29.5,24.0 35.0,24.0; a dot of 2.2", drawn(IN_REVIEW).said())
        // The line below the mountain is flat, and each side of it is a triangle up to the top.
        val sides = "6.5,24.0 18.0,4.0 18.0,4.0 21.0,24.0 and 29.5,24.0 18.0,4.0 18.0,4.0 21.0,24.0"
        assertEquals("the ground; $sides", drawn(DONE).said())
    }

    @Test
    fun `one sees how much is done, and anything that has begun is no flat line`() {
        val highs = (0..9).map { riseOf(IN_PROGRESS, NockerlTaskSteps(it, 9)) * 20 }
        assertEquals(listOf(4.0, 18.0), listOf(highs.first(), highs.last()).map { round(it * 10) / 10 })
        assertTrue(highs.zipWithNext { one, next -> next - one }.all { it > 1.5 })
        // Beside a word, at two thirds of the size, one of nine and eight of nine are still far apart.
        assertTrue((highs[8] - highs[1]) * 2 / 3 > 7)
        // What an app sends by mistake is no reason for a broken drawing.
        val wrong = listOf(null, NockerlTaskSteps(0, 0), NockerlTaskSteps(7, 5), NockerlTaskSteps(-1, 5))
        assertEquals(listOf(0.41, 0.41, 0.9, 0.2), wrong.map { round(riseOf(IN_PROGRESS, it) * 100) / 100 })
    }

    @Test
    fun `between any two states, everything moves only a little from one picture to the next`() {
        fun numbers(one: SignDrawing): List<Float> =
            listOf(
                one.line.minOf { it.y },
                one.lineInk * 4,
                one.groundInk * 4,
                one.sides?.let { (light) -> 24 - light.minOf { it.y } } ?: 0f,
                one.dot ?: 0f,
                one.arm ?: 0f,
                one.gap ?: 0f,
                one.below?.let { (upper) -> upper.first.first().x } ?: SignDrawing.MIDDLE,
            )

        fun SignShape.all() = listOf(rise, dot, gaps, cross, filled, below)
        for (from in NockerlTaskState.entries) {
            for (to in NockerlTaskState.entries) {
                val begin = SignShape.of(from, NockerlTaskSteps(1, 9), hasTasks = true).all()
                val end = SignShape.of(to, NockerlTaskSteps(8, 9), hasTasks = false).all()
                val pictures =
                    (0..100).map { percent ->
                        val now = begin.zip(end) { one, other -> one + (other - one) * percent / 100 }
                        numbers(SignDrawing.of(SignShape(now[0], now[1], now[2], now[3], now[4], now[5])))
                    }
                val steps = pictures.zipWithNext { one, next -> one.zip(next) { a, b -> abs(a - b) }.max() }
                assertTrue("$from to $to: ${steps.max()}", steps.max() <= 0.6f)
            }
        }
    }

    @Test
    fun `what it says`() {
        fun said(
            state: NockerlTaskState,
            done: Int? = null,
            of: Int = 5,
            waits: Boolean = false,
        ) = signSaid(state, done?.let { NockerlTaskSteps(it, of) }, waits)
        val each = listOf("In the backlog", "To do", "In progress", "In review", "Done", "Cancelled")
        assertEquals(each, NockerlTaskState.entries.map { said(it) })
        assertEquals("In progress, 3 of 5 done", said(IN_PROGRESS, 3))
        assertEquals(listOf("Done", "Done, 4 of 5 done"), listOf(said(DONE, 5), said(DONE, 4)))
        assertEquals("To do", said(TODO, 0, of = 0))
        assertEquals("0 of 4", stepsOf(TODO, NockerlTaskSteps(0, 4)))
        // What is over waits for nobody, also when the app has not told it yet.
        val waiting = each.take(4).map { "$it, waits for you" } + each.drop(4)
        assertEquals(waiting, NockerlTaskState.entries.map { said(it, waits = true) })
        assertEquals("In progress, waits for you, 3 of 5 done", said(IN_PROGRESS, 3, waits = true))
    }

    @Test
    fun `how many there are of each, in one sentence`() {
        val tasks = listOf(DONE, IN_REVIEW, CANCELLED).map { NockerlTask("$it", "The $it", it) }
        val counts = countOf(tasks, NockerlTaskCounts(done = 240, backlog = 12))
        assertEquals("241 done, 1 in review, 12 in the backlog", counts.said())
        assertEquals(listOf(13, 254), listOf(counts.open, counts.all))
        val running = NockerlTaskCounts(inProgress = 3)
        assertEquals("3 in progress, 1 waits for you", running.said(waiting = 1))
        assertEquals("3 in progress, 2 wait for you", running.said(waiting = 2))
        assertEquals("", NockerlTaskCounts().said())
    }

    @Test
    fun `a whole row, in the order in which it stands there`() {
        val task =
            NockerlTask(
                id = "12",
                name = "The new trail map",
                state = IN_PROGRESS,
                steps = NockerlTaskSteps(3, 5),
                flag = NockerlTaskFlag.HIGH,
                number = "#12",
                note = "in May",
            )
        assertEquals("The new trail map, in progress, High priority, 3 of 5 done, #12, in May", task.said())
        assertEquals("The new trail map, done", NockerlTask("12", task.name, DONE, NockerlTaskSteps(5, 5)).said())
        assertEquals(
            "The new trail map, in review, waits for you, Urgent priority",
            NockerlTask("12", task.name, IN_REVIEW, waits = true, flag = NockerlTaskFlag.URGENT, note = "").said(),
        )
    }
}
