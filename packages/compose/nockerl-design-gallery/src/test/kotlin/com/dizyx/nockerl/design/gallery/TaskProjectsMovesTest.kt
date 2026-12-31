package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.runComposeUiTest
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
import kotlin.math.abs

/**
 * What moves among the tasks of all projects, and what stands still, picture by picture. One dp is one pixel. In this narrow card,
 * a project is 133 high, and a task 58.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class TaskProjectsMovesTest {
    @Before
    fun host() = declareHostActivity()

    private fun many(
        name: String,
        tasks: Int,
    ) = "$name " + (1..tasks).joinToString(" ") { "-${name.take(2)}$it" }

    private val garden = arrayOf(many("greenhouse", 7), "pond >c -d", "kitchen -f", "attic -g", "cellar -h")

    private fun ComposeUiTest.topOfMore(name: String): Float = onNode(moreOf(name)).fetchSemanticsNode().place.top

    @Test
    fun `whatever is under the finger stays there, while the open one folds up above it`() {
        val app = ProjectsApp(*garden).apply { firstOpen = "greenhouse" }
        app.shown(high = 700) {
            scrollTasks(430f)
            val before = topOfProject("Pond")
            mainClock.autoAdvance = false
            tapProject("Pond")
            val steps = picturesOf { topOfProject("Pond") }
            assertTrue("$before: $steps", steps.all { abs(it - before) < 1 })
            assertEquals("Greenhouse Pond* Kitchen Attic Cellar", projectOrder())
            assertEquals("c d", taskOrder())
        }
    }

    @Test
    fun `at the beginning of the list there is nothing above it, so it goes up smoothly`() {
        val app = ProjectsApp(*garden).apply { firstOpen = "greenhouse" }
        app.shown {
            assertEquals(20f + 2 * 133 + 7 * 58 + 12, topOfProject("Pond") + 132, 1f)
            mainClock.autoAdvance = false
            tapProject("Pond")
            val steps = picturesOf { topOfProject("Pond") to topOfProject("Kitchen") }
            assertEquals(20f + 133 + 1, steps.last().first)
            assertEquals("its own tasks stand above the next one", 20f + 2 * 133 + 1 + 2 * 58 + 12, steps.last().second)
            assertTrue("${steps.map { it.first }}", steps.map { it.first }.largestStep() < 80)
            assertTrue("it never comes back", steps.zipWithNext { one, next -> next.first <= one.first }.all { it })
        }
    }

    @Test
    fun `one that is done folds up, and the eighth one comes in its place`() {
        val app = ProjectsApp(many("greenhouse", 9), "pond -c").apply { firstOpen = "greenhouse" }
        app.shown {
            val before = topOfTask("gr2")
            mainClock.autoAdvance = false
            app.has(many("greenhouse", 9).replace("-gr1 ", "+gr1 "), "pond -c")
            val steps = picturesOf { topOfTask("gr2") to topOfProject("Pond") }
            assertEquals("gr2 gr3 gr4 gr5 gr6 gr7 gr8", taskOrder())
            assertEquals("Greenhouse, 8 open, Expanded", projectsSaid().first())
            assertEquals(before - 58, steps.last().first)
            assertTrue("${steps.map { it.first }}", steps.map { it.first }.largestStep() < 12)
            val below = steps.map { abs(it.second - steps.first().second) }
            assertTrue("what goes and what comes make room for each other: $below", below.all { it < 2 })
        }
    }

    /** How yellow the hand at the end of a row is, from 0 to 1. */
    private fun ComposeUiTest.yellowOf(id: String): Float {
        val hand = onNode(taskRow(id)).fetchSemanticsNode().place.run { Rect(right - 18, top + 6, right, top + 52) }
        return screenshot().colors(hand).maxOf { Color(it).run { red - blue } }
    }

    @Test
    fun `a task that gets another place slides there, and steps back while it passes others`() {
        val app = ProjectsApp("pond -a -b -c -d >e?")
        app.shown {
            val (first, last) = topOfTask("a") to topOfTask("e")
            val before = yellowOf("e")
            mainClock.autoAdvance = false
            app.has("pond >e? -a -b -c -d")
            val steps = picturesOf(many = 70) { topOfTask("e") to yellowOf("e") }
            assertEquals("it begins where it was", last, steps.first().first, 8f)
            assertEquals(first, steps.last().first)
            assertTrue("${steps.map { it.first }}", steps.map { it.first }.largestStep() < 40)
            assertTrue("$before: ${steps.map { it.second }}", steps.minOf { it.second } < before / 2)
            assertEquals("in the end it has all of its ink", before, steps.last().second, 0.02f)
            assertEquals("e a b c d", taskOrder())
        }
    }

    @Test
    fun `a project that gets another place slides there, and the last task of one takes it away`() {
        val app = ProjectsApp("greenhouse -a", "pond -c", "kitchen -f")
        app.shown {
            mainClock.autoAdvance = false
            app.has("kitchen -f", "greenhouse -a", "pond -c")
            val steps = picturesOf { topOfProject("Kitchen") to topOfProject("Greenhouse") }
            assertTrue("${steps.first()}", steps.first().first > 200)
            assertEquals(21f to 21f + 133, steps.last())
            assertTrue(steps.map { it.first }.largestStep() < 60)
            app.has("kitchen -f", "greenhouse +a", "pond -c")
            val folds = picturesOf(many = 40) { topOfProject("Pond") }
            assertEquals("Kitchen Pond", projectOrder())
            assertEquals(21f + 133, folds.last())
            assertTrue("$folds", folds.largestStep() < 30)
        }
    }

    @Test
    fun `whoever has scrolled down reads on, whatever happens above`() {
        val app = ProjectsApp(*garden)
        app.shown(high = 340) {
            scrollTasks(270f)
            val before = topOfProject("Kitchen")
            mainClock.autoAdvance = false
            app.has("shed -s", many("greenhouse", 7), "pond +c +d", "kitchen -f", "attic -g", "cellar -h")
            val steps = picturesOf { topOfProject("Kitchen") }
            assertTrue("$before: $steps", steps.all { abs(it - before) < 1 })
            assertEquals(listOf("Shed", "Greenhouse", "Kitchen"), projectOrder().split(" ").take(3))
        }
    }

    @Test
    fun `whoever folds up the rest still has the button below his finger`() {
        val app = ProjectsApp(many("greenhouse", 20), "pond -c").apply { firstOpen = "greenhouse" }
        app.shown(high = 500) {
            scrollTasks(100_000f)
            tap(moreOf("Greenhouse"))
            waitForIdle()
            assertEquals(20, tasksSaid().size)
            scrollTasks(100_000f)
            val before = topOfMore("Greenhouse")
            mainClock.autoAdvance = false
            tap(moreOf("Greenhouse"))
            val steps = picturesOf { topOfMore("Greenhouse") }
            assertTrue("$before: $steps", steps.all { abs(it - before) < 2 })
            assertEquals(7, tasksSaid().size)
        }
    }

    @Test
    fun `without animations everything is there at once`() {
        val app = ProjectsApp(*garden).apply { firstOpen = "greenhouse" }
        app.shown(system = AnimationScale(0f)) {
            mainClock.autoAdvance = false
            tapProject("Pond")
            picturesOf(many = 3) { projectOrder() }
            assertEquals(20f + 133 + 1, topOfProject("Pond"))
            assertEquals("c d", taskOrder())
            app.has("pond >c -d", "attic -g")
            picturesOf(many = 3) { projectOrder() }
            assertEquals("Pond* Attic", projectOrder())
            assertEquals(21f to 21f + 133 + 2 * 58 + 12, topOfProject("Pond") to topOfProject("Attic"))
        }
    }

    @Test
    fun `an app that shows a task in the place of the card comes back to the same place`() {
        var isThere by mutableStateOf(true)
        val app = ProjectsApp(*garden)
        runComposeUiTest {
            setContent {
                NockerlTheme {
                    val pages = rememberSaveableStateHolder()
                    Box(Modifier.size(403.dp, 500.dp)) {
                        if (isThere) pages.SaveableStateProvider("tasks") { app.Projects() }
                    }
                }
            }
            waitForIdle()
            tapProject("Greenhouse")
            scrollTasks(300f)
            val before = Triple(projectOrder(), taskOrder(), topOfProject("Greenhouse"))
            assertEquals(1f - 300, before.third)
            isThere = false
            waitForIdle()
            assertEquals(emptyList<String>(), projectsSaid())
            isThere = true
            waitForIdle()
            assertEquals(before, Triple(projectOrder(), taskOrder(), topOfProject("Greenhouse")))
        }
    }

    @Test
    fun `of forty projects only the ones near the window exist, and only what has changed is drawn again`() {
        val app = ProjectsApp(*(1..40).map { many("p$it", 15) }.toTypedArray())
        app.shown {
            assertTrue("${projectsSaid().size}", projectsSaid().size in 7..16)
            val drawn = whatIsDrawn()

            fun heads() = drawn.count { it == "TaskProjectHead" }.also { drawn.clear() }
            // The app has asked its server, and has all of them anew.
            app.projects = app.projects.map { one -> one.copy(tasks = one.tasks.map { it.copy() }) }
            waitForIdle()
            assertEquals("nothing is new", 0, heads())
            app.projects =
                app.projects.map { one ->
                    val tasks = one.tasks.map { if (it.id == "p34") it.copy(state = NockerlTaskState.DONE) else it }
                    if (one.id == "p3") one.copy(tasks = tasks) else one
                }
            waitForIdle()
            assertEquals(1, heads())
            assertEquals("P3, 14 open, Collapsed", projectsSaid()[2])
            tapProject("P3")
            assertTrue("one opens, and the others stay as they are", heads() <= 2)
        }
    }
}
