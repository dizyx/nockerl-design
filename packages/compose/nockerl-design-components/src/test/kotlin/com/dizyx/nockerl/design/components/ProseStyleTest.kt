package com.dizyx.nockerl.design.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.dizyx.nockerl.design.components.NockerlProseBlock.BOX
import com.dizyx.nockerl.design.components.NockerlProseBlock.CHAPTER
import com.dizyx.nockerl.design.components.NockerlProseBlock.HEADING
import com.dizyx.nockerl.design.components.NockerlProseBlock.LIST
import com.dizyx.nockerl.design.components.NockerlProseBlock.TEXT
import com.dizyx.nockerl.design.tokens.DarkColors
import com.dizyx.nockerl.design.tokens.NockerlTypography
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.random.Random

/** The values of a formatted text, and how a table shares its width. Nothing is drawn here. */
class ProseStyleTest {
    private val chat = style(NockerlProseDensity.COMPACT)
    private val page = style(NockerlProseDensity.COMFORTABLE)

    @Test
    fun `each element has its size, its line and its weight`() {
        val table =
            """
            text      | 14/20 300       | 16/26 300
            h1        | 24/32 200       | 24/32 500
            h2        | 20/28 200       | 20/28 500
            h3        | 16/24 300       | 18/26 500
            h4        | 14/20 500 muted | 16/24 500
            h5        | 12/16 500 muted | 14/20 500 muted
            h6        | 12/16 500 muted | 14/20 500 muted
            quote     | 14/20 300 muted | 16/26 300 muted
            listMark  | 14/20 300 muted | 16/26 300 muted
            table     | 12/20 300       | 14/24 300
            tableHead | 12/20 400       | 14/24 400
            """.trimIndent()
        val elements =
            listOf(
                "text" to NockerlProseStyle::text,
                "h1" to NockerlProseStyle::h1,
                "h2" to NockerlProseStyle::h2,
                "h3" to NockerlProseStyle::h3,
                "h4" to NockerlProseStyle::h4,
                "h5" to NockerlProseStyle::h5,
                "h6" to NockerlProseStyle::h6,
                "quote" to NockerlProseStyle::quote,
                "listMark" to NockerlProseStyle::listMark,
                "table" to NockerlProseStyle::table,
                "tableHead" to NockerlProseStyle::tableHead,
            )
        val actual =
            elements.joinToString("\n") { (name, element) ->
                val (inChat, onPage) = listOf(chat, page).map { element(it).inWords() }
                "${name.padEnd(9)} | ${inChat.padEnd(15)} | $onPage"
            }
        assertEquals(table, actual)
    }

    @Test
    fun `only the letters of a bold heading are closer to each other`() {
        val inCard = proseStyle(NockerlProseDensity.COMPACT, INK, DarkColors, NockerlTypography, inCard = true)
        for ((style, bold) in listOf(chat to 3, page to 6, inCard to 6)) {
            val headings = style.run { listOf(h1, h2, h3, h4, h5, h6) }
            assertEquals(List(6) { it >= 6 - bold }, headings.map { it.letterSpacing == (-0.02).em })
            val others = style.run { listOf(text, quote, table, tableHead, listMark) }
            assertTrue(others.none { it.letterSpacing.isEm })
        }
    }

    @Test
    fun `in a card there is no room for large headings`() {
        val style = proseStyle(NockerlProseDensity.COMPACT, INK, DarkColors, NockerlTypography, inCard = true)
        val headings = style.run { listOf(h1, h2, h3) }.map { it.inWords() }
        assertEquals(listOf("14/20 500", "12/18 500", "12/18 500"), headings)
        assertEquals(listOf(12.dp, 12.dp), listOf(style.aboveChapter, style.aboveHeading))
    }

