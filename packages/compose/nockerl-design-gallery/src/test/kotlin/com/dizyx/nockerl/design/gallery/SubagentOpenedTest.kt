package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.dragAndDrop
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessageAction
import com.dizyx.nockerl.design.components.NockerlSubagentCall
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TASK
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.THOUGHT
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What the cards for subagents show after a tap: the task, a long text in a group, small buttons, and a record. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class SubagentOpenedTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a task is one line at first, and a tap shows all of it below that line`() {
        for ((text, hasMore) in listOf("Find it." to false, "  Find it.\n" to false, LINES to true, LONG to true)) {
            showInChat(content = { NockerlSubagentStep(TASK, Modifier.testTag(TAG), text = text) }) {
                val (top, box) = task().place.top to onNodeWithTag(TAG).fetchSemanticsNode().place
                assertEquals("a finger needs 48", 48f, box.height)
                assertEquals(1, task().lines.lineCount)
                assertEquals("$text: only when there is more", hasMore, hasArrow(box))
                assertEquals(if (hasMore) listOf("Task") else emptyList(), buttons())
                if (!hasMore) return@showInChat
                assertEquals("Collapsed", button("Task").state())
                button("Task").performClick()
                waitForIdle()
                val all = task()
                assertEquals("the first line stays where it is", top, all.place.top)
                assertTrue("${all.lines.lineCount}", all.lines.lineCount > 1 && !all.lines.hasVisualOverflow)
                assertEquals("Expanded", button("Task").state())
                // The rest of the row closes it, up to its corner.
                button("Task").performTouchInput { click(bottomRight - Offset(20f, 3f)) }
                waitForIdle()
                assertEquals(box, onNodeWithTag(TAG).fetchSemanticsNode().place)
            }
        }
    }

    @Test
    fun `a task has no arrow any more as soon as there is room for it`() {
        var wide by mutableStateOf(false)
        showInChat(content = {
            Box(Modifier.requiredWidth(if (wide) 1_600.dp else 387.dp)) {
                NockerlSubagentStep(TASK, name = "Order", text = LONG)
            }
        }) {
            assertEquals(listOf("Order"), buttons())
            wide = true
            waitForIdle()
            assertEquals(emptyList<String>(), buttons())
        }
    }

    @Test
    fun `among the opened steps, only the task is closed, and its words can be selected when it is open`() {
        val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
        showInChat(content = {
            NockerlSubagentCard(TITLE, steps = {
                SelectionContainer(Modifier.testTag(TAG)) { NockerlSubagentStep(TASK, text = LINES) }
                NockerlSubagentStep(THOUGHT, text = LONG)
            })
        }) {
            button("Steps").performClick()
            waitForIdle()
            assertEquals(listOf("Steps", "Task"), buttons())
            assertEquals(1, task().lines.lineCount)
            button("Task").performClick()
            waitForIdle()
            val words = task().place.translate(-onNodeWithTag(TAG).fetchSemanticsNode().place.topLeft)
            onNodeWithTag(TAG).performMouseInput { dragAndDrop(words.topLeft + Offset(1f, 9f), words.bottomRight) }
            onNodeWithTag(TAG).performKeyInput { withKeyDown(Key.CtrlLeft) { pressKey(Key.C) } }
            waitForIdle()
            assertEquals(LINES, "${clipboard.primaryClip?.getItemAt(0)?.text}")
        }
    }

    @Test
    fun `in a group, a long text is itself the button, and the keyboard goes along with it`() {
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            NockerlSubagentGroup("Group") { NockerlSubagentCard(TITLE, result = LONG) }
        }) {
            val closed = button(LONG).fetchSemanticsNode()
            assertEquals("two lines of 18, and nothing below them", 36f, closed.place.height)
            assertEquals("Show the whole result", closed.config[SemanticsActions.OnClick].label)
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            val press = {
                onNode(isFocused()).performKeyInput { pressKey(Key.Enter) }
                waitForIdle()
                onNode(isFocused()).fetchSemanticsNode().words()
            }
            button(LONG).requestFocus()
            assertEquals("Show less: $TITLE", press())
            val all = onNode(hasText(LONG)).fetchSemanticsNode()
            val less = button("Show less").fetchSemanticsNode()
            assertTrue("${all.lines.lineCount}", all.lines.lineCount > 2)
            assertTrue("${less.place}, ${all.place}", less.place.center.y > all.place.bottom)
            assertEquals(LONG, press())
        }
    }

    @Test
    fun `small buttons stand at the right below what a row has opened, and only then`() {
        val taps = mutableListOf<String>()
        val actions =
            listOf(
                NockerlMessageAction("Load more", enabled = false) { taps += "more" },
                NockerlMessageAction("Refresh", icon = RefreshIcon) { taps += "refresh" },
            )
        showInChat(content = {
            NockerlSubagentCard(
                title = TITLE,
                steps = { Text("a step") },
                stepsActions = actions.takeLast(1),
                calls = { Text("a call") },
                callsActions = actions,
            )
        }) {
            assertEquals(listOf("Steps", "Model calls"), buttons())
            button("Model calls").performClick()
            waitForIdle()
            assertEquals(listOf("Steps", "Model calls", "Load more", "Refresh"), buttons())
            val (row, more, refresh) = listOf("Model calls", "Load more", "Refresh").map { place(it) }
            val content = onNode(hasText("a call")).fetchSemanticsNode().place
            assertEquals(listOf(row.right, more.right + 8), listOf(refresh.right, refresh.left))
            assertEquals("6 below everything, and 32 high", content.bottom + 6 to 32f, refresh.top to refresh.height)
            button("Refresh").performClick()
            button("Load more").assertIsNotEnabled().performClick()
            assertEquals(listOf("refresh"), taps)
            button("Model calls").performClick()
            waitForIdle()
            assertEquals(listOf("Steps", "Model calls"), buttons())
        }
    }

    @Test
    fun `the record of a call opens below everything else, and only exists then`() {
        showInChat(content = {
            Column {
                NockerlSubagentCall("one", defaultExpanded = true, record = { Text("sent") }) { Text("inside") }
                NockerlSubagentCall("two", record = { Text("only this") }, recordLabel = "What was sent")
            }
        }) {
            assertEquals(0, count("sent"))
            button("Record: one").performClick()
            waitForIdle()
            val places = listOf(text("inside"), place("Record: one"), text("sent"))
            assertEquals("in this order", places, places.sortedBy { it.center.y })
            button("Record: one").performClick()
            waitForIdle()
            assertEquals(0, count("sent"))
            // Without anything else, a call can be opened because of its record.
            button("two").performClick()
            waitForIdle()
            button("What was sent: two").performClick()
            waitForIdle()
            assertEquals(1, count("only this"))
        }
    }

    /** The words of the task, and not the word in front of them. */
    private fun ComposeUiTest.task(): SemanticsNode = onNode(hasText("Find", substring = true)).fetchSemanticsNode()

    private fun ComposeUiTest.hasArrow(box: Rect): Boolean {
        val arrow = Rect(box.right - 1 - 10 - 16, box.top + 16, box.right - 1 - 10, box.bottom - 16)
        return screenshot().colors(arrow).toSet().size > 1
    }

    private fun ComposeUiTest.button(words: String): SemanticsNodeInteraction =
        onNode(IS_BUTTON and (hasContentDescription(words, substring = true) or hasText(words, substring = true)))

    private fun ComposeUiTest.buttons(): List<String> =
        onAllNodes(IS_BUTTON).fetchSemanticsNodes().filter { it.layoutInfo.isPlaced }.map { it.words() }

    private fun SemanticsNode.words(): String =
        config.getOrNull(SemanticsProperties.ContentDescription)?.joinToString()
            ?: config.getOrNull(SemanticsProperties.Text).orEmpty().joinToString()

    private fun SemanticsNodeInteraction.state(): String? =
        fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)

    private fun ComposeUiTest.place(words: String): Rect = button(words).fetchSemanticsNode().place

    private fun ComposeUiTest.text(words: String): Rect = onNode(hasText(words)).fetchSemanticsNode().place

    private fun ComposeUiTest.count(words: String): Int = onAllNodes(hasText(words)).fetchSemanticsNodes().size

    private companion object {
        const val TITLE = "Write the tests"
        const val TAG = "tag"
        const val LINES = "Find it.\nSay which key it uses.\nDo not change anything."
        const val LONG =
            "Find every place that reads or writes the storage. Say for each one which key it uses, and whether a " +
                "full storage is caught. Do not change anything, and give me a list with one line for each of them."
        val IS_BUTTON = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button)
    }
}
