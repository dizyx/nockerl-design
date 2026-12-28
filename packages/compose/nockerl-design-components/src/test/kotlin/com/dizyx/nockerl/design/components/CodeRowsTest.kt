package com.dizyx.nockerl.design.components

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import com.dizyx.nockerl.design.tokens.DarkColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.random.Random

/** How code becomes lines, and where a long line breaks. Nothing is drawn here. */
class CodeRowsTest {
    @Test
    fun `the last line break of a file is not one more line`() {
        val expected = mapOf("a\nb" to 2, "a\nb\n" to 2, "a\nb\n\n" to 3, "a" to 1, "" to 1, "\n" to 1, "\n\n" to 2)
        assertEquals(expected, expected.mapValues { (code, _) -> codeLines(code).size })
        assertEquals("from Windows", listOf("a", "", "b"), codeLines("a\r\n\r\nb\r\n").all())
    }

    @Test
    fun `a tab reaches to the next fourth column`() {
        assertEquals(
            listOf("    a", "ab  c", "abcd    e", "x   y   z"),
            codeLines("\ta\nab\tc\nabcd\te\nx\ty\tz").all(),
        )
    }

    @Test
    fun `text, colored text and pieces are the same lines, and each color stays with its words`() {
        val text = "\tval a = 1\r\n\r\n\tb(\ta)\nend\n"
        val blue = SpanStyle(color = Color.Blue)
        val colored =
            buildAnnotatedString {
                append(text)
                for (word in listOf("val", "1\r\n\r\n\tb", "end")) {
                    val start = text.indexOf(word)
                    addStyle(blue, start, start + word.length)
                }
            }
        val lines = codeLines(colored)
        assertEquals(codeLines(text).all(), lines.all())
        assertEquals(listOf("    val a = 1", "", "    b(  a)", "end"), lines.all())

        fun blueWords(range: IntRange) =
            lines.colored(range).map { line ->
                line.spanStyles.map { line.text.substring(it.start, it.end) }.filter(String::isNotEmpty)
            }
        assertEquals(listOf(listOf("val", "1"), emptyList(), listOf("b"), listOf("end")), blueWords(0..3))
        assertEquals("only the last two", listOf(listOf("b"), listOf("end")), blueWords(2..3))
    }

    @Test
    fun `each kind of a piece has its color, and only a comment is slanted`() {
        val code =
            NockerlCodeKind.entries.map {
                listOf(NockerlCodePiece("\t"), NockerlCodePiece("word", it), NockerlCodePiece(" rest"))
            }
        val lines = codeLines(code + listOf(emptyList()), DarkColors.code)
        assertEquals("without the empty one at the end", List(6) { "    word rest" }, lines.all())
        val colors = DarkColors.code.run { listOf(keyword, function, string, number, type, comment) }
        val styles = lines.colored(0..5).map { it.spanStyles.single() }
        assertEquals(List(6) { 4 to 8 }, styles.map { it.start to it.end })
        assertEquals(colors, styles.map { it.item.color })
        assertEquals(listOf(false, false, false, false, false, true), styles.map { it.item.fontStyle != null })
        assertEquals("nothing at all", listOf(""), codeLines(emptyList(), DarkColors.code).all())
    }

    @Test
    fun `a line breaks after a space and after a slash, and never after a hyphen`() {
        val command = "./gradlew :app:testDebugUnitTest --tests \"com.nockerl.app.chat.*\" --no-daemon --stacktrace"
        assertEquals(
            listOf(
                "./gradlew :app:testDebugUnitTest --tests ",
                "\"com.nockerl.app.chat.*\" --no-daemon ",
                "--stacktrace",
            ),
            rows(command, 46),
        )
        assertEquals(
            listOf("cat packages/compose/", "nockerl-design/src/", "main/Message.kt"),
            rows("cat packages/compose/nockerl-design/src/main/Message.kt", 22),
        )
        assertEquals("a slash at the start stays with its word", listOf("cd ", "/home/", "x"), rows("cd /home/x", 6))
        assertEquals(
            "both of them",
            listOf("open ", "https://", "nockerl.ai/", "docs"),
            rows("open https://nockerl.ai/docs", 11),
        )
        assertEquals("on Windows", listOf("C:\\Users\\", "Patrick\\", "docs"), rows("C:\\Users\\Patrick\\docs", 9))
    }