    @Test
    fun `the space above a block depends on what comes before it`() {
        for ((style, block, headings) in listOf(
            Triple(chat, 12.dp, 28.dp to 18.dp),
            Triple(page, 16.dp, 24.dp to 24.dp),
        )) {
            for (after in NockerlProseBlock.entries) {
                val above = style.spaceAbove(CHAPTER, after) to style.spaceAbove(HEADING, after)
                assertEquals("a heading after $after", headings, above)
                for (next in listOf(TEXT, LIST, BOX)) {
                    val space = if (after == CHAPTER || after == HEADING) 8.dp else block
                    assertEquals("$next after $after", space, style.spaceAbove(next, after))
                }
            }
        }
    }

    @Test
    fun `inside of a point there are 8, and only a list is closer to the words above it`() {
        for ((style, item) in listOf(chat to 4.dp, page to 8.dp)) {
            for (after in NockerlProseBlock.entries) {
                for (next in listOf(TEXT, BOX)) assertEquals(8.dp, style.spaceAboveInside(next, after))
                assertEquals("after $after", if (after == BOX) 8.dp else item, style.spaceAboveInside(LIST, after))
                assertEquals("next point, $after", if (after == BOX) 8.dp else item, style.spaceToNextItem(after))
            }
        }
    }

    @Test
    fun `the cells of a table and the words of a list have the same room in a chat and on a page`() {
        for (style in listOf(chat, page)) {
            assertEquals(listOf(12.dp, 8.dp, 12.dp, 8.dp), style.roomInCell())
            assertEquals(28.dp, style.listIndent)
        }
    }

    @Test
    fun `a table that fits fills its place, and a wide column gets more of it`() {
        val widths = shareWidth(listOf(100, 50, 50), listOf(80, 50, 40), space = 400, READABLE, COMFORTABLE)
        assertEquals(listOf(200, 100, 100), widths.toList())
    }

    @Test
    fun `where the words have to break, the longest column gives away the most`() {
        val widths = shareWidth(listOf(80, 150, 600), listOf(60, 70, 90), space = 387, READABLE, COMFORTABLE)
        assertEquals("the short one keeps all of its width", listOf(80, 111, 196), widths.toList())
    }

    @Test
    fun `with too many columns it is wider than its place, and no wider than it is good to read`() {
        val widths = shareWidth(List(5) { 400 }, List(5) { 60 }, space = 387, READABLE, COMFORTABLE)
        assertEquals(List(5) { COMFORTABLE }, widths.toList())
    }

    @Test
    fun `whatever is in it, no word is cut in two and nothing stays empty`() {
        val random = Random(7)
        repeat(5_000) {
            val natural = List(random.nextInt(1, 9)) { random.nextInt(1, 900) }
            val word = natural.map { random.nextInt(1, minOf(it, COMFORTABLE) + 1) }
            val space = random.nextInt(120, 800)
            val widths = shareWidth(natural, word, space, READABLE, COMFORTABLE).toList()
            val what = "$natural, words $word in $space: $widths"
            assertTrue("empty at the end, $what", widths.sum() >= space)
            assertTrue("a word is cut, $what", widths.zip(word).all { (width, longest) -> width >= longest })
            val narrow = natural.zip(widths).any { (all, width) -> width < minOf(all, READABLE) }
            assertTrue("too narrow to read, $what", !narrow)
        }
    }

    private fun style(density: NockerlProseDensity) = proseStyle(density, INK, DarkColors, NockerlTypography)

    private fun TextStyle.inWords(): String {
        val ink = if (color == DarkColors.onCardMuted) " muted" else ""
        return "${fontSize.value.toInt()}/${lineHeight.value.toInt()} ${fontWeight?.weight}$ink"
    }

    private fun NockerlProseStyle.roomInCell(): List<Dp> =
        with(LayoutDirection.Ltr) {
            listOf(
                cell.calculateLeftPadding(this),
                cell.calculateTopPadding(),
                cell.calculateRightPadding(this),
                cell.calculateBottomPadding(),
            )
        }

    private companion object {
        val INK = Color(0xFFABCDEF)
        const val READABLE = 102
        const val COMFORTABLE = 224
    }
}
