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
import com.dizyx.nockerl.design.components.NockerlProseBlock.TITLE
import com.dizyx.nockerl.design.tokens.DarkColors
import com.dizyx.nockerl.design.tokens.NockerlTypography
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.random.Random

/** The values of a formatted text, and how a table shares its width. Nothing is drawn here. */
class ProseStyleTest {
    private val chat = style(NockerlProseDensity.COMPACT)
    private val other = style(NockerlProseDensity.COMFORTABLE)
    private val page = style(NockerlProseDensity.PAGE)

    @Test
    fun `each element has its size, its line and its weight`() {
        val table =
            """
            text      | 14/20 300       | 16/26 300       | 18/28 300
            h1        | 24/32 200       | 24/32 500       | 36/44 200
            h2        | 20/28 200       | 20/28 500       | 28/36 200
            h3        | 16/24 300       | 18/26 500       | 20/28 300
            h4        | 14/20 500 muted | 16/24 500       | 18/28 400
            h5        | 12/16 500 muted | 14/20 500 muted | 16/24 400 muted
            h6        | 12/16 500 muted | 14/20 500 muted | 16/24 400 muted
            quote     | 14/20 300 muted | 16/26 300 muted | 18/28 300 muted
            listMark  | 14/20 300 muted | 16/26 300 muted | 18/28 300 muted
            table     | 12/20 300       | 14/24 300       | 16/28 300
            tableHead | 12/20 400       | 14/24 400       | 16/28 400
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
                val styles = listOf(chat, other, page).map { element(it).inWords().padEnd(15) }
                (listOf(name.padEnd(9)) + styles).joinToString(" | ").trimEnd()
            }
        assertEquals(table, actual)
    }

    @Test
    fun `on a phone, only the tables of a page have smaller letters`() {
        val narrow = proseStyle(NockerlProseDensity.PAGE, INK, DarkColors, NockerlTypography, isNarrow = true)
        assertEquals(listOf("14/24 300", "14/24 400"), listOf(narrow.table, narrow.tableHead).map { it.inWords() })
        assertEquals(page.copy(table = narrow.table, tableHead = narrow.tableHead), narrow)
        for (density in listOf(NockerlProseDensity.COMPACT, NockerlProseDensity.COMFORTABLE)) {
            assertEquals(style(density), proseStyle(density, INK, DarkColors, NockerlTypography, isNarrow = true))
        }
    }

    @Test
    fun `the letters of a heading are closer to each other, but not those of a thin one in a chat`() {
        val inCard = proseStyle(NockerlProseDensity.COMPACT, INK, DarkColors, NockerlTypography, inCard = true)
        for ((style, close) in listOf(chat to 3, other to 6, page to 6, inCard to 6)) {
            val headings = style.run { listOf(h1, h2, h3, h4, h5, h6) }
            assertEquals(List(6) { it >= 6 - close }, headings.map { it.letterSpacing == (-0.02).em })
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
        val headings = listOf(TITLE, CHAPTER, HEADING)
        for ((style, block, above, below) in listOf(
            Spaces(chat, 12.dp, listOf(28.dp, 28.dp, 18.dp), listOf(8.dp, 8.dp, 8.dp)),
            Spaces(other, 16.dp, listOf(24.dp, 24.dp, 24.dp), listOf(8.dp, 8.dp, 8.dp)),
            Spaces(page, 20.dp, listOf(40.dp, 40.dp, 28.dp), listOf(16.dp, 12.dp, 8.dp)),
        )) {
            for (after in NockerlProseBlock.entries) {
                assertEquals("a heading after $after", above, headings.map { style.spaceAbove(it, after) })
                for (next in listOf(TEXT, LIST, BOX)) {
                    val space = below.getOrElse(headings.indexOf(after)) { block }
                    assertEquals("$next after $after", space, style.spaceAbove(next, after))
                }
            }
        }
    }

    @Test
    fun `inside of a point there are 8, and only a list is closer to the words above it`() {
        for ((style, item) in listOf(chat to 4.dp, other to 8.dp, page to 8.dp)) {
            for (after in NockerlProseBlock.entries) {
                for (next in listOf(TEXT, BOX)) assertEquals(8.dp, style.spaceAboveInside(next, after))
                assertEquals("after $after", if (after == BOX) 8.dp else item, style.spaceAboveInside(LIST, after))
                assertEquals("next point, $after", if (after == BOX) 8.dp else item, style.spaceToNextItem(after))
            }
        }
    }

    @Test
    fun `the cells of a table and the words of a list have the same room everywhere`() {
        for (style in listOf(chat, other, page)) {
            assertEquals(listOf(12.dp, 8.dp, 12.dp, 8.dp), style.roomInCell())
            assertEquals(28.dp, style.listIndent)
        }
        assertEquals(listOf(0.7f, 0.7f, null), listOf(chat, other, page).map { it.pictureHeightShare })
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

    /** Between two blocks, above the headings of each kind, and below them. */
    private data class Spaces(
        val style: NockerlProseStyle,
        val between: Dp,
        val above: List<Dp>,
        val below: List<Dp>,
    )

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