    @Test
    fun `a path that has room in a row stays in one piece`() {
        assertEquals(
            listOf("rm -r build site/dist packages/react/dist ", "packages/tokens/dist node_modules/.cache"),
            rows("rm -r build site/dist packages/react/dist packages/tokens/dist node_modules/.cache", 52),
        )
        assertEquals("up to the last letter", listOf("cat ", "a/b/c/d"), rows("cat a/b/c/d", 7))
        assertEquals("one letter less", listOf("cat a/", "b/c/d"), rows("cat a/b/c/d", 6))
        assertEquals("wide letters count twice", listOf("cd 漢/", "漢/a"), rows("cd 漢/漢/a", 6))
    }

    @Test
    fun `only a word that is longer than a row is cut in two`() {
        assertEquals(listOf("run ", "abcdefgh", "ijkl now"), rows("run abcdefghijkl now", 8))
        assertEquals("one letter in each", listOf("a", "b", "c"), rows("abc", 1))
        assertEquals("even without any room", listOf("a", "b"), rows("ab", 0))
    }

    @Test
    fun `spaces need no room at the end of a row, and a row never has only the ones from the start of its line`() {
        assertEquals(listOf("abcd     ", "ef"), rows("abcd     ef", 4))
        assertEquals(listOf("    abcd", "efgh"), rows("    abcdefgh", 8))
        assertEquals(listOf("      "), rows("      ", 4))
    }

    @Test
    fun `wide letters need more room, and it can break after each of them`() {
        assertEquals(listOf("a漢漢", "漢漢b"), rows("a漢漢漢漢b", 5))
        assertEquals("the first ones stay in the row", listOf("see 漢漢", "漢漢"), rows("see 漢漢漢漢", 8))
        assertEquals("an emoji stays whole", listOf("😀😀", "😀"), rows("😀😀😀", 4))
    }

    @Test
    fun `an accent, a skin tone, a flag and a family are one sign with what they belong to`() {
        val signs = listOf("e\u0301", "👍🏽", "🇦🇹", "👩‍👧‍👦", "⚠\uFE0F", "1\uFE0F\u20E3", "a", "漢", "─")
        val line = signs.joinToString("")
        val found = mutableListOf<String>()
        line.forEachSign { start, end -> found += line.substring(start, end) }
        assertEquals(signs, found)
        assertEquals(listOf(1, 2, 2, 2, 2, 2, 1, 2, 1), signs.map { it.columns(0, it.length) })
        assertEquals("two flags", listOf("🇦🇹", "🇩🇪"), rows("🇦🇹🇩🇪", 2))
    }

    @Test
    fun `letters that nobody sees are one sign, as wide as their label, and an emoji keeps its own`() {
        val several = "\u200B\u200D\uFE0F"
        val signs = listOf("a", "\u202E", "\u0301", "👍🏽", several, "👩‍👧‍👦", "\u00AD", "⚠\uFE0F", "\uFE0F", "b")
        val line = signs.joinToString("")
        val found = mutableListOf<String>()
        line.forEachSign { start, end -> found += line.substring(start, end) }
        assertEquals(signs, found)
        val widths = listOf("a", "U+202E", "", "👍", "U+200B +2", "👩", "U+00AD", "⚠ ", "U+FE0F", "b").map { it.length }
        assertEquals(widths, signs.map { it.columns(0, it.length) })
    }

