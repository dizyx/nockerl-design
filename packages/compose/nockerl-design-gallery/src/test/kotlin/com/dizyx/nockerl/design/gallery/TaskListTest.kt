package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.rightClick
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlTaskCounts
import com.dizyx.nockerl.design.components.NockerlTaskList
import com.dizyx.nockerl.design.components.NockerlTaskRow
import com.dizyx.nockerl.design.components.NockerlTaskSign
import com.dizyx.nockerl.design.components.NockerlTaskState
import com.dizyx.nockerl.design.components.NockerlTaskSteps
import com.dizyx.nockerl.design.tokens.NockerlSurface
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation
import kotlin.math.abs

/** What somebody hears in a list of tasks, and what he can do in it. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h970dp-mdpi")
class TaskListTest {
    @Before
    fun host() = declareHostActivity()

    private fun ComposeUiTest.pictures(): List<String> =
        onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Image))
            .fetchSemanticsNodes()
            .map { it.config[SemanticsProperties.ContentDescription].single() }

    @Test
    fun `a screen reader hears the whole project in one sentence, and then each task`() {
        turnScreenReaderOn()
        val app = TaskApp("").apply { tasks = HutTasks.all }
        app.more = HutTasks.more
        app.shown {
            val heard = readingOrder()
            assertEquals("10 done, 2 in progress, 1 in review, 2 to do, 1 in the backlog, 1 waits for you", heard[0])
            assertEquals("The new trail map, in progress, High priority, 3 of 5 done, #12", heard[1])
            assertEquals("New windows for the loft, in progress, waits for you, 6 of 9 done, #38", heard[2])
            assertEquals("Clean the spring, to do, #22, in May", heard[5])
            assertEquals("A swing for the children, cancelled", heard[8])
            assertEquals("nothing twice", 9, heard.size)
            val list = onNode(hasScrollAction()).fetchSemanticsNode().config
            assertEquals(listOf("Tasks of the mountain hut"), list[SemanticsProperties.ContentDescription])
            assertEquals(8, list[SemanticsProperties.CollectionInfo].rowCount)
        }
    }

    @Test
    fun `a tap opens a task, and only the open one is chosen`() {
        val app = TaskApp(">map =bench -wood")
        app.shown {
            tap(taskRow("bench"))
            assertEquals(listOf("open bench"), app.asked)
            app.open = "bench"
            waitForIdle()
            val chosen =
                listOf("map", "bench", "wood").map {
                    onNode(taskRow(it)).fetchSemanticsNode().config.getOrNull(SemanticsProperties.Selected)
                }
            assertEquals(listOf(null, true, null), chosen)
            val row = onNode(taskRow("map")).fetchSemanticsNode().config
            assertEquals(Role.Button, row[SemanticsProperties.Role])
            assertEquals("What can be done with it", row[SemanticsActions.OnLongClick].label)
        }
    }

    @Test
    fun `a long press asks for what one can do with it, and is no tap`() {
        val app = TaskApp(">map =bench -wood")
        app.shown {
            onNode(taskRow("bench")).performTouchInput { longClick() }
            waitForIdle()
            assertEquals(listOf("hold bench"), app.asked)
            onNode(taskRow("wood")).performSemanticsAction(SemanticsActions.OnLongClick)
            assertEquals(listOf("hold bench", "hold wood"), app.asked)
        }
    }

    @Test
    fun `whoever scrolls holds nothing, however long that takes`() {
        val app = TaskApp((1..40).joinToString(" ") { "-t$it" })
        app.shown(high = 500) {
            val before = topOfTask("t5")
            onNode(hasScrollAction()).performTouchInput {
                down(center)
                repeat(10) { moveBy(Offset(0f, -8f)) }
                advanceEventTime(900)
                move()
                up()
            }
            waitForIdle()
            assertEquals(emptyList<String>(), app.asked)
            assertTrue("it has scrolled", topOfTask("t5") < before - 30)
        }
    }

    @Test
    fun `the right button of a mouse and the menu key ask for the same`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        val app = TaskApp(">map =bench -wood")
        app.shown {
            onNode(taskRow("bench")).performMouseInput { rightClick() }
            waitForIdle()
            assertEquals(listOf("hold bench"), app.asked)
            onNode(taskRow("wood")).performSemanticsAction(SemanticsActions.RequestFocus)
            onRoot().performKeyInput { pressKey(Key.Menu) }
            assertEquals(listOf("hold bench", "hold wood"), app.asked)
            onRoot().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(listOf("hold bench", "hold wood", "open wood"), app.asked)
        }
    }

    @Test
    fun `a row does only what the app can do`() {
        val app = TaskApp(">map =bench -wood")
        app.shown {
            fun can() =
                onNode(taskRow("map")).fetchSemanticsNode().config.let {
                    (SemanticsActions.OnClick in it) to (SemanticsActions.OnLongClick in it)
                }
            assertEquals(true to true, can())
            app.canHold = false
            waitForIdle()
            assertEquals(true to false, can())
            onNode(taskRow("map")).performTouchInput { longClick() }
            waitForIdle()
            assertEquals("without anything else to do, that is a tap", listOf("open map"), app.asked)
            app.canOpen = false
            waitForIdle()
            assertEquals("only there to read", false to false, can())
            app.canHold = true
            waitForIdle()
            assertEquals(false to true, can())
            tap(taskRow("map"))
            onNode(taskRow("map")).performTouchInput { longClick() }
            waitForIdle()
            assertEquals(listOf("open map", "hold map"), app.asked)
        }
    }

    @Test
    fun `the line of the project is there from three tasks on, also when the app has some of them somewhere else`() {
        val app = TaskApp(">map -wood")
        app.shown {
            assertEquals(emptyList<String>(), pictures())
            assertEquals(20f, topOfTask("map"))
            app.more = NockerlTaskCounts(done = 1)
            waitForIdle()
            assertEquals(listOf("1 done, 1 in progress, 1 to do"), pictures())
            assertEquals("62 high, and 12 are free below it", 94f, topOfTask("map"))
            app.more = NockerlTaskCounts()
            app.has(">map -wood xsnow")
            waitForIdle()
            assertEquals("nobody counts a cancelled one", emptyList<String>(), pictures())
            app.has("")
            waitForIdle()
            assertEquals("nothing is left", 0, onNode(hasScrollAction()).fetchSemanticsNode().size.height)
        }
    }

    @Test
    fun `it is as high as what is in it, and every row is as high as one with both lines`() {
        val app = TaskApp(">map -wood")
        app.change("wood") { it.copy(number = null) }
        app.shown {
            assertEquals(116, onNode(hasScrollAction()).fetchSemanticsNode().size.height)
            assertEquals(listOf(20f, 78f), listOf("map", "wood").map { topOfTask(it) })
            app.change("map") { it.copy(name = "The map, " + "with every path and every spring ".repeat(9)) }
            waitForIdle()
            assertEquals("two lines at most, and the small one", 80f, topOfTask("wood") - 20f)
        }
    }

    @Test
    fun `on every screen and with every size of letters all of it can be read`() {
        for ((wide, letters) in listOf(443 to 1f, 443 to 1.3f, 443 to 2f, 852 to 1.3f, 800 to 2f, 1280 to 1f)) {
            val app = TaskApp("").apply { tasks = HutTasks.all.map { it.copy(name = it.name.take(24)) } }
            app.more = HutTasks.more
            app.shown(wide, high = 960, fontScale = letters) {
                assertEquals("$wide, letters $letters", emptyList<String>(), cutOff())
                val rows = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.OnClick)).fetchSemanticsNodes()
                assertTrue(
                    "a finger hits each of them",
                    rows.all { it.size.height >= 58 && it.size.width == wide - 40 },
                )
            }
        }
    }

    @Test
    fun `alone, the sign says how a task is doing, and beside its name it says nothing`() {
        showInChat(
            content = {
                Column(Modifier.width(400.dp)) {
                    NockerlTaskSign(
                        NockerlTaskState.IN_PROGRESS,
                        Modifier.testTag("alone"),
                        NockerlTaskSteps(3, 5),
                        waits = true,
                    )
                    NockerlTaskSign(NockerlTaskState.DONE, Modifier.testTag("silent"), contentDescription = null)
                    NockerlTaskRow(HutTasks.all[4], Modifier.testTag("row"))
                }
            },
        ) {
            fun said(tag: String) =
                onNodeWithTag(tag).fetchSemanticsNode().config.getOrNull(SemanticsProperties.ContentDescription)
            assertEquals(listOf("In progress, waits for you, 3 of 5 done"), said("alone"))
            assertNull(said("silent"))
            assertEquals(listOf("Clean the spring, to do, #22, in May"), said("row"))
            assertEquals(400, onNodeWithTag("row").fetchSemanticsNode().size.width)
        }
    }

    /** The ink of the sign of a row, from the top of the row down: where it is, and where it begins and ends. */
    private fun ComposeUiTest.signInk(
        id: String,
        picture: Bitmap,
    ): Map<Int, IntRange> {
        val row = onNode(taskRow(id)).fetchSemanticsNode().place
        val (left, top) = row.left.toInt() to row.top.toInt()
        // What the row stands on, which is the color that fills most of it.
        val ground = picture.ground(row)

        fun inkAlong(down: Int): List<Int> =
            (0 until signWide).filter { across -> standsOut(picture.getPixel(left + across, top + down), ground) }
        return (0 until row.height.toInt())
            .map { down -> down to inkAlong(down) }
            .filter { (_, across) -> across.isNotEmpty() }
            .associate { (down, across) -> down to (across.first() until across.last() + 1) }
    }

    /** So much of it is not the ground. A line that is only partly there still shows. */
    private fun standsOut(
        one: Int,
        ground: Int,
    ): Boolean = (0..2).sumOf { abs((one shr (8 * it) and 0xFF) - (ground shr (8 * it) and 0xFF)) } > 24

    /** The color that fills most of a part of the picture. */
    private fun Bitmap.ground(area: Rect = Rect(0f, 0f, width.toFloat(), height.toFloat())): Int =
        colors(area)
            .groupingBy { it }
            .eachCount()
            .maxBy { it.value }
            .key

    /** From where to where each of them goes, one after the other, when there is nothing in between. */
    private fun bandsOf(rows: List<Int>): List<IntRange> =
        rows.sorted().fold(mutableListOf<IntRange>()) { bands, at ->
            val last = bands.lastOrNull()
            if (last != null && at == last.last + 1) bands[bands.lastIndex] = last.first..at else bands.add(at..at)
            bands
        }

    /** So wide the sign of a task is, and so high its box. Its line stands at 24, the two short lines at 28.4 and 32.8. */
    private val signWide = 36
    private val signBox = 28
    private val lineAt = 24

    @Test
    fun `only a task with tasks below it has the two short lines under its sign`() {
        val app = TaskApp(">roof(=tiles) >map")
        app.shown {
            fun ink(): Pair<Int, Int> {
                val picture = screenshot()
                return listOf("roof", "map").map { signInk(it, picture).keys.max() }.let { it[0] to it[1] }
            }
            val (roof, map) = ink()
            // The map has nothing below it, and the sign of the roof reaches 9 further down.
            assertEquals(map + 9, roof)
            // It gets its first one below it, and its sign ends at its line again when it loses it.
            app.has(">roof >map")
            waitForIdle()
            assertEquals(map to map, ink())
            app.has(">roof(=tiles) >map")
            waitForIdle()
            assertEquals(roof to map, ink())
            // The last open one below it is done, and only `more` counts the one below it then. The lines stay.
            app.change("roof") { it.copy(tasks = emptyList(), more = NockerlTaskCounts(done = 1)) }
            waitForIdle()
            assertEquals(
                "the arrow goes, for there is nothing left to open",
                0,
                onAllNodes(arrowOf("roof")).fetchSemanticsNodes().size,
            )
            assertEquals(roof to map, ink())
        }
    }

    @Test
    fun `the lower line stands below the box of the sign, in a list on a card`() {
        val hut = tasks("-roof(=tiles -wood) -map")
        showInChat(
            density = 1f,
            content = {
                NockerlSurface(Modifier.padding(20.dp)) {
                    Box(Modifier.padding(20.dp)) {
                        NockerlTaskList("Tasks of the mountain hut", hut, onOpen = {})
                    }
                }
            },
        ) {
            val ink = signInk("roof", screenshot())
            // The line of the task, and below it the two short lines. Nothing else of it reaches down there.
            val bands = bandsOf(ink.keys.toList())
            assertEquals("the line and the two short lines below it: $ink", 3, bands.size)
            val (line, upper, lower) = bands
            // The sign is 28 high, and its line stands at 24, so the box ends four below it.
            val box = line.last + (signBox - lineAt)
            assertTrue("the upper one stands at the bottom of the box: $upper", upper.first - line.last in 2..4)
            assertTrue("the lower one stands below the box: $lower, box $box", lower.first > box)
            assertTrue("the lower one is no great way below it: $lower", lower.first - line.last in 7..9)
            // Both lie in the middle of the sign, which is 36 wide, and the lower one is shorter.
            val widest =
                bands.drop(1).map { band ->
                    band.maxOf { at -> ink.getValue(at).let { it.last - it.first + 1 } }
                }
            assertEquals("12 each side of the middle, and then 7 each side", 24 to 14, widest[0] to widest[1])
            for (band in bands.drop(1)) {
                val across = band.maxByOrNull { at -> ink.getValue(at).let { it.last - it.first } }!!
                val middle = ink.getValue(across).let { it.first + it.last + 1 }
                assertTrue("in the middle: $across is $middle", abs(middle - signWide) <= 1)
            }
        }
    }
}
