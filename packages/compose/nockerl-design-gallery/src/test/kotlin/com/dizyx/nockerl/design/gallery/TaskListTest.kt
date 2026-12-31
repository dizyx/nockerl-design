package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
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
import com.dizyx.nockerl.design.components.NockerlTaskRow
import com.dizyx.nockerl.design.components.NockerlTaskSign
import com.dizyx.nockerl.design.components.NockerlTaskState
import com.dizyx.nockerl.design.components.NockerlTaskSteps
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
            assertEquals("two lines at most, and the small one", 82f, topOfTask("wood") - 20f)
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
}
