package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlDiffKind.ADDED
import com.dizyx.nockerl.design.components.NockerlDiffKind.SAME
import com.dizyx.nockerl.design.components.NockerlDiffLine
import com.dizyx.nockerl.design.components.NockerlDiffView.SPLIT
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** How a diff looks: where the lines stand at every width, how high everything is, and whether it can be read. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w800dp-h891dp-mdpi")
class DiffTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `below 640 there is one column with one number, and from there on two of them, or two halves`() {
        val (before, after) = "a line\nold line\nend line" to "a line\nnew line\nend line"
        // 12 at the side, two digits and a space for each number, the sign, and one more space. A letter has 7.
        val (one, two) = 12f + 3 * 7 + 7 + 7 to 12f + 2 * 3 * 7 + 7 + 7
        // The box has an edge of 1.
        for ((width, start) in listOf(641 to one, 642 to two)) {
            at(width, { NockerlDiff(before, after) }) { assertEquals("$width", listOf(1 + start), lefts("line")) }
        }
        val halves: @Composable () -> Unit = { NockerlDiff(before, after, view = SPLIT) }
        at(641, halves) { assertEquals("too narrow", listOf(1 + one), lefts("line")) }
        at(642, halves) {
            assertEquals(listOf(1 + one, 1 + 320 + one), lefts("line"))
            val (left, right) = listOf(node("Old: old"), node("New: new")).map { it.place }
            assertEquals(left.top to left.height, right.top to right.height)
        }
        at(300, { NockerlDiff(before, after, size = SLIM) }) {
            assertEquals("only the signs in a card", listOf(1 + 10f + 7 + 7), lefts("line"))
        }
    }

    @Test
    fun `side by side, a line that breaks makes both halves of its row higher`() {
        val long = "word ".repeat(20).trim()
        at(700, { NockerlDiff("$long\nend", "word\nend", view = SPLIT) }) {
            val (left, right) = listOf(node("Old: $long"), node("New: word")).map { it.place }
            // 99 letters. In half of 698 there is room for 40 of them, so it has three rows. The last line has one.
            assertEquals(listOf(4 * 20f, 4 * 20f), listOf(left.height, right.height))
            val picture = screenshot()
            val colors =
                listOf(left, right).map { half -> List(4) { picture.at(half.left - 3, half.top + 20 * it + 1) } }
            for ((index, rows) in colors.withIndex()) {
                assertEquals("half $index has its color in all three rows", 1, rows.take(3).toSet().size)
                assertTrue("and the last line has none", rows.last() !in rows.take(3))
            }
            assertTrue("red and green", colors[0][0] != colors[1][0])
        }
    }

    @Test
    fun `it is as high as its lines and its bands, and a band touches the edge`() {
        val long = (1..30).joinToString("\n") { "$it" }
        val patch =
            listOf(NockerlDiffLine(SAME, "a", 5, 5), NockerlDiffLine(ADDED, "b"), NockerlDiffLine(SAME, "c", 9, 10))
        // The edge has 1 above and below. The bar is 33 high, and in a card 24. A band is 8 higher than a line.
        val (bar, slim) = 2f + 33 to 2f + 24
        val diffs: List<Pair<Float, @Composable () -> Unit>> =
            listOf(
                bar + 28 + 2 * 20 + 8 to { NockerlDiff("a", "b") },
                bar + 8 + 2 * 20 + 8 to { NockerlDiff("a", "b", showLineNumbers = false) },
                slim + 2 + 2 * 16 + 8 to { NockerlDiff("a", "b", size = SLIM) },
                // Two places, each with a band above it.
                bar + 28 + 2 * 20 + 28 + 20 + 8 to { NockerlDiff(patch) },
                // The change is in line 15: a band, 3 + 2 + 3 lines, and a band.
                bar + 28 + 8 * 20 + 28 to { NockerlDiff(long, long.replace("\n15\n", "\nnew\n")) },
                slim + 24 + 8 * 16 + 24 to { NockerlDiff(long, long.replace("\n15\n", "\nnew\n"), size = SLIM) },
                bar + 28 + 28 + 2 * 20 + 8 to { NockerlDiff("a\r\nb", "a\nb") },
                // "Show all" is 33 high, and 29 in a card.
                bar + 28 + 3 * 20 + 8 + 33 to { NockerlDiff("", long, maxLines = 3) },
                slim + 2 + 3 * 16 + 8 + 29 to { NockerlDiff("", long, size = SLIM, maxLines = 3) },
                // Without any line there is only the free room.
                bar + 8 + 8 to { NockerlDiff("", "") },
            )
        for ((index, diff) in diffs.withIndex()) {
            at(600, { Box(Modifier.testTag(BOX)) { diff.second() } }) {
                assertEquals("diff $index", diff.first, onNodeWithTag(BOX).fetchSemanticsNode().place.height)
            }
        }
    }

    @Test
    fun `its bar and its edge are the ones of the code box`() {
        for (size in NockerlCodeBlockSize.entries) {
            val boxes =
                listOf<@Composable () -> Unit>(
                    { NockerlCodeBlock("a", filename = "a.txt", size = size) },
                    { NockerlDiff("", "", path = "a.txt", size = size) },
                )
            val (code, diff) =
                boxes.map { box ->
                    var picture: Bitmap? = null
                    at(300, box) { picture = screenshot() }
                    checkNotNull(picture)
                }
            // The name of a file is not gray in a card, and the counts stand in front of the copy button.
            val name = if (size == SLIM) 9f else 200f
            for (area in listOf(Rect(0f, 0f, name, 24f), Rect(270f, 0f, 300f, 24f))) {
                assertTrue("$size, $area", code.colors(area) == diff.colors(area))
            }
        }
    }

    @Test
    @Config(qualifiers = "w600dp-h891dp-xxxhdpi")
    fun `every word can be read, on the color of its line, on the stronger one of a changed word, and in the bar`() {
        val tooWeak = mutableListOf<String>()
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (slim in listOf(false, true)) {
                val (before, after) = "let wait = 1000;" to "let wait = 3000; // \u202E"
                showInChat(mode, density = 4f, content = {
                    if (slim) {
                        NockerlDiff(before, after, path = "folder/file", size = SLIM)
                    } else {
                        NockerlDiff(before, after, path = "folder/file")
                    }
                }) {
                    val picture = screenshot()
                    // Everything stands on lines of 20, or of 16 in a card. The bar has 6 above its words, or 4.
                    val (top, high) = if (slim) 1 + 24 + 2 to 16 else 1 + 33 + 28 to 20
                    val start = if (slim) 1 + 10 + 15 else 1 + 12 + 5 * 7 + 1

                    fun check(
                        what: String,
                        area: Rect,
                    ) {
                        val contrast = picture.contrastIn(area)
                        if (contrast < 4.5f) tooWeak += "$mode, slim: $slim, $what: %.2f".format(contrast)
                    }

                    fun inLine(
                        line: Int,
                        from: Int,
                        until: Int,
                    ): Rect {
                        val (left, right) = listOf(from, until).map { (start + it * 7.34f) * 4 }
                        return Rect(left, (top + line * high + 1) * 4f, right, (top + (line + 1) * high - 1) * 4f)
                    }
                    check("folder", Rect(12 * 4f, 8 * 4f, 40 * 4f, 22 * 4f))
                    check("the old line", inLine(0, from = 0, until = 8))
                    check("its changed word", inLine(0, from = 11, until = 15))
                    check("the new line", inLine(1, from = 0, until = 8))
                    check("its changed word", inLine(1, from = 11, until = 15))
                    if (!slim) check("where it is", Rect(13 * 4f, (1 + 33 + 5) * 4f, 80 * 4f, (1 + 33 + 23) * 4f))
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    @Test
    fun `with larger letters nothing is cut off, and what is known about the file goes below its name`() {
        val path = "src/net/reconnect.ts"
        for ((fontScale, isBelow) in listOf(1f to false, 2f to true)) {
            showInChat(fontScale = fontScale, content = {
                Box(Modifier.width(355.dp)) {
                    NockerlDiff("a", "b", path = path, language = "TypeScript", isNew = true)
                }
            }) {
                val (name, counts) = listOf(node(path).place, said("1 new line, 1 old line").place)
                assertEquals("$fontScale: $name, $counts", isBelow, counts.top >= name.bottom)
                assertEquals("$fontScale", emptyList<String>(), cutOff())
            }
        }
    }

    @Test
    fun `a band has room for all of its words, also when they need several rows`() {
        val long = (1..30).joinToString("\n") { "line $it" }
        val diffs: Map<List<String>, @Composable () -> Unit> =
            mapOf(
                listOf("Expand 11 unchanged lines", "From line 1", "line 12") to
                    { NockerlDiff(long, long.replace("line 15", "new")) },
                listOf("More than 5,000 lines are not compared.", "a line") to
                    { NockerlDiff("", "a line\n".repeat(5_001), maxLines = 3) },
            )
        for ((words, diff) in diffs) {
            showInChat(fontScale = 2f, content = { Box(Modifier.width(355.dp)) { diff() } }) {
                val places = words.map { onNode(says(it), useUnmergedTree = true).fetchSemanticsNode().place }
                for ((one, next) in places.zipWithNext()) assertTrue("$one, then $next", one.bottom <= next.top)
                assertEquals(emptyList<String>(), cutOff())
            }
        }
    }

    private fun says(words: String): SemanticsMatcher = hasText(words, substring = true) or hasContentDescription(words)

    private fun at(
        width: Int,
        content: @Composable () -> Unit,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = { Box(Modifier.width(width.dp)) { content() } }) { then() }

    private fun ComposeUiTest.node(words: String): SemanticsNode =
        onAllNodes(hasText(words, substring = true)).fetchSemanticsNodes().first()

    private fun ComposeUiTest.said(words: String): SemanticsNode =
        onNode(hasContentDescription(words)).fetchSemanticsNode()

    /** Where the texts with these [words] begin. */
    private fun ComposeUiTest.lefts(words: String): List<Float> =
        onAllNodes(hasText(words, substring = true)).fetchSemanticsNodes().map { it.place.left }.distinct()

    private fun Bitmap.at(
        x: Float,
        y: Float,
    ): Int = getPixel(x.toInt(), y.toInt())

    private companion object {
        const val BOX = "box"
    }
}