    @Test
    fun `a label is never cut in two`() {
        assertEquals(listOf("abcd\u200B", "efgh"), rows("abcd\u200Befgh", 10))
        assertEquals(listOf("abcdefg", "\u200Bhi"), rows("abcdefg\u200Bhi", 8))
        assertEquals("even when it is longer than a row", listOf("ab", "\u200B", "c"), rows("ab\u200Bc", 4))
    }

    @Test
    fun `without a limit a line has one row, and only an endless one has more`() {
        val code = codeLines("short\n${"x".repeat(2_000)}\n${"y".repeat(4_500)}")
        val rows = rowsOf(code, room = null)
        assertEquals(
            listOf(0 to 0, 1 to 0, 2 to 0, 2 to 2_000, 2 to 4_000),
            (0..<rows.size).map { rows.line(it) to rows.start(it) },
        )
    }

    // All of them take a second. If one had to go through its line again for each letter, it would be minutes.
    @Test(timeout = 20_000)
    fun `an odd line does not take long`() {
        val odd = listOf(" ", "😀", "漢", "e\u0301", "/", "-", "\t", "x", "\u202E", "a\u202E", "👍🏽")
        for (sign in odd) {
            val code = codeLines(sign.repeat(200_000))
            for (room in listOf(null, 40)) assertTrue(sign, rowsOf(code, room).size > 0)
        }
    }

    @Test
    fun `whatever is in a line, its rows have all of it and fit into the box`() {
        val random = Random(11)
        val signs = listOf("a", "b", "-", "--", "/", " ", "  ", ".", "漢", "😀", "é", "\u202E")
        repeat(3_000) {
            val line = List(random.nextInt(60)) { signs.random(random) }.joinToString("")
            // A label like "U+202E +12" is as wide as ten letters.
            val room = random.nextInt(11, 40)
            val rows = rows(line, room)
            assertEquals("all of it", line, rows.joinToString(""))
            val tooWide = rows.filter { it.trimEnd(' ').run { width(0, length) } > room }
            assertEquals("'$line' in $room", emptyList<String>(), tooWide)
        }
    }

    @Test
    fun `a break after a hyphen only happens inside of a word that is too long for a row`() {
        val random = Random(5)
        repeat(3_000) {
            val words =
                List(random.nextInt(1, 12)) {
                    "-".repeat(random.nextInt(3)) + "x".repeat(random.nextInt(1, 8)) +
                        listOf("", "-y").random(random)
                }
            val rows = rows(words.joinToString(" "), room = 12)
            assertTrue("$rows", rows.dropLast(1).none { it.endsWith("-") })
        }
    }

    @Test
    fun `the parts near the screen are the ones on it and one more at each side`() {
        // 100 parts of 1,000 pixels, on a screen of 2,400.
        fun near(hidden: Float) = partsNear(hidden, screen = 2_400, part = 1_000, parts = 100)
        assertEquals("at the start", 0..3, near(0f))
        assertEquals("in the middle", 49..53, near(50_100f))
        assertEquals("at the end", 97..99, near(98_500f))
        assertEquals("far below the screen", 0..0, near(-20_000f))
        assertEquals("far above it", 99..99, near(500_000f))
        // While somebody scrolls, everything that can be seen is there.
        for (hidden in -3_000..100_000 step 37) {
            val seen = (maxOf(hidden, 0) / 1_000)..(minOf(hidden + 2_400, 99_999) / 1_000)
            if (hidden + 2_400 > 0) assertTrue("$hidden", seen.all { it in near(hidden.toFloat()) })
        }
    }

    private fun CodeLines.all(): List<String> = (0..<size).map { this[it] }

    /** The rows of one line, with room for so many letters. */
    private fun rows(
        line: String,
        room: Int,
    ): List<String> {
        val starts = breaks(line, room)
        return starts.mapIndexed { index, start -> line.substring(start, starts.getOrElse(index + 1) { line.length }) }
    }
}
