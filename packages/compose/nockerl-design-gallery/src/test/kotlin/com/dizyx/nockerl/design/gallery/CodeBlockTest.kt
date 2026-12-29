package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlCodeKind
import com.dizyx.nockerl.design.components.NockerlCodePiece
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.tokens.NockerlTypography
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.dizyx.nockerl.design.tokens.nockerlMono
import kotlinx.coroutines.runBlocking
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
 * What can be read in the code box, how large it is, and which of its lines exist. One dp is one pixel
 * here, unless a test says otherwise, and the screen is 411 by 891 dp.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class CodeBlockTest {
    private var written by mutableIntStateOf(1)
    private val file = file(5_000)

    @Before
    fun host() = declareHostActivity()

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxxhdpi")
    fun `everything in the box can be read, also in a line that is pointed out`() {
        val words = NockerlCodeKind.entries.map { it.name.take(4) } + "rest"
        val line =
            NockerlCodeKind.entries.map { NockerlCodePiece("${it.name.take(4)} ", it) } + NockerlCodePiece("rest")
        val tooWeak = mutableListOf<String>()
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            for (size in NockerlCodeBlockSize.entries) {
                showInChat(mode, density = 4f, content = {
                    NockerlMessage(from = AGENT) {
                        NockerlCodeBlock(
                            code = listOf(line, line, line),
                            modifier = Modifier.testTag(BOX),
                            filename = "Backoff.kt",
                            language = "Kotlin",
                            showLineNumbers = true,
                            highlightLines = listOf(2),
                            maxLines = 2,
                            size = size,
                        )
                    }
                }) {
                    val picture = screenshot()

                    fun check(
                        what: String,
                        area: Rect,
                        least: Float = 4.5f,
                    ) {
                        val contrast = picture.contrastIn(area)
                        if (contrast < least) tooWeak += "$mode, $size, $what: %.2f".format(contrast)
                    }
                    val code = codes().single()
                    for (row in 0..1) {
                        val rowText = code.rows()[row].first
                        val start = code.lines.getLineStart(row)
                        for (word in words) {
                            val from = start + rowText.indexOf(word)
                            check("$word in line ${row + 1}", code.placeOf(from, from + word.length))
                        }
                        // The numbers stand in front of it, and nobody hears them. So they have no node of their own.
                        val high = code.lines.getLineTop(row)..code.lines.getLineBottom(row)
                        val number = Rect(box().left + 4 * 13, high.start, code.place.left - 4 * 20, high.endInclusive)
                        check("number ${row + 1}", number.translate(0f, code.place.top))
                    }
                    check("name", text("Backoff.kt").letters)
                    check("language", text("kotlin").letters)
                    check("copy", onNodeWithContentDescription("Copy code").fetchSemanticsNode().place, least = 3f)
                    val all = onNodeWithText("Show all 3 lines").fetchSemanticsNode().place
                    // The words are 16 letters of 12 dp, and the arrow stands behind them.
                    val (top, bottom) = all.center.y - 4 * 8 to all.center.y + 4 * 8
                    check("show all", Rect(all.left + 4 * 12, top, all.left + 4 * 90, bottom))
                    check("arrow", Rect(all.left + 4 * 100, top, all.left + 4 * 130, bottom), least = 3f)
                }
            }
        }
        assertEquals(emptyList<String>(), tooWeak)
    }

    @Test
    fun `it is as wide as its column, and as high as its rows`() {
        for (lines in listOf(1, 12, 60, 500)) {
            for (size in NockerlCodeBlockSize.entries) {
                for (name in listOf(null, "Output")) {
                    for (cut in listOf(false, true)) {
                        showInChat(content = {
                            InColumn(387) {
                                val most = if (cut) 1 else Int.MAX_VALUE
                                NockerlCodeBlock(file(lines), Modifier.testTag(BOX), name, maxLines = most, size = size)
                            }
                        }) {
                            val isSlim = size == SLIM
                            val row = if (isSlim) 16 else 20
                            val withName = if (isSlim) 4 + 20 + 2 else 6 + 20 + 6 + 1 + 8
                            val above = if (name == null) 8 else withName
                            val button = if (isSlim) 1 + 4 + 20 + 4 else 1 + 6 + 20 + 6
                            val below = 8 + if (cut && lines > 1) button else 0
                            // Its edge is one pixel at each side.
                            val high = 1f + above + (if (cut) 1 else lines) * row + below + 1
                            assertEquals("$lines, $size, $name, $cut", 387f, box().width)
                            assertEquals("$lines, $size, $name, $cut", high, box().height)
                        }
                    }
                }
            }
        }
    }

    @Test
    fun `while code is written, nothing moves that is there already`() {
        val words = file(8).split(" ")
        for (wrap in listOf(false, true)) {
            written = 1
            showInChat(content = {
                NockerlMessage(from = AGENT) {
                    val code = words.take(written).joinToString(" ")
                    NockerlCodeBlock(
                        code,
                        Modifier.testTag(BOX),
                        language = "Kotlin",
                        showLineNumbers = true,
                        wrap = wrap,
                    )
                }
            }) {
                val seen =
                    words.indices.map { count ->
                        written = count + 1
                        waitForIdle()
                        listOf(box().width, box().top, codes().first().place.left, codes().first().place.top)
                    }
                assertEquals("wrap $wrap", 1, seen.toSet().size)
            }
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxhdpi")
    fun `of 5,000 lines only the ones near the screen exist, and each one is where it belongs`() {
        // A phone has about three pixels for each dp. So the code is 300,000 pixels high.
        val dp = 3
        for (wrap in listOf(false, true)) {
            val list = LazyListState()
            showInChat(density = 3f, content = {
                LazyColumn(state = list) {
                    item { Text("above") }
                    item {
                        NockerlMessage(from = AGENT) {
                            NockerlCodeBlock(file, Modifier.testTag(BOX), "a.ts", showLineNumbers = true, wrap = wrap)
                        }
                    }
                    item { Text("below") }
                }
            }) {
                for (hidden in listOf(0, 990, 4_321, 50_000, 99_300)) {
                    runOnIdle { runBlocking { list.scrollToItem(1, hidden * dp) } }
                    waitForIdle()
                    // The code begins below the edge, the bar and 8 dp, and each line has one row of 20 dp.
                    val top = box().top + (1 + 33 + 8) * dp
                    val row = 20 * dp
                    val there = codes().flatMap { it.rows() }
                    val wrong = there.filter { (words, at) -> at != top + (numberOf(words) - 1) * row }
                    assertEquals("wrap $wrap, $hidden", emptyList<Any>(), wrong)
                    val numbers = there.map { (words, _) -> numberOf(words) }
                    val onScreen = (1..5_000).filter { top + it * row > 0 && top + (it - 1) * row < 891 * dp }
                    assertTrue("wrap $wrap, $hidden, all on the screen", numbers.containsAll(onScreen))
                    assertTrue("wrap $wrap, $hidden, and few others: ${numbers.size}", numbers.size <= 120)
                }
            }
        }
    }

    @Test
    fun `a line without an end is there from its first letter to its last`() {
        val line = (1..14_000).joinToString(",")
        for (wrap in listOf(false, true)) {
            showInChat(content = { NockerlCodeBlock(line, wrap = wrap, maxLines = 100) }) {
                val rows = codes().flatMap { it.rows() }.map { it.first }
                assertTrue("wrap $wrap, it breaks", rows.size in 2..100)
                assertTrue("wrap $wrap", line.startsWith(rows.joinToString("")))
            }
        }
    }

    @Test
    fun `a line that is too long scrolls to its very end, whatever is in it`() {
        val lines =
            listOf(
                "x".repeat(120) + "|",
                "┌" + "─".repeat(100) + "┐",
                "漢字".repeat(30) + "|",
                "✓ done, ✗ failed ".repeat(6) + "|",
                "😀".repeat(40) + "|",
                "é".repeat(100) + "|",
            )
        for (line in lines) {
            showInChat(density = 2f, content = { NockerlCodeBlock(line, Modifier.testTag(BOX), filename = "Output") }) {
                scrollToTheEnd()
                waitForIdle()
                val code = codes().single()
                val end = code.placeOf(line.length - 1, line.length).right
                // 12 dp are free behind it, and the edge.
                assertEquals("'${line.take(8)}', behind its end", box().right - 2 * 13, end, 2 * 3f)
            }
        }
    }

    @Test
    fun `a table that a command has drawn is straight, whatever is in it`() {
        val table =
            """
            ┌──────────────┬──────┐
            │ test         │ time │
            ├──────────────┼──────┤
            │ ✓ passed     │ 2 ms │
            │ ✗ Größe      │ 漢字 │
            │ ⚡ fast ✅   │ 3 ms │
            │ 👩‍👧 e\u0301 👍🏽      │ ● ▶  │
            └──────────────┴──────┘
            """.trimIndent().replace("\\u0301", "\u0301")
        for (scale in listOf(1f, 2f)) {
            showInChat(density = 2f, fontScale = scale, content = { NockerlCodeBlock(table) }) {
                val code = codes().single()
                val letter = code.placeOf(table.indexOf("test"), table.indexOf("test") + 1).width
                var from = 0
                for (row in table.lines()) {
                    // The lines between the columns, and the last one.
                    val lines = row.indices.filter { row[it] in "┌┬┐│├┼┤└┴┘" }
                    val places =
                        lines.map {
                            (code.placeOf(from + it, from + it + 1).center.x - code.place.left) /
                                letter
                        }
                    val away = places.zip(listOf(0.5f, 15.5f, 22.5f)) { is_, should -> abs(is_ - should) }
                    assertTrue("$scale, '$row': $places", away.size == 3 && away.all { it < 0.25f })
                    from += row.length + 1
                }
            }
        }
    }

    @Test
    fun `names from other languages are as wide as all other letters, and a table with them is straight`() {
        // Polish, Czech, Hungarian, Turkish and Vietnamese. Space Mono has all of these letters.
        val names = listOf("Łukasz Żółć", "Jiří Dvořák", "Győző Erdős", "Işık Çağ", "Nguyễn Thị Hằng")
        val style = NockerlTypography.bodySmall.nockerlMono()
        showInChat(density = 3f, content = { for (name in names + "test") Text(name, style = style) }) {
            val letters = (names + "test").associateWith { text(it).lines.getLineRight(0) / it.length }
            assertEquals("$letters", 1, letters.values.toSet().size)
        }
        // These two alphabets come from another font.
        val all = names + "Ελένη" + "Дмитрий"
        val table = all.joinToString("\n") { "│ ${it.padEnd(16)} │" }
        showInChat(density = 3f, content = { NockerlCodeBlock(table) }) {
            val code = codes().single()
            val lines = table.indices.filter { table[it] == '│' }
            val ends = lines.filterIndexed { index, _ -> index % 2 == 1 }.map { code.placeOf(it, it + 1).right }
            assertTrue("$ends", ends.max() - ends.min() < 2)
        }
    }

    @Test
    fun `when lines break, no row is wider than the box`() {
        val line =
            "./gradlew :app:testDebugUnitTest --tests \"com.nockerl.app.chat.*\" --stacktrace, ├── src │ └── main, " +
                "漢字漢字漢字漢字漢字漢字漢字漢字, 😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀😀, ✓✓✓✓✓✓✓✓✓✓✓✓✓✓✓✓✓✓✓✓✓, the end"
        for (column in listOf(120, 260, 387, 700)) {
            for (name in listOf(null, "Command")) {
                showInChat(density = 2f, content = {
                    InColumn(column) {
                        NockerlCodeBlock(line, Modifier.testTag(BOX), name, showLineNumbers = name != null, wrap = true)
                    }
                }) {
                    val parts = codes()
                    assertEquals(line, parts.flatMap { it.rows() }.joinToString("") { it.first })
                    // Without a bar, the copy button has its place at the right.
                    val free = 2 * (if (name == null) 41 else 13)
                    val widest =
                        parts.maxOf { part ->
                            (0..<part.lines.lineCount).maxOf {
                                part.place.left +
                                    part.lines.getLineRight(it)
                            }
                        }
                    // A space at the end of a row needs no room, and is up to 8 dp wide.
                    assertTrue("$column, $name: $widest in ${box()}", widest <= box().right - free + 2 * 8)
                    assertTrue("$column, $name, it is used", widest > box().right - free - 2 * 80)
                    assertEquals("$column, $name", parts.last().place.bottom + 2 * 9, box().bottom, 0f)
                }
            }
        }
    }

    @Test
    fun `the numbers stay where they are when the code scrolls, and its end can be seen`() =
        showInChat(density = 2f, content = {
            NockerlCodeBlock(
                "${"x".repeat(100)}|",
                Modifier.testTag(BOX),
                filename = "Output",
                showLineNumbers = true,
                firstLine = 97,
            )
        }) {
            val before = codes().single().place
            // Two digits of 7 dp, with 12 dp before and behind them.
            val numbers = Rect(box().left + 2, before.top, before.left - 2 * 8, before.bottom)
            val seen = screenshot().colors(numbers)
            scrollToTheEnd()
            waitForIdle()
            assertTrue("it scrolled", codes().single().place.left < before.left - 100)
            assertEquals(seen, screenshot().colors(numbers))
        }

    @Test
    fun `a line that is pointed out has a wash and a cyan line, in each of its rows`() =
        showInChat(content = {
            val code = "one\n${"two ".repeat(30)}\nthree"
            NockerlCodeBlock(
                code,
                Modifier.testTag(BOX),
                firstLine = 8,
                highlightLines = listOf(9, 40),
                wrap = true,
                language = "text",
            )
        }) { colors ->
            val picture = screenshot()
            val rows = codes().single().rows()
            val wash = colors.accentPrimary.copy(alpha = 0.12f).compositeOver(colors.canvasAlt)
            for ((words, top) in rows) {
                val isMarked = words.startsWith("two")
                val beside = picture.getPixel(8, top.toInt() + 10)
                assertEquals("'$words', beside it", if (isMarked) wash else colors.canvasAlt, Color(beside), steps = 1)
                val line = picture.getPixel(1, top.toInt() + 10)
                assertEquals(
                    "'$words', at the edge",
                    if (isMarked) colors.accentPrimary else colors.canvasAlt,
                    Color(line),
                    1,
                )
            }
            assertTrue("it has more than one", rows.count { it.first.startsWith("two") } > 1)
        }

    @Test
    fun `with a font twice as large nothing is cut off, and the rows are twice as high`() {
        val heights =
            listOf(1f, 2f).map { scale ->
                var height = 0f
                showInChat(density = 2f, fontScale = scale, content = {
                    InColumn(387) {
                        NockerlCodeBlock(
                            file(3),
                            filename = "src/net/backoff.ts",
                            language = "TypeScript",
                            maxLines = 2,
                        )
                        NockerlCodeBlock("./gradlew --stacktrace", filename = "Command", wrap = true, size = SLIM)
                    }
                }) {
                    assertEquals("$scale", emptyList<String>(), cutOff())
                    val name = text("src/net/backoff.ts").place
                    val language = text("typescript")
                    // Letters twice as large make the head narrow, and there the sign of the language is enough.
                    assertEquals("$scale", scale == 1f, language.layoutInfo.isPlaced)
                    if (scale == 1f) assertTrue("beside each other", name.right <= language.place.left)
                    height = codes().first().rows().let { (one, two) -> two.second - one.second }
                }
                height
            }
        assertEquals(listOf(40f, 80f), heights)
    }

    /** As high as what is in it, also when the screen is not. */
    @Composable
    private fun InColumn(
        width: Int,
        content: @Composable () -> Unit,
    ) = Column(Modifier.requiredWidth(width.dp).wrapContentHeight(Alignment.Top, unbounded = true)) { content() }

    /** The texts with code in them. They never break by themselves. */
    private fun ComposeUiTest.codes(): List<SemanticsNode> =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult))
            .fetchSemanticsNodes()
            .filter { it.layoutInfo.isPlaced && !it.lines.layoutInput.softWrap }

    /** With a finger on the last row. */
    private fun ComposeUiTest.scrollToTheEnd() {
        onNodeWithTag(BOX).performTouchInput {
            repeat(12) { swipe(Offset(right - 40, bottom - 30), Offset(left + 5, bottom - 30), durationMillis = 80) }
        }
        waitForIdle()
    }

    private fun assertEquals(
        what: String,
        expected: Color,
        actual: Color,
        steps: Int,
    ) {
        val away = listOf(expected.red - actual.red, expected.green - actual.green, expected.blue - actual.blue)
        assertTrue("$what: $expected and $actual", away.all { abs(it) * 255 <= steps + 0.5f })
    }

    /** The rows in this text, and where each begins. */
    private fun SemanticsNode.rows(): List<Pair<String, Float>> =
        lines.layoutInput.text.text
            .split("\n")
            .also { assertEquals("no row has broken again", it.size, lines.lineCount) }
            .mapIndexed { row, words -> words to place.top + lines.getLineTop(row) }

    private fun SemanticsNode.placeOf(
        from: Int,
        until: Int,
    ): Rect = lines.getPathForRange(from, until).getBounds().translate(positionInRoot)

    private fun ComposeUiTest.box(): Rect = onNodeWithTag(BOX).fetchSemanticsNode().place

    private fun ComposeUiTest.text(words: String) = onNodeWithText(words, useUnmergedTree = true).fetchSemanticsNode()

    private fun numberOf(line: String): Int = line.substringAfter(' ').substringBefore(' ').toInt()

    private companion object {
        const val BOX = "box"

        fun file(lines: Int) = (1..lines).joinToString("\n") { "line $it of the file" }
    }
}
