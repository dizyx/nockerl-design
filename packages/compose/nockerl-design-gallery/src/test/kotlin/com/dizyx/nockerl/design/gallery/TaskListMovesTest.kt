package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composer
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.CompositionTracer
import androidx.compose.runtime.InternalComposeTracingApi
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlTaskState
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What moves in a list of tasks, and what stands still, picture by picture. One dp is one pixel, and a row is 58 high. */
@OptIn(ExperimentalTestApi::class, InternalComposeTracingApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class TaskListMovesTest {
    @Before
    fun host() = declareHostActivity()

    private fun many(
        from: Int = 1,
        to: Int = 40,
    ) = (from..to).joinToString(" ") { "-t$it" }

    /** How cyan the name of a row is, from 0 to 1. Only the open one is. */
    private fun ComposeUiTest.cyanOf(id: String): Float {
        val name = onNode(taskRow(id)).fetchSemanticsNode().place.run { Rect(left + 54, top + 6, right, top + 30) }
        return screenshot().colors(name).maxOf { Color(it).run { blue - red } }
    }

    @Test
    fun `one that is done slides to its place, and the others make room for it`() {
        val app = TaskApp(">a >b -c -d +e")
        app.shown {
            mainClock.autoAdvance = false
            app.has(">b -c -d +a +e")
            val steps = picturesOf { topOfTask("a") to topOfTask("b") }
            val (a, b) = steps.map { it.first } to steps.map { it.second }
            assertEquals("it begins where it was", 94f to 152f, a.first() to b.first())
            assertEquals("three rows lower", 268f to 94f, a.last() to b.last())
            assertTrue("step by step: $a", a.largestStep() in 1f..30f)
            assertTrue("a very little too far: $b", b.min() in 92f..94f && b.largestStep() in 1f..12f)
        }
    }

    @Test
    fun `one that passes others steps back while it does`() {
        val app = TaskApp("-a -b -c -d -e").apply { open = "a" }
        app.shown {
            val before = cyanOf("a")
            assertTrue("$before", before > 0.4f)
            mainClock.autoAdvance = false
            app.has("-b -c -d -e -a")
            picturesOf(many = 9) { topOfTask("a") }
            assertTrue("it is on its way: ${topOfTask("a")}", topOfTask("a") in 120f..300f)
            assertTrue("${cyanOf("a")} of $before", cyanOf("a") in before / 8..before / 2)
            picturesOf { topOfTask("a") }
            assertEquals("in the end it has all of its ink", before, cyanOf("a"), 0.02f)
        }
    }

    @Test
    fun `a new one unfolds, one that is gone folds up, and the line of the project goes along`() {
        val app = TaskApp(">a -b -c")
        app.shown {
            mainClock.autoAdvance = false
            app.has(">a -new -b -c")
            val comes = picturesOf { topOfTask("b") }
            assertEquals(152f to 210f, comes.first() to comes.last())
            assertTrue("step by step: $comes", comes.largestStep() in 1f..15f)
            app.has(">a -new -c")
            val goes = picturesOf { topOfTask("c") }
            assertEquals(268f to 210f, goes.first() to goes.last())
            assertTrue("step by step: $goes", goes.largestStep() in 1f..15f)
            app.has(">a -new")
            val line = picturesOf { topOfTask("a") }
            assertEquals("two are too few for a line", 94f to 20f, line.first() to line.last())
            assertTrue("step by step: $line", line.largestStep() in 1f..20f)
        }
    }

    @Test
    fun `whoever has scrolled down reads on, whatever happens above`() {
        val app = TaskApp(many())
        app.shown(high = 500) {
            scrollTasks(1000f)
            val before = taskTops()
            assertTrue("he sees some: $before", before.size in 6..9)
            mainClock.autoAdvance = false
            app.has(">t2 -new -t1 ${many(from = 3)}")
            for (now in picturesOf { taskTops() }) assertEquals(before, now.filterKeys { it in before })
        }
    }

    @Test
    fun `when the first one that he sees goes to another place, the others stay where they are`() {
        for (scrolled in listOf(1000f, 1030f)) {
            val app = TaskApp(many())
            app.shown(high = 500) {
                scrollTasks(scrolled)
                val before = taskTops()
                // At 1000 he sees all of the first one, and at 1030 only half of the one above it.
                val goes = if (scrolled == 1000f) "t17" else "t17".also { assertTrue(topOfTask(it) == -8f) }
                mainClock.autoAdvance = false
                app.has("${many().replace("-$goes ", "")} +$goes")
                val rest = before - goes
                for (now in picturesOf { taskTops() }) assertEquals(rest, now.filterKeys { it in rest })
            }
        }
    }

    @Test
    fun `whatever changes all at once, nothing jumps`() {
        val app = TaskApp(">a? >b =c -d -e -f .g +h +i")
        app.shown {
            mainClock.autoAdvance = false
            app.has(">b =a -e -new -f? .g +c +i +h")
            app.change("e") { it.copy(name = "The e, " + "and what else there is to say about it ".repeat(2)) }
            val all = picturesOf(many = 90) { "a b c e f g h i".split(" ").associateWith { topOfTask(it) } }
            for (id in all.first().keys) {
                val way = all.map { it.getValue(id) }
                assertTrue("$id, step by step: $way", way.largestStep() < 45f)
            }
            assertEquals("b a e new f g c i h", taskOrder())
            assertEquals("e has two lines", 82f, topOfTask("new") - topOfTask("e"))
        }
    }

    @Test
    fun `whoever wants something else in between lets them turn around, and nothing jumps`() {
        val app = TaskApp(">a >b -c -d +e")
        app.shown {
            mainClock.autoAdvance = false
            app.has(">b -c -d +a +e")
            val there = picturesOf(many = 8) { topOfTask("a") }
            app.has(">a >b -c -d +e")
            val back = picturesOf { topOfTask("a") }
            val speed = there.takeLast(2).run { last() - first() }
            assertTrue("it is on its way, and fast: $there", there.last() in 120f..260f && speed > 4)
            assertTrue("it goes on a little: $back", back[1] > there.last())
            assertEquals(94f, back.last())
            assertTrue("step by step: $back", (there + back).largestStep() < 30f)
        }
    }

    @Test
    fun `when a name needs one line more, the rows below make room for it`() {
        val app = TaskApp(">a -b -c")
        app.shown {
            mainClock.autoAdvance = false
            app.change("a") { it.copy(name = "The a, and what else there is to say about it, because it is a lot") }
            val steps = picturesOf { topOfTask("b") }
            assertEquals(152f to 176f, steps.first() to steps.last())
            assertTrue("step by step: $steps", steps.largestStep() in 1f..8f)
        }
    }

    @Test
    fun `without animations everything is there at once`() {
        val app = TaskApp(">a >b -c -d +e")
        app.shown(system = AnimationScale(0f)) {
            mainClock.autoAdvance = false
            app.has(">b -c? -new -d +a +e")
            val steps = picturesOf(many = 10) { listOf("a", "b", "d").map { topOfTask(it) } }
            assertEquals("$steps", 1, steps.drop(3).toSet().size)
            assertEquals(listOf(326f, 94f, 268f), steps.last())
        }
    }

    @Test
    fun `an app that shows a task in the place of the list comes back to the same rows`() {
        val app = TaskApp(many())
        var isOpen by mutableStateOf(false)
        runComposeUiTest {
            setContent {
                NockerlTheme {
                    CompositionLocalProvider(LocalDensity provides Density(1f)) {
                        val kept = rememberSaveableStateHolder()
                        Box(Modifier.size(443.dp, 500.dp)) {
                            if (!isOpen) kept.SaveableStateProvider("tasks") { app.Tasks() }
                        }
                    }
                }
            }
            scrollTasks(1000f)
            val before = taskTops()
            isOpen = true
            waitForIdle()
            isOpen = false
            waitForIdle()
            assertEquals(before, taskTops())
        }
    }

    @Test
    fun `of four hundred only the ones near the window exist, and only what has changed is drawn again`() {
        val drawn = mutableListOf<String>()
        val app = TaskApp(many(to = 400))
        app.shown {
            assertTrue("${tasksSaid().size}", tasksSaid().size in 12..40)
            Composer.setTracer(
                object : CompositionTracer {
                    override fun isTraceInProgress() = true

                    override fun traceEventStart(
                        key: Int,
                        dirty1: Int,
                        dirty2: Int,
                        info: String,
                    ) {
                        drawn += info.substringBefore(" (").substringAfterLast('.')
                    }

                    override fun traceEventEnd() = Unit
                },
            )

            fun rowsDrawn() = drawn.count { it == "NockerlTaskRow" }.also { drawn.clear() }
            // The app has asked its server, and has all of them anew.
            app.tasks = app.tasks.map { it.copy() }
            waitForIdle()
            assertEquals("nothing is new", 0, rowsDrawn())
            app.change("t3") { it.copy(state = NockerlTaskState.IN_PROGRESS) }
            waitForIdle()
            assertEquals(1, rowsDrawn())
            mainClock.autoAdvance = false
            app.has("${many(to = 400).replace("-t3 ", "")} +t3")
            val leaves = picturesOf(many = 80) { onAllNodesOf("t3") }
            assertTrue("it is there until it has left: $leaves", leaves.take(3).all { it == 1 } && leaves.last() == 0)
            assertTrue("${rowsDrawn()} of 400", rowsDrawn() < 8)
            assertTrue(taskOrder().startsWith("t1 t2 t4 t5"))
        }
    }

    private fun ComposeUiTest.onAllNodesOf(id: String): Int = onAllNodes(taskRow(id)).fetchSemanticsNodes().size

    @Test
    fun `the hand grows at the end of the row, and gets small again`() {
        val app = TaskApp(">a -b -c")
        app.shown {
            val row = onNode(taskRow("a")).fetchSemanticsNode().place
            val end = Rect(row.right - 18, row.top + 6, row.right, row.top + 52)

            fun inYellow() = screenshot().colors(end).count { Color(it).run { red > 0.5f && blue < red / 2 } }
            assertEquals(0, inYellow())
            app.change("a") { it.copy(waits = true) }
            waitForIdle()
            assertTrue("${inYellow()}", inYellow() > 20)
            mainClock.autoAdvance = false
            app.change("a") { it.copy(waits = false) }
            val steps = picturesOf(many = 40) { inYellow() }
            assertTrue("not at once: $steps", steps[1] > 0 && steps.last() == 0)
        }
    }

    @Test
    fun `it never goes beyond its room, and scrolls to its end`() {
        val app = TaskApp(many())
        app.shown(high = 500) {
            assertEquals(460, onNode(hasScrollAction()).fetchSemanticsNode().size.height)
            scrollTasks(100_000f)
            assertEquals("t40" to 422f, taskOrder().split(" ").last() to topOfTask("t40"))
        }
    }
}
