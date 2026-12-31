package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Text
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageAction
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What a screen reader says about a message, and what a finger and a keyboard reach. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageUseTest {
    private var status by mutableStateOf<NockerlMessageStatus?>(null)
    private val done = mutableListOf<String>()
    private val retry = NockerlMessageAction("Retry", Icons.Filled.Refresh) { done += "Retry" }
    private val discard = NockerlMessageAction("Discard", Icons.Filled.Close) { done += "Discard" }
    private val pressable = Modifier.combinedClickable(onClick = { done += "bubble" }, onLongClick = {})

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `each state has a word, and an app can use its own`() {
        for (state in NockerlMessageStatus.entries) {
            showInChat(content = { NockerlMessage(USER, status = state) { Text("Yes.") } }) {
                onNodeWithText(state.label).assertExists()
            }
            showInChat(content = { NockerlMessage(USER, status = state, statusText = "Offline") { Text("Yes.") } }) {
                onNodeWithText("Offline").assertExists()
                onAllNodes(hasText(state.label)).assertCountEquals(0)
            }
        }
    }

    @Test
    fun `only a change to something that needs attention is read out`() {
        val heard = setOf("UNSURE", "NOT_SENT", "NEEDS_ANSWER", "STOPPED", "FAILED")
        for (state in NockerlMessageStatus.entries) {
            val spoken = if (state.name in heard) LiveRegionMode.Polite else null
            status = state
            showInChat(content = { NockerlMessage(AGENT, status = status) { Text("Yes.") } }) {
                assertEquals("$state from the start", null, announced(state))
                for (before in listOf(null, NockerlMessageStatus.entries.first { it != state })) {
                    status = before
                    waitForIdle()
                    status = state
                    waitForIdle()
                    assertEquals("$state after $before", spoken, announced(state))
                }
            }
        }
    }

    @Test
    fun `a screen reader says who wrote it, and whether it is chosen`() {
        showInChat(content = { NockerlMessage(AGENT, fromLabel = "Builder", selected = true) { Text("Yes.") } }) {
            onNodeWithContentDescription("Builder").assertIsSelected()
        }
        showInChat(content = { NockerlMessage(AGENT) { Text("Yes.") } }) {
            onNodeWithContentDescription("Reply").assertExists()
            onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Selected)).assertCountEquals(0)
        }
    }

    @Test
    fun `it goes through a message from the top to the bottom`() {
        turnScreenReaderOn()
        val line = listOf("Copy message", "Not sent, 10:26 AM", "Retry", "Discard")
        for ((bubble, words) in listOf(Modifier to listOf("You", "Yes."), pressable to listOf("You, Yes."))) {
            showInChat(content = {
                NockerlMessage(
                    from = USER,
                    status = NockerlMessageStatus.NOT_SENT,
                    meta = listOf("10:26 AM"),
                    onCopy = {},
                    actions = listOf(retry, discard),
                    bubbleModifier = bubble,
                ) { Text("Yes.") }
                NockerlMessage(from = AGENT, onCopy = {}) { Text("Once more.") }
            }) {
                assertEquals(words + line + listOf("Reply", "Once more.", "Copy message"), readingOrder())
            }
        }
    }

    @Test
    fun `a finger hits copy and the actions up to 24 dp from their center`() {
        val around = listOf(Offset(-23f, 0f), Offset(23f, 0f), Offset(0f, -23f), Offset(0f, 23f))
        // On 300 dp there is no room for everything in one row, so the action stands below.
        for (column in listOf(387, 300)) {
            for (name in listOf("Copy message", "Retry")) {
                for (away in around) {
                    done.clear()
                    showInChat(content = {
                        Column(Modifier.width(column.dp)) {
                            NockerlMessage(
                                from = AGENT,
                                status = NockerlMessageStatus.FAILED,
                                statusText = "Reply failed: no connection",
                                onCopy = { done += "Copy message" },
                                actions = listOf(retry),
                                bubbleModifier = pressable,
                            ) { Text("Yes.") }
                            NockerlMessage(from = AGENT, bubbleModifier = pressable) { Text("Once more.") }
                        }
                    }) {
                        button(name).performTouchInput { click(center + away) }
                        waitForIdle()
                        assertEquals("$name in $column, $away", listOf(name), done)
                    }
                }
            }
        }
    }

    @Test
    fun `when the actions need two rows, a finger on one never hits what stands below it`() {
        val names = listOf("Retry", "Discard", "Edit", "Keep", "Send", "Delete")
        val all = names.map { name -> NockerlMessageAction(name) { done += name } }
        showInChat(content = {
            Box(Modifier.width(200.dp)) { NockerlMessage(from = AGENT, actions = all) { Text("Yes.") } }
        }) {
            // What feels a touch ends 24 below the middle of the word, in each row.
            val middles = names.map { button(it).fetchSemanticsNode().place.run { Offset(center.x, bottom - 24) } }
            assertTrue("in two rows: $middles", middles.distinctBy { it.y }.size > 1)
            for ((i, name) in names.withIndex()) {
                for (away in listOf(-9f, 0f, 9f)) {
                    done.clear()
                    onRoot().performTouchInput { click(middles[i] + Offset(0f, away)) }
                    waitForIdle()
                    assertEquals("$away from the middle of $name", listOf(name), done)
                }
            }
        }
    }

    @Test
    fun `a finger also hits what is at the end of a very long message`() {
        val page = ScrollState(0)
        showInChat(content = {
            Column(Modifier.height(891.dp).verticalScroll(page)) {
                NockerlMessage(from = AGENT, bubbleModifier = pressable) {
                    Spacer(Modifier.height(100_000.dp))
                    Text("The end.", Modifier.clickable { done += "the end" })
                }
            }
        }) {
            runOnIdle { runBlocking { page.scrollTo(page.maxValue) } }
            waitForIdle()
            onNodeWithText("The end.").performTouchInput { click() }
            onNodeWithContentDescription("Reply").performTouchInput { click(Offset(200f, height - 60f)) }
            waitForIdle()
            assertEquals(listOf("the end", "bubble"), done)
        }
    }

    @Test
    fun `copy and the actions work with the keyboard`() {
        lateinit var input: InputModeManager
        val order = listOf("Copy message", "Retry", "Discard")
        showInChat(content = {
            input = LocalInputModeManager.current
            NockerlMessage(AGENT, onCopy = { done += "Copy message" }, actions = listOf(retry, discard)) {
                Text("Yes.")
            }
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            button("Copy message").requestFocus()
            for (name in order) {
                button(name).assertIsFocused()
                button(name).performKeyInput {
                    pressKey(Key.Enter)
                    pressKey(Key.Tab)
                }
            }
            waitForIdle()
            assertEquals(order, done)
        }
    }

    @Test
    fun `an action that can't be used right now does nothing`() =
        showInChat(content = {
            NockerlMessage(USER, actions = listOf(retry.copy(enabled = false), discard)) { Text("Yes.") }
        }) {
            button("Retry").performTouchInput { click() }
            button("Discard").performTouchInput { click() }
            waitForIdle()
            assertEquals(listOf("Discard"), done)
        }

    @Test
    fun `what the app attaches to the bubble is not on the line below`() =
        showInChat(content = {
            NockerlMessage(USER, status = NockerlMessageStatus.SENT, bubbleModifier = pressable) { Text("Yes.") }
        }) {
            onNodeWithText("Sent").performTouchInput { click() }
            assertEquals("on the line", emptyList<String>(), done)
            onNodeWithText("Yes.").performTouchInput { click() }
            assertEquals("on the bubble", listOf("bubble"), done)
        }

    @Test
    fun `at the end of a page that is full, a message has no height and crashes nothing`() =
        showInChat(content = {
            Column(Modifier.height(40.dp)) {
                Spacer(Modifier.height(40.dp))
                NockerlMessage(USER, status = NockerlMessageStatus.SENDING) { Text("Yes.") }
                NockerlMessage(AGENT) { Text("No.") }
            }
        }) {
            for (words in listOf("Yes.", "No.")) onNodeWithText(words).assertExists()
        }

    /** The copy button has a name, and an action has a word. */
    private fun ComposeUiTest.button(name: String): SemanticsNodeInteraction =
        onNode((hasContentDescription(name) or hasText(name)) and hasClickAction())

    private fun ComposeUiTest.announced(state: NockerlMessageStatus): LiveRegionMode? {
        val word = onNodeWithText(state.label).fetchSemanticsNode()
        return word.config.getOrNull(SemanticsProperties.LiveRegion)
    }
}
