package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloseFullscreen
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSystemLine
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The line from the system between two messages. One dp is one pixel here, unless a test says otherwise. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class SystemLineTest {
    private val sign = Icons.Filled.CloseFullscreen

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it is as wide as its column, with its words in the middle and 16 dp above it`() {
        for (column in listOf(240, 387, 1040)) {
            for (words in listOf(SHORT, LONG)) {
                showInChat(content = {
                    Column(Modifier.requiredWidth(column.dp).testTag(COLUMN)) { NockerlSystemLine(words, icon = sign) }
                }) {
                    val (all, text) = onNodeWithTag(COLUMN).fetchSemanticsNode().place to text(words).place
                    assertEquals("$column, $words, above", 16f, text.top)
                    assertEquals("$column, $words, below", all.bottom, text.bottom)
                    assertEquals("$column, $words, in the middle", all.center.x, text.center.x, 1f)
                    // 12 dp between the words and each line, and a line is never shorter than 16 dp.
                    val free = minOf(text.left - all.left, all.right - text.right)
                    assertTrue("$column, $words, beside: $free", free >= 28)
                }
            }
        }
    }

    @Test
    fun `a line goes from both edges to the words`() =
        showInChat(content = { NockerlSystemLine(SHORT, icon = sign) }) {
            val picture = screenshot()
            val words = text(SHORT).place
            val (left, right) = words.left.toInt() to words.right.toInt()
            // A line of one pixel, in the middle of the words. Nothing else is that far to the left and to the right.
            val seen = (0 until 411).filter { x -> (-1..0).any { picture.isDrawn(x, words.center.y.toInt() + it) } }
            assertEquals("at the left", (0 until left - 12).toList(), seen.filter { it < left - 2 })
            assertEquals("at the right", (right + 12 until 411).toList(), seen.filter { it > right + 2 })
        }

    @Test
    fun `the words and the sign can be read`() {
        val tooWeak = mutableListOf<String>()
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 4f, content = { NockerlSystemLine("Cleared", icon = sign) }) {
                val picture = screenshot()
                val line = text("Cleared").place
                // The sign is 13 dp wide, and 7 dp away from the first word.
                val sign = Rect(line.left, line.top, line.left + 13 * 4, line.bottom)
                val words = Rect(line.left + 20 * 4, line.top, line.right, line.bottom)
                for ((what, area, least) in listOf(Triple("words", words, 4.5f), Triple("sign", sign, 3f))) {
                    val contrast = picture.contrastIn(area)
                    if (contrast < least) tooWeak += "$mode, $what: %.2f".format(contrast)
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    @Test
    fun `with a font twice as large the words break, and the sign grows with them`() {
        val signs =
            listOf(1, 2).map { scale ->
                var height = 0
                showInChat(
                    density = 2f,
                    fontScale = scale.toFloat(),
                    content = { NockerlSystemLine(LONG, icon = sign) },
                ) {
                    val line = text(LONG).place
                    assertTrue("$scale, inside of the screen: $line", line.left >= 0 && line.right <= 411)
                    val row = 16 * scale * 2
                    assertTrue("$scale, whole rows: $line", line.height >= 2 * row && line.height.toInt() % row == 0)
                    val picture = screenshot()
                    // It is the first thing in the first row, so it ends at the first empty column of pixels.
                    val firstRow = line.top.toInt() until line.top.toInt() + row
                    val columns =
                        (line.left.toInt()..line.right.toInt()).map { x ->
                            firstRow.filter { picture.isDrawn(x, it) }
                        }
                    val sign = columns.dropWhile { it.isEmpty() }.takeWhile { it.isNotEmpty() }.flatten()
                    height = sign.max() - sign.min() + 1
                }
                height
            }
        assertEquals("$signs", 2f, signs[1].toFloat() / signs[0], 0.15f)
    }

    @Test
    fun `a screen reader says only the words, in one go`() {
        turnScreenReaderOn()
        showInChat(content = {
            NockerlSystemLine(SHORT, icon = sign)
            NockerlSystemLine("Session resumed")
        }) { assertEquals(listOf(SHORT, "Session resumed"), readingOrder()) }
    }

    private fun ComposeUiTest.text(words: String): SemanticsNode = onNodeWithText(words).fetchSemanticsNode()

    private fun Bitmap.isDrawn(
        x: Int,
        y: Int,
    ): Boolean = getPixel(x, y) != getPixel(0, 0)

    private companion object {
        const val COLUMN = "column"
        const val SHORT = "Context compacted"
        const val LONG = "Context compacted, because the conversation had become too long for the model"
    }
}
