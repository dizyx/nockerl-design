package com.dizyx.nockerl.design.components

import androidx.compose.ui.text.AnnotatedString
import org.junit.Assert.assertEquals
import org.junit.Test

/** Which parts of a long diff exist, and where a letter stands behind a tab. Nothing is drawn here. */
class DiffSizeTest {
    @Test
    fun `what is on the screen exists, and half a screen more at both ends`() {
        // Ten of 100, on a screen of 200.
        val tops = List(11) { it * 100 }
        val expected =
            mapOf(
                0f to 0..3,
                // It starts below the screen, or ends above it.
                -5_000f to 0..0,
                5_000f to 9..9,
                -150f to 0..1,
                300f to 2..6,
                350f to 2..6,
                800f to 7..9,
            )
        assertEquals(expected, expected.mapValues { (from, _) -> near(tops, from, screen = 200) })
        assertEquals("only one", 0..0, near(listOf(0, 5_000), from = 2_000f, screen = 200))
    }

    @Test
    fun `a letter behind a tab stands where the spaces end`() {
        val line = "\ta\tb\u200B"
        val shown = line.indices.map { line.shownIndex(it) }
        assertEquals(listOf(0, 4, 5, 8, 9), shown)
        for ((index, at) in shown.withIndex()) {
            val letter = line[index].takeIf { it != '\t' } ?: ' '
            assertEquals(letter, AnnotatedString(line).asShown().text[at])
        }
    }

    @Test
    fun `a changed word is marked where it is shown, also behind a tab and beside a letter that nobody sees`() {
        val rows = compared("\tlet a = 1000;", "\tlet a = 3000\u200B;").orEmpty()
        val marks =
            rows.map { row ->
                val shown = row.shown
                shown.getStringAnnotations(CHANGED, 0, shown.length).map { shown.text.substring(it.start, it.end) }
            }
        assertEquals(listOf(listOf("1000"), listOf("3000\u200B")), marks)
    }
}
