package com.dizyx.nockerl.design.components

import androidx.compose.runtime.BroadcastFrameClock
import androidx.compose.runtime.snapshots.Snapshot
import com.dizyx.nockerl.design.components.NockerlTodoState.RUNNING
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.yield
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A message box in which nothing moves asks for no new picture. Otherwise it costs battery for as long as it is on the
 * screen.
 */
class MessageBoxRestTest {
    private val job = NockerlRunningJob("1", "bun run build", ChevronSign)
    private val step = NockerlTodoItem("Write the order", RUNNING)
    private val all = OnLine(running = NockerlRunning(listOf(job)), plan = NockerlPlan(listOf(step)))

    @Test
    fun `it comes to rest while it is open for a tag that has no room with its arrow`() {
        val box = MessageBoxState(all, open = null)
        box.lives {
            box.running.measured(closed = 40.0, open = 63.0, hasRoom = true)
            assertRest("closed")
            box.show(all, BoxContent.JOBS)
            box.running.measured(closed = 40.0, open = 63.0, hasRoom = false)
            assertRest("open")
            assertTrue("its tag stays as long as the box is open for it", box.running.isSeen)
            assertEquals(1.0, box.running.part, 0.0)
            box.show(all, open = null)
            assertRest("closed, and still without room")
            assertEquals("then it goes back into the line", false, box.running.isSeen)
        }
    }

    @Test
    fun `it comes to rest when opening without an arrow, when room arrives and goes, and when closing`() {
        val box = MessageBoxState(all, open = null)
        box.lives {
            box.running.measured(closed = 43.0, open = 43.0, hasRoom = true, hasArrow = false, snapOpen = true)
            assertRest("closed")
            box.show(all, BoxContent.JOBS)
            box.running.measured(closed = 43.0, open = 43.0, hasRoom = true, hasArrow = false, snapOpen = true)
            assertRest("open without arrow")
            assertEquals(43.0, box.widthOf(box.running), 0.01)
            assertEquals(0.0, box.running.arrowPart, 0.01)
            // Room arrives while open: arrow comes and settles.
            box.running.measured(closed = 43.0, open = 66.0, hasRoom = true, hasArrow = true, snapOpen = false)
            assertRest("open with arrow after room arrives")
            assertEquals(66.0, box.widthOf(box.running), 0.1)
            assertEquals(1.0, box.running.arrowPart, 0.01)
            // Room goes away while open: arrow goes and settles.
            box.running.measured(closed = 43.0, open = 43.0, hasRoom = true, hasArrow = false, snapOpen = false)
            assertRest("open without arrow after room goes")
            assertEquals(43.0, box.widthOf(box.running), 0.1)
            assertEquals(0.0, box.running.arrowPart, 0.01)
            // Closing while without arrow comes to rest cleanly.
            box.show(all, open = null)
            box.running.measured(closed = 43.0, open = 43.0, hasRoom = true, hasArrow = false, keepOpen = true)
            assertRest("closed again")
            assertEquals(43.0, box.widthOf(box.running), 0.01)
        }
    }

    @Test
    fun `it comes to rest when the last one goes while something else takes its place`() {
        val (jobs, steps) = all.copy(plan = null) to all.copy(running = null)
        for ((from, to, left) in listOf(
            Triple(BoxContent.JOBS, BoxContent.PLAN, steps),
            Triple(BoxContent.PLAN, BoxContent.JOBS, jobs),
        )) {
            val box = MessageBoxState(all, open = from)
            box.lives {
                assertRest("open for $from")
                box.show(all, to)
                passes(80)
                box.show(left, to)
                assertRest("over to $to")
                assertEquals(to, box.content)
                assertEquals(
                    "only what is there",
                    listOf(left.jobs.size, left.steps.size),
                    listOf(box.rows.size, box.planRows.size),
                )
            }
        }
    }

    private class Clock(
        private val frames: BroadcastFrameClock,
    ) {
        private var now = 0L

        suspend fun passes(milliseconds: Int) =
            repeat(milliseconds / 8) {
                settles()
                now += 8_000_000
                frames.sendFrame(now)
            }

        /** Three seconds are more than every movement takes. */
        suspend fun assertRest(what: String) {
            passes(3_000)
            settles()
            assertEquals("$what: waits for a next picture", false, frames.hasAwaiters)
        }

        private suspend fun settles() {
            Snapshot.sendApplyNotifications()
            repeat(3) { yield() }
        }
    }

    private fun MessageBoxState.lives(does: suspend Clock.() -> Unit) =
        runBlocking {
            val frames = BroadcastFrameClock()
            val lives = launch(frames) { live() }
            Clock(frames).does()
            lives.cancel()
        }
}
