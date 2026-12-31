package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** A task that holds others: what its arrow does, what somebody hears, and what moves meanwhile. A row is 58 high. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class TasksBelowTest {
    @Before
    fun host() = declareHostActivity()

    /** Between two others. Three of its tasks are in the list, and one of them waits. */
    private val roof = ">map >roof(=tiles -color? +ladder) -wood"

    private fun ComposeUiTest.placeOf(what: SemanticsMatcher): Rect = onNode(what).fetchSemanticsNode().place

    private fun ComposeUiTest.can(what: SemanticsMatcher) =
        onNode(what).fetchSemanticsNode().config.let {
            listOfNotNull(
                "expand".takeIf { _ -> SemanticsActions.Expand in it },
                "collapse".takeIf { _ -> SemanticsActions.Collapse in it },
            )
        }

    @Test
    fun `an arrow shows the tasks below one and hides them again, and a tap on the row opens the task itself`() {
        val app = TaskApp(roof)
        app.shown {
            assertEquals("map roof wood", taskOrder())
            tap(arrowOf("roof"))
            assertEquals("map roof tiles color ladder wood", taskOrder())
            tap(taskRow("roof"))
            tap(taskRow("color"))
            onNode(taskRow("tiles")).performTouchInput { longClick() }
            waitForIdle()
            assertEquals(listOf("open roof", "open color", "hold tiles"), app.asked)
            tap(arrowOf("roof"))
            assertEquals("map roof wood", taskOrder())
            assertEquals(listOf(listOf("roof"), emptyList()), app.heard)
        }
    }

    @Test
    fun `a screen reader hears what it holds, and who of them waits`() {
        turnScreenReaderOn()
        TaskApp(roof).shown {
            assertEquals("The roof, in progress, waits for you, 1 of 3 done, #roof", onNode(taskRow("roof")).said())
            assertEquals("Tasks of The roof, 2 open, 1 waits for you", onNode(arrowOf("roof")).said())
            assertEquals(listOf("expand"), can(arrowOf("roof")))
            onNode(arrowOf("roof")).performSemanticsAction(SemanticsActions.Expand)
            waitForIdle()
            assertEquals(listOf("collapse"), can(arrowOf("roof")))
            val heard =
                listOf(
                    "1 done, 2 in progress, 1 in review, 2 to do, 1 waits for you",
                    "The map, in progress, #map",
                    "The roof, in progress, 1 of 3 done, #roof",
                    "Tasks of The roof, 2 open, 1 waits for you",
                    "The tiles, in review, #tiles",
                    "The color, to do, waits for you, #color",
                    "The ladder, done, #ladder",
                    "The wood, to do, #wood",
                )
            assertEquals("now one sees who waits, and each one is there once", heard, readingOrder())
        }
    }

    @Test
    fun `they stand one step further in, on a thin line that comes down from the middle of the sign`() {
        val app = TaskApp(roof).apply { firstUnfolded = listOf("roof") }
        app.shown(density = 2f) {
            val (above, tiles, ladder) = listOf("roof", "tiles", "ladder").map { placeOf(taskRow(it)) }
            val beside = listOf(tiles.left - above.left, above.right - tiles.right, tiles.top - above.bottom)
            assertEquals(listOf(64f, 0f, 0f), beside)
            val picture = screenshot()

            fun ground(y: Float) = picture.getPixel(above.left.toInt() + 60, y.toInt())

            /** Where the line is in this height: from which pixel, and how wide. */
            fun line(y: Float): Pair<Int, Int> {
                val left = above.left.toInt()
                val on = (left until left + 60).filter { picture.getPixel(it, y.toInt()) != ground(y) }
                return (on.firstOrNull()?.minus(left) ?: -1) to on.size
            }
            // The sign is 36 wide, and the line 1.
            val there = 35 to 2
            assertEquals(listOf(there, there), listOf(above.bottom - 7, tiles.top + 1).map(::line))
            assertEquals("it ends 12 before the end", there, line(ladder.bottom - 26))
            assertEquals(listOf(-1 to 0, -1 to 0), listOf(above.bottom - 10, ladder.bottom - 22).map(::line))
        }
    }

    @Test
    fun `the hand stands before the arrow, and a finger hits the arrow without looking, and not the task`() {
        val app = TaskApp(roof)
        app.shown {
            val (row, arrow) = placeOf(taskRow("roof")) to placeOf(arrowOf("roof"))
            assertEquals(Rect(row.right - 40, row.top, row.right + 8, row.bottom), arrow)
            val yellow = Rect(row.right - 34 - 18, row.top, row.right - 34, row.bottom)
            assertTrue(screenshot().colors(yellow).count { Color(it).run { red > 0.5f && blue < red / 2 } } > 20)
            for (x in listOf(row.width - 42, row.width - 38)) {
                onNode(taskRow("roof")).performTouchInput { click(Offset(x, 2f)) }
                waitForIdle()
            }
            assertEquals(listOf("open roof") to listOf(listOf("roof")), app.asked to app.heard)
        }
    }

    @Test
    fun `the row stays where it is, and the ones below go down step by step`() {
        val app = TaskApp(roof)
        app.shown {
            mainClock.autoAdvance = false
            for ((from, to) in listOf(210f to 384f, 384f to 210f)) {
                onNode(arrowOf("roof")).performSemanticsAction(SemanticsActions.OnClick)
                val steps = picturesOf { topOfTask("roof") to topOfTask("wood") }
                assertEquals(setOf(152f), steps.map { it.first }.toSet())
                val wood = steps.map { it.second }
                assertEquals(from to to, wood.first() to wood.last())
                assertTrue("step by step: $wood", wood.largestStep() in 1f..45f)
            }
        }
    }

    @Test
    fun `the keyboard goes from a task to its arrow and to the ones below it, and does not get lost with them`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        val app = TaskApp(roof)
        app.shown {
            fun press(key: Key): String {
                onRoot().performKeyInput { pressKey(key) }
                waitForIdle()
                val focused = SemanticsMatcher.expectValue(SemanticsProperties.Focused, true)
                return onNode(focused).said().substringBefore(",")
            }
            onNode(taskRow("roof")).performSemanticsAction(SemanticsActions.RequestFocus)
            assertEquals("Tasks of The roof", press(Key.Tab))
            assertEquals("Tasks of The roof", press(Key.Enter))
            assertEquals("map roof tiles color ladder wood", taskOrder())
            assertEquals(listOf("The tiles", "The color"), List(2) { press(Key.Tab) })
            onNode(arrowOf("roof")).performSemanticsAction(SemanticsActions.Collapse)
            waitForIdle()
            assertEquals("map roof wood", taskOrder())
            assertEquals("The wood", press(Key.Tab))
        }
    }

    @Test
    fun `what the app has kept is open at the beginning, and the list keeps it when it is gone for a while`() {
        val app = TaskApp(">roof(=tiles >old(-ladder) -gutter) -wood").apply { firstUnfolded = listOf("roof", "gone") }
        var isThere by mutableStateOf(true)
        runComposeUiTest {
            setContent {
                NockerlTheme {
                    CompositionLocalProvider(LocalDensity provides Density(1f)) {
                        val kept = rememberSaveableStateHolder()
                        Box(Modifier.size(443.dp, 700.dp)) {
                            if (isThere) kept.SaveableStateProvider("tasks") { app.Tasks() }
                        }
                    }
                }
            }
            assertEquals("roof tiles old gutter wood", taskOrder())
            tap(arrowOf("old"))
            assertEquals("one in another one", "roof tiles old ladder gutter wood", taskOrder())
            assertEquals(listOf(listOf("roof", "gone", "old")), app.heard)
            for (now in listOf(false, true)) {
                isThere = now
                waitForIdle()
            }
            assertEquals("roof tiles old ladder gutter wood", taskOrder())
        }
    }

    @Test
    fun `whoever goes below another one is never there twice, and one that loses its last one is a row again`() {
        val app = TaskApp(">roof(=tiles) >map -wood").apply { firstUnfolded = listOf("roof") }
        app.shown {
            mainClock.autoAdvance = false
            app.has(">roof(=tiles -wood) >map")
            val times = picturesOf { onAllNodes(taskRow("wood")).fetchSemanticsNodes().size }
            assertEquals("$times", setOf(1), times.toSet())
            assertEquals("roof tiles wood map", taskOrder())
            app.has(">roof >map")
            val tops = picturesOf { topOfTask("map") }
            assertTrue("step by step: $tops", tops.largestStep() in 1f..45f)
            assertEquals("roof map", taskOrder())
            assertEquals(0, onAllNodes(arrowOf("roof")).fetchSemanticsNodes().size)
        }
    }

    @Test
    fun `of sixty that are all open, only the ones near the window exist`() {
        val all = (1..60).joinToString(" ") { "-e$it(-a$it -b$it -c$it -d$it)" }
        val app = TaskApp(all).apply { firstUnfolded = (1..60).map { "e$it" } }
        app.shown {
            assertTrue("${tasksSaid().size} of 300", tasksSaid().size in 14..80)
            repeat(12) { scrollTasks(1500f) }
            assertEquals("a60 b60 c60 d60", taskOrder().substringAfter("e60 "))
            assertEquals("the last one stands at the end", 822f, topOfTask("d60"))
        }
    }
}
