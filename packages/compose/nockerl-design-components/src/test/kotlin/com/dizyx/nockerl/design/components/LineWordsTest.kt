package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** Whether a text begins with the words of the line in front of it, the same cases as on the web. */
class LineWordsTest {
    @Test
    fun `an app may have cut the line, or put spaces for the line breaks`() {
        val text = " Look at it,\n  and go on."
        val lines =
            mapOf(
                "Look at it" to true,
                "Look at" to true,
                "Look at it, and…" to true,
                "Look at it, and ..." to true,
                "Look at it, and go on." to true,
                "Look\tat\nit" to true,
                "The tests are done" to false,
                "go on." to false,
                "Look at it, and go on. Later" to false,
                "…" to false,
                " " to false,
                "" to false,
            )
        assertEquals(lines, lines.mapValues { (line, _) -> beginsWith(text, line) })
        assertEquals("nothing begins with something", false, beginsWith("", "Look"))
    }
}
