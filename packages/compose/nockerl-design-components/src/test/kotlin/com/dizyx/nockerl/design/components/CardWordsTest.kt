package com.dizyx.nockerl.design.components

import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** What the row of a card shows of a text, and how a time is said. Nothing is drawn here. */
class CardWordsTest {
    @Test
    fun `a row shows the first line that is not empty, and says that there is more`() {
        val expected =
            mapOf(
                "bun test" to ("bun test" to false),
                "bun test\n" to ("bun test" to false),
                "\n \r\n\tls -l  \n\n" to ("    ls -l" to false),
                "cd site\nbun run build" to ("cd site …" to true),
                "cd site\r\nls\r\n" to ("cd site …" to true),
                "" to ("" to false),
                " \n\t\r\n" to ("" to false),
                "echo a\rrm b" to ("echo a\rrm b" to false),
            )
        assertEquals(expected, expected.mapValues { (text, _) -> firstLineOf(text).run { shown.text to goesOn } })
    }

    @Test
    fun `the first line keeps its styles, and has no dots where an arrow says that there is more`() {
        val bold = SpanStyle(fontWeight = FontWeight.Bold)
        val text =
            buildAnnotatedString {
                append("\n  Find ")
                withStyle(bold) { append("every") }
                append(" place.\nAnd more.\n")
            }
        val first = firstLineOf(text, dots = "").shown
        assertEquals("  Find every place.", first.text)
        assertEquals(listOf("every"), first.spanStyles.map { first.text.substring(it.start, it.end) })
        val whole = text.trimmed()
        assertEquals("Find every place.\nAnd more.", whole.text)
        assertEquals(listOf("every"), whole.spanStyles.map { whole.text.substring(it.start, it.end) })
        assertEquals("", AnnotatedString(" \n\t").trimmed().text)
    }

    @Test
    fun `a letter that nobody sees is not dropped like a space`() {
        assertEquals("️", firstLineOf("\n ️\n").shown.text.trim())
        assertEquals("​ls​", firstLineOf("​ls​ \n").shown.text)
    }

    @Test(timeout = 20_000)
    fun `an endless line costs no more than a long one`() {
        val line = "x".repeat(10_000_000)
        val first = firstLineOf(line)
        assertEquals(listOf(502, true), listOf(first.shown.length, first.goesOn))
        assertEquals("and the last one that fits", false, firstLineOf("x".repeat(500)).goesOn)
        assertTrue("also with others behind it", firstLineOf("$line\n$line").goesOn)
    }

    @Test
    fun `a time is said in words`() {
        val expected =
            mapOf(
                "6s" to "6 seconds",
                "1s" to "1 second",
                "0.4s" to "0.4 seconds",
                "2m 5s" to "2 minutes 5 seconds",
                "1h 1m" to "1 hour 1 minute",
                "640ms" to "640 milliseconds",
                "1 min" to "1 min",
                "10:25 AM" to "10:25 AM",
            )
        assertEquals(expected, expected.mapValues { (time, _) -> spokenTime(time) })
    }
}
