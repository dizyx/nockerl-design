package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withLink
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.OTHER
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessageSender
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlWaits
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * What a screen reader says about a message from somewhere else, and what a finger and a keyboard reach in it. One dp is
 * one pixel here.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageOthersUseTest {
    private val done = mutableListOf<String>()
    private val pm = NockerlMessageSender("PM", of = "Bookshop", onOpen = { done += "PM" })

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a screen reader hears who wrote it, then the words, and what can be done about it`() {
        turnScreenReaderOn()
        val (who, open) = "Message from PM, Bookshop" to "Open the chat of PM, Bookshop"
        val line = listOf(open, "Copy message", "2:36 PM")
        // With a menu for a long press, the message and its words are one stop.
        for ((bubble, isOne) in listOf(Modifier to false, Modifier.combinedClickable(onLongClick = {}) {} to true)) {
            showInChat(content = {
                NockerlMessage(OTHER, sender = pm, meta = listOf("2:36 PM"), onCopy = {}, bubbleModifier = bubble) {
                    NockerlProseText(LONG)
                }
                NockerlMessage(OTHER, sender = NockerlMessageSender("Tests"), bubbleModifier = bubble) { Yes() }
            }) {
                val message = { words: String -> if (isOne) listOf("$who, $words") else listOf(who, words) }
                val next = if (isOne) listOf("Message from Tests, Yes.") else listOf("Message from Tests", "Yes.")
                assertEquals(message(LONG.text) + "Show all: PM" + line + next, readingOrder())
                onNode(hasContentDescription("Show all: PM") and hasStateDescription("Collapsed")).performClick()
                waitForIdle()
                assertEquals(message(LONG.text) + "Show less: PM" + line + next, readingOrder())
                onNode(hasContentDescription("Show less: PM") and hasStateDescription("Expanded")).assertExists()
            }
        }
    }

    @Test
    fun `its name is the one of its sender, without a project too, and an app can say it in its own words`() {
        for ((sender, label, said) in listOf(
            Triple(pm, OTHER.label, "Message from PM, Bookshop"),
            Triple(pm.copy(of = null), OTHER.label, "Message from PM"),
            Triple(pm, "From another chat", "From another chat"),
            Triple(null, OTHER.label, "Message from somewhere else"),
        )) {
            showInChat(content = { NockerlMessage(OTHER, sender = sender, fromLabel = label) { Yes() } }) {
                onNodeWithContentDescription(said).assertExists()
            }
        }
    }

    @Test
    fun `a sender without a chat is no button, and nobody else has a sender`() {
        turnScreenReaderOn()
        showInChat(content = { NockerlMessage(OTHER, sender = NockerlMessageSender("A script")) { Yes() } }) {
            assertEquals(listOf("Message from A script", "Yes."), readingOrder())
        }
        for (from in listOf(USER, AGENT)) {
            showInChat(content = { NockerlMessage(from, sender = pm) { Yes() } }) {
                assertEquals(listOf(from.label, "Yes."), readingOrder())
            }
        }
    }

    @Test
    fun `a finger opens the chat of the sender up to 24 dp from the middle of the name, and further beside it`() {
        val bubble = Modifier.testTag("bubble")
        showInChat(content = {
            Box(Modifier.height(60.dp))
            NockerlMessage(OTHER, sender = pm, bubbleModifier = bubble) { Yes() }
        }) {
            val area = onNodeWithContentDescription("Open the chat of PM, Bookshop").fetchSemanticsNode().place
            assertEquals(48f, area.height)
            for (at in listOf(area.topLeft, area.topRight, area.bottomLeft, area.bottomRight, area.center)) {
                done.clear()
                val inside = Offset(if (at.x > area.center.x) -1f else 1f, if (at.y > area.center.y) -1f else 1f)
                onRoot().performTouchInput { click(at + inside) }
                waitForIdle()
                assertEquals("$at", listOf("PM"), done)
            }
        }
    }

    @Test
    fun `what nobody sees can't be tapped, and what one sees can`() {
        for ((line, isSeen) in mapOf(0 to true, 2 to true, 3 to false, 4 to false)) {
            done.clear()
            showInChat(content = {
                NockerlMessage(OTHER, sender = pm) { NockerlProseText(linkAt(line)) }
            }) {
                // At the right, so that it is not where "Show all" stands.
                val text = onNodeWithText("link", substring = true).fetchSemanticsNode()
                val words = text.lines.layoutInput.text
                val link = text.lines.getBoundingBox(words.indexOf("link") + 2).center + text.positionInRoot
                assertTrue("$link", link.x > 200)
                onRoot().performTouchInput { click(link) }
                waitForIdle()
                assertEquals("in line $line", if (isSeen) listOf("link") else emptyList(), done)
                onNodeWithContentDescription("Show all: PM").performClick()
                waitForIdle()
                done.clear()
                onRoot().performTouchInput { click(link) }
                waitForIdle()
                assertEquals("in line $line, opened", listOf("link"), done)
            }
        }
    }

    @Test
    fun `a link in the last line gets the finger that is on it, although "Show less" is right below`() {
        // Six lines of its own, so that the link is the last thing above the button, and above its words.
        val text =
            buildAnnotatedString {
                repeat(6) { append("One more line.\n") }
                withLink(LinkAnnotation.Clickable("link") { done += "link" }) { append("The link is here.") }
            }
        showInChat(content = {
            NockerlMessage(OTHER, sender = pm) { NockerlProseText(text) }
        }) {
            onNodeWithContentDescription("Show all: PM").performClick()
            waitForIdle()
            val words = onNodeWithText("The link", substring = true).fetchSemanticsNode()
            val line = words.lines.run { getBoundingBox(layoutInput.text.indexOf("link is")) }
            val button = onNodeWithContentDescription("Show less: PM").fetchSemanticsNode().place
            val (x, bottom) = (line.left + words.positionInRoot.x) to (line.bottom + words.positionInRoot.y)
            assertTrue("the button is close: $bottom, $button", button.top - bottom < 15 && x > button.left)
            for (y in listOf(bottom - 12, bottom - 2)) {
                done.clear()
                onRoot().performTouchInput { click(Offset(x, y)) }
                waitForIdle()
                assertEquals("at $y, the button begins at ${button.top}", listOf("link"), done)
                onNodeWithContentDescription("Show less: PM").assertExists()
            }
            // Below its words, a finger that comes close to them is enough.
            onRoot().performTouchInput { click(Offset(button.center.x, button.bottom + 6)) }
            waitForIdle()
            onNodeWithContentDescription("Show all: PM").assertExists()
        }
    }

    @Test
    fun `it opens when the keyboard reaches something that nobody sees`() {
        for ((where, opens) in mapOf("above" to false, "below" to true)) {
            showInChat(content = {
                NockerlMessage(OTHER, sender = pm) {
                    Box(Modifier.testTag("above").size(20.dp).focusable())
                    NockerlProseText(LONG)
                    Box(Modifier.testTag("below").size(20.dp).focusable())
                }
            }) {
                onNodeWithTag(where).requestFocus()
                waitForIdle()
                onNodeWithContentDescription(if (opens) "Show less: PM" else "Show all: PM").assertExists()
            }
        }
    }

    @Test
    fun `it is still open when it comes back into view`() {
        val list = LazyListState()
        showInChat(content = {
            LazyColumn(Modifier.fillMaxSize(), state = list) {
                item { NockerlMessage(OTHER, sender = pm) { NockerlProseText(LONG) } }
                items(40) { Box(Modifier.height(100.dp)) }
            }
        }) {
            onNodeWithContentDescription("Show all: PM").performClick()
            for ((item, isThere) in listOf(30 to false, 0 to true)) {
                runOnIdle { runBlocking { list.scrollToItem(item) } }
                waitForIdle()
                onAllNodes(hasContentDescription("Show less: PM")).assertCountEquals(if (isThere) 1 else 0)
            }
        }
    }

    @Test
    fun `it can wait like a message of the user, and says when it will be read`() {
        turnScreenReaderOn()
        val message = listOf("Message from PM, Bookshop", "Yes.", "Open the chat of PM, Bookshop")
        val next = "Reads it at the next step"
        for ((onChange, buttons) in listOf<
            Pair<
                (
                    (
                        NockerlWaits,
                    ) -> Unit
                )?,
                Int,
            >,
        >(null to 0, { _: NockerlWaits -> } to 2)) {
            showInChat(content = {
                NockerlMessage(OTHER, sender = pm, waits = NockerlWaits.NEXT_STEP, onWaitsChange = onChange) { Yes() }
            }) {
                assertEquals(message + next, readingOrder().take(4))
                assertEquals("so many ways to change it", 4 + buttons, readingOrder().size)
            }
        }
    }

    @Composable
    private fun Yes() = Text("Yes.")

    /** Six lines, and in one of them a link at the right. */
    private fun linkAt(line: Int) =
        buildAnnotatedString {
            for (index in 0..5) {
                append("The shelves and the boxes of row $index")
                if (index == line) {
                    append(" ")
                    withLink(LinkAnnotation.Clickable("link") { done += "link" }) { append("link") }
                }
                if (index < 5) append("\n")
            }
        }

    private companion object {
        val LONG =
            AnnotatedString(
                "The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait " +
                    "at 30 seconds and add a little randomness, so that not every client comes back at the same " +
                    "moment. The tests for it are green, and the page about the network says how long it waits now.",
            )
    }
}
