package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageAction
import com.dizyx.nockerl.design.components.NockerlMessageFrom
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlMessageFrom.USER
import com.dizyx.nockerl.design.components.NockerlMessagePosition
import com.dizyx.nockerl.design.components.NockerlMessageStatus
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * How large a message is, what stays where it is while a reply is written, and what stands below it.
 *
 * One dp is one pixel here, so the screen is 411 by 891 pixels.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageTest {
    private var status by mutableStateOf<NockerlMessageStatus?>(null)
    private var words by mutableStateOf("")
    private val retry = NockerlMessageAction("Retry", Icons.Filled.Refresh) {}

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a reply stops short of the right from the first word on, and is never wider than 760`() {
        for ((column, wide) in WIDEST) {
            for (text in listOf("", "Yes.", LONG)) {
                showInChat(content = { InColumn(column) { Message(AGENT, text) } }) {
                    assertEquals("$column, '$text'", wide, bubble().width)
                    assertEquals("$column, '$text', at the left", left(), bubble().left)
                }
            }
        }
    }

    @Test
    fun `what the user wrote is as wide as its words, and stops short of the left`() {
        for ((column, wide) in WIDEST) {
            showInChat(content = { InColumn(column) { Message(USER, "Yes.") } }) {
                assertEquals("short, $column", text("Yes.").size.width + 2 * 12f, bubble().width)
                assertEquals("short, $column, at the right", left() + column, bubble().right)
            }
            showInChat(content = { InColumn(column) { Message(USER, LONG) } }) {
                assertEquals("long, $column", wide, bubble().width)
                assertEquals("long, $column, at the right", left() + column, bubble().right)
            }
        }
    }

    @Test
    fun `while a reply is being written, nothing moves that is there already`() =
        showInChat(content = { Message(AGENT, words, status = NockerlMessageStatus.WORKING) }) {
            val before = bubble().width
            val seen =
                LONG.split(" ").map { piece ->
                    words = if (words.isEmpty()) piece else "$words $piece"
                    waitForIdle()
                    val text = text(words)
                    Triple(bubble().width, text.place.topLeft, text.lines.run { getLineTop(0) to getLineLeft(0) })
                }
            assertEquals("the width and the first line after every piece", 1, seen.toSet().size)
            assertEquals("the width before the first word", before, seen.first().first)
        }

    @Test
    fun `without any words it is as high as with one line, also with a larger font`() {
        for (scale in listOf(1f, 1.3f, 2f)) {
            val (empty, full) =
                listOf("", "Yes.").map { text ->
                    var height = 0f
                    showInChat(density = 4f, fontScale = scale, content = { Message(USER, text) }) {
                        height = bubble().height
                    }
                    height
                }
            assertEquals("a font $scale times as large", full, empty, 1f)
        }
    }

    @Test
    fun `it is 16 dp away from what is above it, and 8 dp inside a run`() {
        val space = mapOf("ALONE" to 16f, "FIRST" to 16f, "MIDDLE" to 8f, "LAST" to 8f)
        for (position in NockerlMessagePosition.entries) {
            showInChat(content = { Message(USER, "Yes.", position) }) {
                assertEquals("$position", space.getValue(position.name), bubble().top)
            }
        }
    }

    @Test
    fun `the small corner is at the top, and in a run the first message has none and one in the middle has two`() {
        val corners = mapOf("FIRST" to emptyList(), "MIDDLE" to listOf("top", "bottom"))
        for (position in NockerlMessagePosition.entries) {
            val small = corners.getOrDefault(position.name, listOf("top"))
            showInChat(content = { Message(AGENT, "Yes.", position) }) {
                assertEquals("reply, $position", small.map { "$it left" }.toSet(), smallCorners())
            }
            showInChat(content = { Message(USER, "Yes, please.", position) }) {
                assertEquals("user, $position", small.map { "$it right" }.toSet(), smallCorners())
            }
        }
    }

    @Test
    fun `everything about a message stands in one row below its bubble`() {
        for (from in NockerlMessageFrom.entries) {
            showInChat(content = {
                NockerlMessage(
                    from = from,
                    status = NockerlMessageStatus.UNSURE,
                    meta = listOf("10:26 AM", "Large 2.1"),
                    onCopy = {},
                    actions = listOf(retry),
                    bubbleModifier = Modifier.testTag(BUBBLE),
                ) { Text("Yes.") }
            }) {
                val copy = onNodeWithContentDescription("Copy message").fetchSemanticsNode().place
                val words = listOf("May not have sent", "10:26 AM · Large 2.1").map { text(it).place }
                val row = listOf(copy) + words + onNodeWithText("Retry").fetchSemanticsNode().place
                val middle = bubble().bottom + 4 + 10
                assertEquals("$from, the middle of a line of 20 dp", List(4) { middle }, row.map { it.center.y })
                assertEquals("$from, from the left to the right", row.sortedBy { it.center.x }, row)
            }
        }
    }

    @Test
    fun `without anything to say about it, there is no line`() {
        for (from in NockerlMessageFrom.entries) {
            showInChat(content = { Column(Modifier.testTag(COLUMN)) { Message(from, "Yes.") } }) {
                assertEquals("$from", bubble().bottom, onNodeWithTag(COLUMN).fetchSemanticsNode().place.bottom)
            }
        }
    }

    @Test
    fun `with a font twice as large nothing is cut off`() {
        for (from in NockerlMessageFrom.entries) {
            showInChat(fontScale = 2f, content = {
                NockerlMessage(
                    from = from,
                    status = NockerlMessageStatus.UNSURE,
                    statusText = "May not have sent. Check the chat before you send it again.",
                    meta = listOf("10:26 AM", "Large 2.1", "1m 12s"),
                    onCopy = {},
                    actions = listOf(retry, retry.copy(label = "Discard")),
                ) { Text("Yes.") }
            }) {
                assertEquals("$from", emptyList<String>(), cutOff())
                val texts = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), true)
                val places = texts.fetchSemanticsNodes().map { it.place }
                assertTrue("$from, inside of the screen: $places", places.all { it.left >= 0 && it.right <= 411 })
                for ((index, place) in places.withIndex()) {
                    assertTrue("$from, over each other: $places", places.drop(index + 1).none { it.overlaps(place) })
                }
            }
        }
    }

    @Test
    fun `a message on its way is paler and keeps its shadow`() {
        status = NockerlMessageStatus.SENT
        showInChat(content = { Message(USER, "Yes.", status = status) }) { colors ->
            val middle = bubble().center.x.toInt()
            val (inside, below) = bubble().bottom.toInt() - 4 to bubble().bottom.toInt()
            val sent = screenshot()
            status = NockerlMessageStatus.SENDING
            waitForIdle()
            val sending = screenshot()
            assertNotEquals("the bubble", sent.getPixel(middle, inside), sending.getPixel(middle, inside))
            assertNotEquals("the shadow", colors.chatBg.toArgb(), sending.getPixel(middle, below))
        }
    }

    @Test
    fun `the words and the signs below a message can be read`() {
        val tooWeak = mutableListOf<String>()
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (state in NockerlMessageStatus.entries) {
                val message = @Composable {
                    NockerlMessage(from = AGENT, status = state, meta = listOf("10:26 AM")) { Text("Yes.") }
                }
                showInChat(mode, density = 4f, content = message) {
                    val picture = screenshot()
                    val word = text(state.label).place
                    // The sign is 13 dp wide and ends 6 dp before the word.
                    val sign = Rect(word.left - 19 * 4, word.top, word.left - 6 * 4, word.bottom)
                    // The hand is as yellow as in every other part. On a light page that is less, and its words say the same.
                    val leastForSign = if (state == NockerlMessageStatus.NEEDS_ANSWER) 2.5f else 3f
                    val places = listOf(Triple("word", word, 4.5f), Triple("sign", sign, leastForSign))
                    for ((what, area, least) in places + Triple("time", text("10:26 AM").place, 4.5f)) {
                        val contrast = picture.contrastIn(area)
                        if (contrast < least) tooWeak += "$mode, $state, $what: %.2f".format(contrast)
                    }
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    @Composable
    private fun Message(
        from: NockerlMessageFrom,
        text: String,
        position: NockerlMessagePosition = NockerlMessagePosition.ALONE,
        status: NockerlMessageStatus? = null,
    ) = NockerlMessage(
        from = from,
        position = position,
        status = status,
        bubbleModifier = Modifier.testTag(BUBBLE),
    ) { if (text.isNotEmpty()) Text(text) }

    /** A column of [width] dp in the middle of the screen, also when that is wider than the screen. */
    @Composable
    private fun InColumn(
        width: Int,
        content: @Composable () -> Unit,
    ) = Column(modifier = Modifier.requiredWidth(width.dp).testTag(COLUMN)) { content() }

    private fun ComposeUiTest.bubble(): Rect = onNodeWithTag(BUBBLE).fetchSemanticsNode().place

    private fun ComposeUiTest.left(): Float = onNodeWithTag(COLUMN).fetchSemanticsNode().place.left

    private fun ComposeUiTest.text(words: String) = onNodeWithText(words, useUnmergedTree = true).fetchSemanticsNode()

    /** At 3 pixels from both edges, a corner of 6 is filled and a corner of 20 is not. */
    private fun ComposeUiTest.smallCorners(): Set<String> {
        val picture = screenshot()
        val bubble = bubble()
        val ground = picture.getPixel(0, 0)
        val corners =
            mapOf(
                "top left" to Offset(bubble.left + 3, bubble.top + 3),
                "top right" to Offset(bubble.right - 4, bubble.top + 3),
                "bottom left" to Offset(bubble.left + 3, bubble.bottom - 4),
                "bottom right" to Offset(bubble.right - 4, bubble.bottom - 4),
            )
        return corners.filterValues { picture.getPixel(it.x.toInt(), it.y.toInt()) != ground }.keys
    }

    private companion object {
        const val BUBBLE = "bubble"
        const val COLUMN = "column"

        /** How wide a chat is, and how wide a message gets in it at most. */
        val WIDEST = mapOf(280 to 258f, 387 to 356f, 760 to 699f, 826 to 760f, 1040 to 760f)

        const val LONG =
            "The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait " +
                "at 30 seconds and add a little randomness, so that not every client comes back at the same moment."
    }
}
