package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlProseDensity.COMPACT
import com.dizyx.nockerl.design.components.NockerlProsePoint
import com.dizyx.nockerl.design.components.NockerlProseStyle
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlProseTask
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.NockerlSubagentCall
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TASK
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.nockerlProseStyle
import com.dizyx.nockerl.design.tokens.ThemeMode
import com.dizyx.nockerl.design.tokens.nockerlMono
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** A text from a parser inside of a card, where it is small: its links, points and code, and a table with settings. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxxhdpi")
class SmallTextTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a link in a card has the ink of the words, and a thin cyan line 3 below them`() {
        val url = "https://nockerl.ai"
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            // It is the same when somebody has made the styles outside of the card.
            for (isFromOutside in listOf(false, true)) {
                showInChat(mode, density = 4f, content = {
                    val outside = nockerlProseStyle(COMPACT)
                    Card {
                        val style = if (isFromOutside) outside else nockerlProseStyle(COMPACT)
                        val text =
                            buildAnnotatedString {
                                append("nn ")
                                withLink(LinkAnnotation.Url(url, style.link)) { append("nnn") }
                                append(" nn")
                            }
                        NockerlProseText(text, style = nockerlProseStyle(COMPACT).text)
                    }
                }) { colors ->
                    val picture = screenshot()
                    val (words, link) = text("nn nnn nn").run { place to lines.getPathForRange(3, 6).getBounds() }
                    val feet = words.top + text("nn nnn nn").lines.firstBaseline
                    val place = link.translate(words.topLeft)
                    val letters = Rect(place.left, feet - 6 * 4, place.right, feet)
                    assertEquals("$mode, $isFromOutside", colors.onCard, picture.groundAndInk(letters).second)
                    val line = picture.rowsWith(colors.accentPrimary, Rect(place.left, feet, place.right, feet + 6 * 4))
                    assertEquals("$mode, $isFromOutside, from 3 to 4 below", (12..15).toList(), line)
                    val before = Rect(words.left, feet, place.left - 2, feet + 6 * 4)
                    val beside = picture.rowsWith(colors.accentPrimary, before)
                    assertEquals("only below the link", emptyList<Int>(), beside)
                }
            }
        }
    }

    @Test
    fun `a point in a card has a cyan dot, and its words are set in by 16`() {
        val places: Map<Float, @Composable (@Composable () -> Unit) -> Unit> =
            mapOf(16f to { Card(it) }, 28f to { NockerlMessage(from = AGENT) { it() } })
        for ((indent, around) in places) {
            showInChat(density = 4f, content = {
                around {
                    val style = nockerlProseStyle(COMPACT)
                    NockerlProseText(AnnotatedString("start"), style = style.text)
                    NockerlProsePoint("•", style = style) { Text("one") }
                }
            }) { colors ->
                val (start, one) = text("start").place to text("one").place
                assertEquals(indent, (one.left - start.left) / 4)
                val dot = screenshot().extent(colors.accentPrimary, Rect(start.left, one.top, one.left, one.bottom))
                assertEquals("it is cyan only in a card", indent == 16f, dot != null)
                if (dot == null) return@showInChat
                // Some of its rim is only half in its color.
                assertEquals(4.5f, dot.width / 4, 0.8f)
                assertEquals(4.5f, dot.height / 4, 0.8f)
                assertEquals(3f, dot.center.x / 4, 0.4f)
            }
        }
    }

    @Test
    fun `in a card, the box of a task stands where a number does, and its words begin where all others do`() {
        for (fontScale in listOf(1f, 1.5f)) {
            showInChat(density = 4f, fontScale = fontScale, content = {
                Card {
                    val style = nockerlProseStyle(COMPACT)
                    NockerlProseText(AnnotatedString("start"), style = style.text)
                    NockerlProsePoint("•", style = style) { Text("point") }
                    NockerlProseTask(done = false, style = style) { Text("task") }
                }
            }) {
                val (start, point, task) = listOf("start", "point", "task").map { text(it).place.left }
                val box = onNode(hasContentDescription("Not done"), useUnmergedTree = true).fetchSemanticsNode().place
                assertEquals("$fontScale: its words", point, task, 1f)
                if (fontScale == 1f) {
                    assertEquals("the box", start, box.left, 1f)
                    assertEquals(listOf(12f, 4f), listOf(box.width, task - box.right).map { it / 4 })
                }
                // Both grow with the letters.
                assertEquals("$fontScale", box.width / 3, task - box.right, 1f)
            }
        }
    }

    @Test
    fun `a number in a card stands one space before the words, and one with three digits is inside of the card`() {
        val numbers = listOf(1, 99, 188)
        showInChat(density = 4f, content = {
            Card {
                val style = nockerlProseStyle(COMPACT)
                NockerlProseText(AnnotatedString("start"), style = style.text)
                for (number in numbers) NockerlProsePoint("$number.", style = style) { Text("point $number") }
            }
        }) {
            val start = text("start").place.left
            for (number in numbers) {
                val (mark, words) = text("$number.").place to text("point $number").place
                assertEquals("$number", 0.2f * 12, (words.left - mark.right) / 4, 0.3f)
                assertEquals("$number: all words begin at the same place", 16f, (words.left - start) / 4, 0.3f)
                // The card has 1 for its edge and 11 behind it.
                assertTrue("$number: ${(mark.left - start) / 4}", (mark.left - start) / 4 >= -11.5f)
            }
        }
    }

    @Test
    fun `code in a card is as large as the words around it, and its box is as high as its letters`() {
        for (isFromOutside in listOf(false, true)) {
            showInChat(density = 4f, content = {
                val outside = nockerlProseStyle(COMPACT)
                Card {
                    val style = if (isFromOutside) outside else nockerlProseStyle(COMPACT)
                    NockerlProseText(style.around("nnn"), style = nockerlProseStyle(COMPACT).text)
                }
            }) { colors ->
                val node = text("on nnn no")
                val spans = node.lines.layoutInput.text.spanStyles
                val code = spans.map { it.item }.first { it.fontFamily != null }
                assertEquals("$isFromOutside", 1f, code.fontSize.value)
                val ground = colors.onCard.copy(alpha = 0.1f).compositeOver(colors.cardSurface1)
                val (place, feet) = node.place to node.place.top + node.lines.firstBaseline
                // No letter reaches so high, so there is only the box.
                val above = Rect(place.left, feet - 13 * 4, place.right, feet - 12 * 4)
                val box = checkNotNull(screenshot().extent(ground, above))
                val left = place.left + box.left + 4
                val beside = Rect(left, place.top - 20, left + 8, place.bottom + 20)
                val high = checkNotNull(screenshot().extent(ground, beside)).height
                // Three letters with 7.34 each, and 4 at both sides. Its letters are 17.8 high.
                assertEquals("$isFromOutside", 3 * 7.34f + 8, box.width / 4, 1f)
                assertEquals("$isFromOutside", 17.8f, high / 4, 0.5f)
            }
        }
    }

    @Test
    fun `boxes around code never lie on each other in a card, in rows of one text and in a list`() {
        val path = "packages/compose/nockerl-design-components/src/main/kotlin/com/dizyx/nockerl/NockerlMessage.kt"
        for ((fontScale, dp) in listOf(1f to 4f, 1.5f to 4f, 1f to 2.625f, 1.5f to 2.625f)) {
            showInChat(density = dp, fontScale = fontScale, content = {
                Box(Modifier.width(280.dp)) {
                    Card {
                        val style = nockerlProseStyle(COMPACT)
                        NockerlProseText(style.asCode(path), style = style.text)
                        Column {
                            for (file in FILES) {
                                NockerlProsePoint("•", style = style) { NockerlProseText(style.asCode(file)) }
                            }
                        }
                    }
                }
            }) { colors ->
                val picture = screenshot()
                val (rows, files) = text(path) to FILES.map { text(it).place }
                assertTrue("it has several rows", rows.lines.lineCount > 2)
                val wash = colors.onCard.copy(alpha = 0.1f).compositeOver(colors.cardSurface1)
                val most = contrast(wash, colors.cardSurface1) + 0.01f
                // Between the edge of a box and its first letter, which are 4 apart. The first row begins at the edge of
                // the text, and the others in front of it.
                val room = 4 * dp * fontScale
                val second = rows.place.top + rows.lines.getLineTop(1)
                val (left, first) = rows.place.left to files.first()
                val columns =
                    listOf(
                        Rect(left - 0.6f * room, second, left - 0.4f * room, rows.place.bottom),
                        Rect(first.left + 0.4f * room, first.top, first.left + 0.6f * room, files.last().bottom),
                    )
                for (column in columns) {
                    val seen = picture.colors(column).map { contrast(Color(it), colors.cardSurface1) }
                    assertTrue("$fontScale, $dp: ${seen.max()}, and one box has $most", seen.max() <= most)
                    // Between two of them there is not even a pixel without a box.
                    val boxed = seen.count { it > most - 0.02f } / seen.size.toFloat()
                    assertTrue("$fontScale, $dp: $boxed", boxed > 0.9f)
                }
            }
        }
    }

    @Test
    fun `the box in the closed row of a task is a little higher, because there is only that row`() {
        showInChat(density = 4f, content = {
            Card {
                val line = nockerlProseStyle(COMPACT).around("nnn")
                NockerlSubagentStep(TASK, text = line + AnnotatedString("\nmore"))
            }
        }) { colors ->
            val wash = colors.onCard.copy(alpha = 0.1f).compositeOver(colors.cardSurface1)

            fun high(): Float {
                val node = onNode(hasText("on nnn no", substring = true), useUnmergedTree = true).fetchSemanticsNode()
                // Right in front of the first letter, where the corners are no longer round.
                val letter = node.place.left + node.lines.getBoundingBox(3).left
                val column = Rect(letter - 2, node.place.top - 4 * 4, letter, node.place.top + 22 * 4)
                return checkNotNull(screenshot().extent(wash, column)).height / 4
            }
            assertEquals("closed", 17.8f + 4, high(), 0.5f)
            onNode(hasContentDescription("Task") and hasClickAction()).performClick()
            waitForIdle()
            assertEquals("open", 17.8f, high(), 0.5f)
        }
    }

    @Test
    fun `a plain table has only thin lines, and is gray from the third column on`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 4f, content = { Settings() }) { colors ->
                val picture = screenshot()
                val inks = CELLS.associateWith { picture.groundAndInk(text(it).letters).second }
                val expected = listOf(colors.onCardMuted, colors.onCardMuted, colors.onCard, colors.onCard)
                val gray = listOf(colors.onCardMuted, colors.onCardMuted)
                assertEquals("$mode", (expected + gray), CELLS.map(inks::getValue))
                val fonts = CELLS.map { text(it).lines.layoutInput.style }.map { it.fontFamily }
                assertEquals(listOf(false, false, true, true, true, true), fonts.map { it == Mono })
                // Below the first row with 27, and below the other one with 29.
                val table = tables().single().place
                val line = colors.cardHairline.compositeOver(colors.cardSurface1)
                val rows = picture.rowsWith(line, table)
                assertEquals("$mode", listOf(26, 26 + 29), rows.map { it / 4 }.distinct())
                assertEquals("nothing else around it", 56f, table.height / 4)
            }
        }
    }

    @Test
    fun `a plain table without room scrolls sideways, and no word in it breaks`() {
        for ((width, scrolls) in listOf(411 to false, 230 to true)) {
            showInChat(density = 4f, content = { Box(Modifier.width(width.dp)) { Settings() } }) {
                val moves = SemanticsMatcher.keyIsDefined(SemanticsProperties.HorizontalScrollAxisRange)
                val range = onNode(moves).fetchSemanticsNode().config[SemanticsProperties.HorizontalScrollAxisRange]
                assertEquals("$width", scrolls, range.maxValue() > 0)
                assertEquals("$width", setOf(1), CELLS.map { text(it).lines.lineCount }.toSet())
            }
        }
    }

    @Composable
    private fun Settings() =
        NockerlSubagentCall("coder-small", defaultExpanded = true) {
            NockerlProseTable(
                head = listOf(CELLS[0], "b", CELLS[1], "d"),
                rows = listOf(listOf(CELLS[2], CELLS[3], CELLS[4], CELLS[5])),
                label = "Settings",
                plain = true,
            )
        }

    @Composable
    private fun Card(content: @Composable () -> Unit) =
        NockerlToolCard("Bash", TerminalIcon, defaultExpanded = true) { content() }

    private fun NockerlProseStyle.around(code: String): AnnotatedString =
        buildAnnotatedString {
            append("on ")
            withStyle(this@around.code) { append(code) }
            append(" no")
        }

    private fun ComposeUiTest.text(words: String): SemanticsNode =
        onNode(hasText(words), useUnmergedTree = true).fetchSemanticsNode()

    private fun ComposeUiTest.tables(): List<SemanticsNode> =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.CollectionInfo)).fetchSemanticsNodes()

    /** Which rows of this place have the color from one end to the other, or nearly. */
    private fun Bitmap.rowsWith(
        color: Color,
        place: Rect,
    ): List<Int> {
        val rows = colors(place).chunked(place.width.toInt())
        return rows.indices.filter { row -> rows[row].count { it.isLike(color) } > place.width * 0.8f }
    }

    /** Where a color begins and ends in this place. */
    private fun Bitmap.extent(
        color: Color,
        place: Rect,
    ): Rect? {
        val rows = colors(place).chunked(place.width.toInt())
        val found = rows.flatMapIndexed { y, row -> row.indices.filter { row[it].isLike(color) }.map { it to y } }
        if (found.isEmpty()) return null
        val (xs, ys) = found.map { it.first } to found.map { it.second }
        return Rect(xs.min().toFloat(), ys.min().toFloat(), xs.max() + 1f, ys.max() + 1f)
    }

    private fun Int.isLike(color: Color): Boolean {
        val other = color.toArgb()
        return listOf(16, 8, 0).all { abs((this shr it and 255) - (other shr it and 255)) <= 2 }
    }

    private companion object {
        val FILES = listOf("src/theme.ts", "package.json")
        val CELLS = listOf("Setting", "Wire", "reasoning_effort", "low", "sent", "client")
        val Mono = TextStyle.Default.nockerlMono().fontFamily
    }
}
