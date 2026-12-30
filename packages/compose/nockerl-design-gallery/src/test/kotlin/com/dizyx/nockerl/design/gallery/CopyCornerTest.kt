package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.components.NockerlSystemLine
import com.dizyx.nockerl.design.components.NockerlThinking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * The button that copies a text, in the top corner of it: in the box of a line from the system, and in the card of what
 * an agent thinks. One dp is one pixel here.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class CopyCornerTest {
    @Before
    fun host() = declareHostActivity()

    private val parts =
        mapOf<String, @Composable (text: String, onCopy: (() -> Unit)?) -> Unit>(
            "Check-in" to { text, onCopy -> NockerlSystemLine("Check-in", fullText = text, onCopy = onCopy) },
            "Thinking" to { text, onCopy -> NockerlThinking(text = text, onCopy = onCopy) },
        )

    @Test
    fun `it is there as long as the text is, and says that it has copied`() {
        for ((name, part) in parts) {
            var copied = 0
            showInChat(content = { part("The tests are done.") { copied++ } }) {
                val button = hasContentDescription("Copy: $name")
                assertEquals("$name, closed", 0, count(button))
                onNode(CLOSED).performClick()
                onNode(button).performClick()
                assertEquals(name, 1, copied)
                assertEquals("$name, right after it", listOf(0, 1), listOf(button, COPIED).map { count(it) })
                mainClock.advanceTimeBy(3_000)
                assertEquals("$name, a moment later", listOf(1, 0), listOf(button, COPIED).map { count(it) })
            }
            showInChat(content = { part("The tests are done.", null) }) {
                onNode(CLOSED).performClick()
                assertEquals("$name, without a way to copy", 0, count(hasContentDescription("Copy", substring = true)))
            }
        }
    }

    @Test
    fun `the first two lines go around it, and all others have the whole room`() {
        for ((name, part) in parts) {
            showInChat(content = { part(WORDS) {} }) {
                onNode(CLOSED).performClick()
                waitForIdle()
                val text = node(hasText(WORDS)).place
                val rows = screenshot().ends(text, line = if (name == "Thinking") 18 else 20)
                assertTrue("$name has more than three lines: $rows", rows.size > 3)
                // The sign ends where the lines end, 14 wide.
                assertEquals("$name, the sign", text.right, rows.first().last().toFloat(), 1.5f)
                // A word is one letter, so a line is full up to a few pixels.
                val lines = listOf(rows[0].first, rows[1].last) + rows.subList(2, rows.size - 1).map { it.last }
                val free = lines.map { text.right - it }
                assertTrue("$name, beside the button: $free", free.take(2).all { it in 26f..40f })
                assertTrue("$name, below it: $free", free.drop(2).all { it < 12f })
            }
        }
    }

    @Test
    fun `no word of a long text moves when all of it is shown`() =
        showInChat(content = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                val text = (1..30).joinToString("\n") { "$it $WORDS" }
                NockerlSystemLine("Log", Modifier.testTag(IT), fullText = text, defaultExpanded = true, onCopy = {})
            }
        }) {
            // Without the last of the lines, because that ends with three dots.
            val box = onNodeWithTag(IT).fetchSemanticsNode().place
            val shown = Rect(box.left + 2, box.top + 26f, box.right - 2, box.top + 26f + 11 * 20)
            val before = screenshot()
            onNode(hasContentDescription("Show all", substring = true)).performClick()
            waitForIdle()
            assertEquals(1, count(hasContentDescription("Show less: Log")))
            assertEquals(1, count(hasContentDescription("Copy: Log")))
            assertEquals("the same pixels", null, before.changes(screenshot(), shown))
        }

    @Test
    fun `it copies all that stands in the box, so it is beside whatever comes first`() {
        val long = "Look whether the tests on main are done, and go on with the list after that"
        val other = "When something is red, say which test it is."
        showInChat(content = {
            NockerlSystemLine("Check-in", line = long, fullText = other, defaultExpanded = true, onCopy = {})
            NockerlSystemLine("Own", defaultExpanded = true, onCopy = {}) { Text(other) }
        }) {
            val (first, own) = listOf("Check-in", "Own").map { node(hasContentDescription("Copy: $it")).place.center.y }
            assertEquals(node(hasText(long)).place.top + 10, first, 1f)
            val alone = onAllNodes(hasText(other)).fetchSemanticsNodes().last().place
            assertEquals(alone.top + 10, own, 1f)
            assertTrue("as wide as the room beside it: $alone", alone.right <= 411 - 14 - 28)
        }
    }

    @Test
    fun `a text that is still growing never touches it, and its words stay where they are`() {
        // Always up to the end of a word.
        var words by mutableStateOf(WORDS.take(199))
        showInChat(content = { NockerlThinking(text = words, defaultExpanded = true, onCopy = {}) }) {
            val text = node(hasText(words)).place
            val firstTwo = Rect(text.left, text.top, text.right, text.top + 2 * 18)
            val before = screenshot()
            mainClock.autoAdvance = false
            repeat(5) {
                runOnIdle { words = WORDS.take(words.length + 8) }
                // What is wrong for only one frame flickers.
                repeat(3) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    assertEquals("$words: the same pixels", null, before.changes(screenshot(), firstTwo))
                }
                assertEquals(words, 1, count(hasText(words)))
            }
        }
    }

    @Test
    fun `a finger that closes the box does not copy`() {
        for ((name, part) in parts) {
            var copied = 0
            showInChat(content = { part("The tests are done.") { copied++ } }) {
                onNode(CLOSED).performClick()
                waitForIdle()
                // The arrow is above the button. This is the last pixel of its row.
                onNode(OPEN).performTouchInput { click(Offset(centerX * 2 - 21, height - 1f)) }
                waitForIdle()
                assertEquals(name, listOf(0, 1), listOf(copied, count(CLOSED)))
            }
        }
    }

    @Test
    fun `a screen reader says the text without our line breaks, and what the button copies`() {
        turnScreenReaderOn()
        showInChat(content = {
            NockerlSystemLine("Check-in", fullText = WORDS, defaultExpanded = true, onCopy = {})
        }) { assertEquals(setOf("Check-in", WORDS, "Copy: Check-in"), readingOrder().toSet()) }
    }

    private fun ComposeUiTest.count(what: SemanticsMatcher): Int = onAllNodes(what).fetchSemanticsNodes().size

    /** The one that is on the screen. Another one can be there only to say how high it would be. */
    private fun ComposeUiTest.node(what: SemanticsMatcher): SemanticsNode =
        onAllNodes(what).fetchSemanticsNodes().single { it.layoutInfo.isPlaced }

    /** Where in [area] something looks different on the [other] one. */
    private fun Bitmap.changes(
        other: Bitmap,
        area: Rect,
    ): String? {
        val wide = area.width.toInt()
        val (one, two) = colors(area) to other.colors(area)
        val places = one.indices.filter { one[it] != two[it] }.map { it % wide to it / wide }
        if (places.isEmpty()) return null
        return "x ${places.minOf { it.first }} to ${places.maxOf { it.first }}, " +
            "y ${places.minOf { it.second }} to ${places.maxOf { it.second }}: ${places.size}"
    }

    /** For each line of a text: where the words of it end, and where the last thing in it ends. */
    private fun Bitmap.ends(
        text: Rect,
        line: Int,
    ): List<IntRange> {
        val ground = getPixel(text.left.toInt() - 1, text.top.toInt())
        return (text.top.toInt() until text.bottom.toInt() step line).map { top ->
            val drawn =
                (text.left.toInt()..text.right.toInt()).filter { x ->
                    (top until top + line).any { getPixel(x, it) != ground }
                }
            // Between two words there are four pixels, and before the button there are more than ten.
            val end = drawn.zipWithNext().firstOrNull { (a, b) -> b - a > 10 }?.first ?: drawn.last()
            end..drawn.last()
        }
    }

    private companion object {
        const val IT = "it"
        val CLOSED = hasStateDescription("Collapsed")
        val OPEN = hasStateDescription("Expanded")
        val COPIED = hasContentDescription("Copied")
        val WORDS = "a e o n u s ".repeat(30).trim()
    }
}
