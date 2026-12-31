package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.OTHER
import com.dizyx.nockerl.design.components.NockerlMessagePosition
import com.dizyx.nockerl.design.components.NockerlMessagePosition.ALONE
import com.dizyx.nockerl.design.components.NockerlMessagePosition.FIRST
import com.dizyx.nockerl.design.components.NockerlMessageSender
import com.dizyx.nockerl.design.components.NockerlProseHeading
import com.dizyx.nockerl.design.components.NockerlProsePoint
import com.dizyx.nockerl.design.components.NockerlProseQuote
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlWaits
import com.dizyx.nockerl.design.tokens.ThemeMode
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
 * A message from somewhere else: where it stands, where the name of its sender is, and what one sees of a long one.
 *
 * One dp is one pixel here, so the screen is 411 by 891 pixels.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageOthersTest {
    private var waits by mutableStateOf<NockerlWaits?>(null)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it stands in the middle, reaches neither side, and is always equally wide`() {
        for ((column, wide) in mapOf(280 to 235f, 411 to 345f, 760 to 638f, 826 to 694f, 1040 to 694f)) {
            for (text in listOf("Yes.", LONG)) {
                showInChat(content = {
                    Column(Modifier.requiredWidth(column.dp).testTag(COLUMN)) { Note { Words(text) } }
                }) {
                    assertEquals("$column", wide, bubble().width)
                    val middle =
                        onNodeWithTag(COLUMN)
                            .fetchSemanticsNode()
                            .place.center.x
                    assertEquals("$column, in the middle", middle, bubble().center.x, 0.5f)
                }
            }
        }
    }

    @Test
    fun `the name of the sender lies on its upper edge, and of several in a row only the first one has it`() {
        for (position in NockerlMessagePosition.entries) {
            showInChat(content = { Note(position) { Words("Yes.") } }) {
                val hasTag = position == ALONE || position == FIRST
                onAllNodes(hasContentDescription(OPEN)).assertCountEquals(if (hasTag) 1 else 0)
                assertEquals("$position", if (hasTag) 26f else 8f, bubble().top)
                // The words begin 18 below the edge when half of a tag hangs in there, and 12 otherwise.
                assertEquals("$position", if (hasTag) 18f else 12f, text("Yes.").place.top - bubble().top)
                if (!hasTag) return@showInChat
                // The tag is 24 high. A finger reaches 16 above it, 8 below it and 8 beside it.
                val area = onNodeWithContentDescription(OPEN).fetchSemanticsNode().place
                assertEquals("$position", bubble().top - 28 to bubble().top + 20, area.top to area.bottom)
                assertEquals("$position, in the middle", bubble().center.x, area.center.x, 0.5f)
            }
        }
    }

    @Test
    fun `a long name never reaches the corners, and the project gives way before it`() {
        val sender = PM.copy(name = "Everything about the shelves", of = "Bookshop in the old town, near the river")
        for (scale in listOf(1f, 1.3f, 2f)) {
            showInChat(fontScale = scale, content = { Note(sender = sender) { Words("Yes.") } }) {
                val area = onNodeWithContentDescription("Open", substring = true).fetchSemanticsNode().place
                val (left, right) = area.left + 8 to area.right - 8
                assertTrue("letters $scale times as large: $left to $right", left >= bubble().left + 12)
                assertTrue("letters $scale times as large: $left to $right", right <= bubble().right - 12)
            }
        }
    }

    @Test
    fun `one sees three lines of a long text, and a tap shows all of it`() =
        showInChat(content = { Note { Words(LONG) } }) {
            val text = text(LONG)
            val third = text.place.top + text.lines.getLineBottom(2)
            val end = { endOf("Show") }
            assertEquals("below the third line", third, end(), 0.5f)
            // Below it are 6, the button of 18, 2 and the edge of 12.
            assertEquals(third + 38, bubble().bottom, 0.5f)
            onNodeWithContentDescription("Show all: PM").performClick()
            waitForIdle()
            assertEquals("below the last line", text(LONG).place.bottom, end(), 0.5f)
            assertEquals(text(LONG).place.bottom + 38, bubble().bottom, 0.5f)
            onNodeWithContentDescription("Show less: PM").performClick()
            waitForIdle()
            assertEquals("folded up again", third, end(), 0.5f)
        }

    @Test
    fun `a text is whole when the button would take as much room as the rest of it`() {
        for ((lines, isWhole) in mapOf(1 to true, 3 to true, 4 to true, 5 to false)) {
            val words = (1..lines).joinToString("\n") { "line $it" }
            for (note in listOf<@Composable () -> Unit>({ Words(words) }, { Text(words) })) {
                showInChat(content = { Note { note() } }) {
                    val buttons = onAllNodes(hasContentDescription("Show all: PM")).fetchSemanticsNodes()
                    assertEquals("$lines lines", !isWhole, buttons.any { it.layoutInfo.isPlaced })
                    val high = if (isWhole) text(words).place.bottom + 12 else text(words).place.top + 3 * 20 + 38
                    assertEquals("$lines lines", high, bubble().bottom, 0.5f)
                }
            }
        }
    }

    @Test
    fun `whatever is in it, it ends below a whole line`() {
        for ((name, note) in notes) {
            for (scale in listOf(1f, 1.3f, 2f)) {
                showInChat(fontScale = scale, content = { Note { note() } }) {
                    val end = endOf("Show all", scale)
                    val seen = "$name, letters $scale times as large, at $end"
                    val lines = lines()
                    assertTrue("below a line, $seen: $lines", lines.any { abs(it.endInclusive - end) <= 1f })
                    val cut = lines.filter { it.start < end - 1 && it.endInclusive > end + 1 }
                    assertEquals("cut in two, $seen", emptyList<Any>(), cut)
                    val above = lines.filter { it.endInclusive <= end + 1 }.map { (it.start + it.endInclusive) / 2 }
                    val rows = above.sorted().fold(0 to -99f) { (n, y), at -> if (at - y > 8) n + 1 to at else n to y }
                    assertEquals("so many lines, $seen: $lines", 3, rows.first)
                }
            }
        }
    }

    @Test
    fun `whoever asks beforehand hears how high it will be, whatever is in it`() {
        for ((name, note) in notes) {
            val (asked, real) =
                listOf(Modifier.height(IntrinsicSize.Min), Modifier).map { size ->
                    var high = 0f
                    showInChat(content = { Row(size.testTag(ROW)) { Note { note() } } }) {
                        high = onNodeWithTag(ROW).fetchSemanticsNode().place.height
                    }
                    high
                }
            assertEquals(name, real, asked, 0.5f)
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxhdpi")
    fun `the third line ends with three dots, and with nothing behind them`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 3f, content = { Note { Words(LONG) } }) {
                val text = text(LONG)
                val lines = text.lines
                val (top, base) = listOf(lines.getLineTop(2), lines.getLineBaseline(2)).map { it + text.place.top }
                val area = Rect(text.place.right - 60 * 3, top, bubble().right - 2 * 3, base + 3)
                val runs = screenshot().inkIn(area)
                val (word, dots) = runs.dropLast(3).last() to runs.takeLast(3)
                for (dot in dots) {
                    assertTrue("$mode, a dot is small: $dot", dot.width <= 9 && dot.top >= base - 9)
                }
                assertTrue("$mode, and a letter is not: $word", word.top < base - 12)
                assertTrue("$mode, inside of the text: ${dots.last()}", dots.last().right <= text.place.left + 321 * 3)
            }
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxhdpi")
    fun `where dots can't stand, the end of the third line fades out`() {
        val texts = listOf<@Composable () -> Unit>({ Text(LONG) }, { NockerlCodeBlock(CODE) })
        for (note in texts) {
            showInChat(density = 3f, content = { Note { note() } }) {
                val end = endOf("Show all", at = 3f)
                val area = Rect(bubble().left + 36, end - 45, bubble().right - 36, end - 15)
                val picture = screenshot()
                val strength =
                    listOf(0f to 0.5f, 0.85f to 1f).map { (from, to) ->
                        val wide = area.width
                        picture.contrastIn(area.copy(left = area.left + wide * from, right = area.left + wide * to))
                    }
                assertTrue("$strength", strength.first() > 6f && strength.last() < strength.first() / 2)
            }
        }
    }

    @Test
    fun `it gets paler while it waits, and one never sees its edge through the name`() =
        showInChat(ThemeMode.LIGHT, content = { Note { Words("Yes.") } }) {
            // Six from its left end, there is nothing in the tag but its ground.
            val x =
                onNodeWithContentDescription(OPEN)
                    .fetchSemanticsNode()
                    .place.left
                    .toInt() + 8 + 6
            val (above, below) = bubble().top.toInt() to bubble().bottom.toInt()
            val (before, after) =
                listOf(null, NockerlWaits.NEXT_STEP).map {
                    waits = it
                    waitForIdle()
                    val picture = screenshot()
                    val inTag = (above - 4..above + 3).map { y -> Color(picture.getPixel(x, y)) }.toSet()
                    assertEquals("the ground of the tag, $it", 1, inTag.size)
                    inTag.single() to Color(picture.getPixel(x, below - 6))
                }
            assertTrue("the tag, $before and $after", after.first.luminance() < before.first.luminance())
            assertTrue("the box, $before and $after", after.second.luminance() < before.second.luminance())
        }

    @Composable
    private fun Note(
        position: NockerlMessagePosition = ALONE,
        sender: NockerlMessageSender = PM,
        note: @Composable () -> Unit,
    ) = NockerlMessage(
        from = OTHER,
        sender = sender,
        position = position,
        waits = waits,
        bubbleModifier = Modifier.testTag(BUBBLE),
    ) { note() }

    /** Where what one sees of the text ends: 6 above the words of the button, which are 18 high. */
    private fun ComposeUiTest.endOf(
        words: String,
        scale: Float = 1f,
        at: Float = 1f,
    ): Float {
        val button = onNodeWithContentDescription(words, substring = true).fetchSemanticsNode().place
        return button.center.y - (6 + 9 * scale) * at
    }

    /** All lines of all texts in it, also of those that nobody sees yet. */
    private fun ComposeUiTest.lines(): List<ClosedFloatingPointRange<Float>> {
        val texts = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), true)
        return texts.fetchSemanticsNodes().flatMap { text ->
            val (top, lines) = text.place.top to text.lines
            val isBeside = lines.layoutInput.text.text in listOf("PM", "Bookshop", "Show all")
            if (isBeside) return@flatMap emptyList()
            (0 until lines.lineCount).map { top + lines.getLineTop(it)..top + lines.getLineBottom(it) }
        }
    }

    /** Every stretch of ink in [area], from left to right. */
    private fun Bitmap.inkIn(area: Rect): List<Rect> {
        val ground = groundAndInk(area).first
        val (rows, runs) = (area.top.toInt() until area.bottom.toInt()) to mutableListOf<Rect>()
        for (x in area.left.toInt() until area.right.toInt()) {
            val inked = rows.filter { contrast(Color(getPixel(x, it)), ground) > 2.5f }
            if (inked.isEmpty()) continue
            val here = Rect(x.toFloat(), inked.first().toFloat(), x + 1f, inked.last() + 1f)
            val before = runs.lastOrNull()?.takeIf { it.right == here.left }
            if (before != null) runs.removeAt(runs.lastIndex)
            runs += before?.run { Rect(left, minOf(top, here.top), here.right, maxOf(bottom, here.bottom)) } ?: here
        }
        return runs
    }

    private fun ComposeUiTest.bubble(): Rect = onNodeWithTag(BUBBLE).fetchSemanticsNode().place

    private fun ComposeUiTest.text(words: String) = onNodeWithText(words, useUnmergedTree = true).fetchSemanticsNode()

    private companion object {
        const val BUBBLE = "bubble"
        const val ROW = "row"
        const val COLUMN = "column"
        const val OPEN = "Open the chat of PM, Bookshop"
        val PM = NockerlMessageSender("PM", of = "Bookshop", onOpen = {})
        const val LONG =
            "The reconnect loop has no limit, so it hammers the gateway when the network is down. I cap the wait " +
                "at 30 seconds and add a little randomness, so that not every client comes back at the same moment. " +
                "The tests for it are green, and the page about the network says how long it waits now."
        val CODE = (1..14).joinToString("\n") { "val line$it = readLines(\"shelves-and-boxes.txt\")" }

        /** Everything that can be in one, always with more than three lines. */
        val notes: Map<String, @Composable () -> Unit> =
            mapOf(
                "a text" to { Words(LONG) },
                "a plain text" to { Text(LONG) },
                "two texts" to {
                    Column {
                        Words("Version 2.4 is out.")
                        Words(LONG)
                    }
                },
                "a list" to { Column { repeat(6) { NockerlProsePoint("•") { Words("point $it") } } } },
                "a list with long points" to {
                    Column { repeat(3) { NockerlProsePoint("$it.") { Words(LONG) } } }
                },
                "a heading" to {
                    Column {
                        NockerlProseHeading(AnnotatedString("The network"), level = 2)
                        Words(LONG)
                    }
                },
                "a quote" to { NockerlProseQuote { Words(LONG) } },
                "a table" to {
                    NockerlProseTable(
                        listOf("Book", "Sold"),
                        List(6) { listOf("Book $it", "${40 - it}") },
                    )
                },
                "a table with long cells" to {
                    NockerlProseTable(listOf("Book", "About it"), List(3) { listOf("Book $it", LONG) })
                },
                "a picture" to {
                    Column {
                        Box(Modifier.size(160.dp, 90.dp))
                        Words(LONG)
                    }
                },
            )

        @Composable
        fun Words(words: String) = NockerlProseText(AnnotatedString(words))
    }
}
