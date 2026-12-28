package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlDiffKind.ADDED
import com.dizyx.nockerl.design.components.NockerlDiffKind.REMOVED
import com.dizyx.nockerl.design.components.NockerlDiffKind.SAME
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** The rows of a diff: their numbers, what folds up, and which lines stand side by side. The web has the same tests. */
class DiffRowsTest {
    private val lines = List(30) { "${it + 1}" }

    private fun withNew(vararg at: Int): String = lines.joinToString("\n") { if (it.toInt() in at) "$it new" else it }

    @Test
    fun `every line has its numbers, and one break at the end is no line`() {
        assertEquals(listOf("1 1  a", "2 . -b", ". 2 +x", ". 3 +y", "3 4  c"), said("a\nb\nc\n", "a\nx\ny\nc"))
        assertEquals(listOf(". 1 +a"), said("", "a\n"))
        assertEquals(listOf("1 . -a"), said("a", ""))
        assertEquals(emptyList<String>(), said("", ""))
        // Windows ends its lines in another way. That is no other text.
        assertEquals(listOf("1 1  a", "2 2  b"), said("a\r\nb\r\n", "a\nb\n"))
        assertEquals(5_000, compared("a\n".repeat(5_000), "a\n".repeat(4_999))?.size)
        assertNull(compared("a\n".repeat(5_001), "a"))
    }

    @Test
    fun `three lines stay beside a change, and what is behind them folds up when it is more than that`() {
        val rows = compared(lines.joinToString("\n"), withNew(8, 19)).orEmpty()
        val changes = look(rows).filter { it.startsWith("~") || '+' in it || '-' in it }
        assertEquals(listOf("~ 4", "8 . -8", ". 8 +8 new", "~ 4", "19 . -19", ". 19 +19 new", "~ 8"), changes)
        val first = listOf("~ 4", "5 5  5", "6 6  6", "7 7  7", "8 . -8", ". 8 +8 new", "9 9  9")
        assertEquals(first, look(rows).take(7))
        // Three hidden lines would only make place for the band.
        assertEquals("1 1  1", look(compared(lines.joinToString("\n"), withNew(7)).orEmpty())[0])
        // Each fold is named after its first line.
        assertEquals(listOf(1, 12, 23), sectionsOf(rows, 3, false).filterIsInstance<DiffSection.Fold>().map { it.id })
        assertEquals(emptyList<String>(), look(rows, Int.MAX_VALUE).filter { it.startsWith("~") })
        assertEquals(listOf("~ 7", "~ 10", "~ 11"), look(rows, 0).filter { it.startsWith("~") })
        assertEquals(listOf("~ 5"), look(compared("a\nb\nc\nd\ne", "a\nb\nc\nd\ne").orEmpty()))
    }

    @Test
    fun `a patch of Git says where each place is, and its lines go on counting`() {
        val patch =
            listOf(
                NockerlDiffLine(SAME, "a", before = 118, after = 120),
                NockerlDiffLine(REMOVED, "b"),
                NockerlDiffLine(ADDED, "c"),
                NockerlDiffLine(SAME, "d"),
                NockerlDiffLine(ADDED, "e", after = 300),
                NockerlDiffLine(SAME, "f", before = 298, after = 301),
            )
        val expected =
            listOf("~ @@ -118,3 +120,3 @@", "118 120  a", "119 . -b", ". 121 +c", "120 122  d") +
                listOf("~ @@ -298,1 +300,2 @@", ". 300 +e", "298 301  f")
        assertEquals(expected, look(numbered(patch), hasWhere = true))
        // A new file, and the place of a fold in the same band.
        assertEquals("~ @@ -0,0 +1,1 @@", look(compared("", "a").orEmpty(), hasWhere = true)[0])
        val folded = look(compared(lines.joinToString("\n"), withNew(8)).orEmpty(), hasWhere = true)
        assertEquals("~ @@ -1,30 +1,30 @@ 4", folded[0])
    }

    @Test
    fun `somebody who hears it gets the number of the first line`() {
        val said = { before: String, after: String, first: Int ->
            val rows = compared(before, after).orEmpty()
            val lines = rows.map { NockerlDiffLine(it.kind, it.text, it.before?.plus(first)) }
            sectionsOf(numbered(lines), 3, true).filterIsInstance<DiffSection.Where>().map { it.where.said }
        }
        assertEquals(listOf("From line 1"), said("a", "a\nb", 0))
        assertEquals("only the old one has a number", listOf("From line 8"), said("a", "", 7))
    }

    @Test
    fun `side by side, an old line stands beside the new one that took its place`() {
        val rows = compared("one();\nlet wait = 1000;\ntwo();", "one();\nimport random;\n\nlet wait = 3000;\ntwo();")
        val expected =
            listOf(
                "1 1  one();" to "1 1  one();",
                "" to ". 2 +import random;",
                "" to ". 3 +",
                "2 . -let wait = 1000;" to ". 4 +let wait = 3000;",
                "3 5  two();" to "3 5  two();",
            )
        assertEquals(expected, DiffRow.halves(rows.orEmpty()).map { (left, right) -> say(left) to say(right) })
        // Lines that have nothing to do with each other share the room, from the top.
        val others = DiffRow.halves(compared("a\nb\nc", "x y z").orEmpty())
        val shared = listOf("1 . -a" to ". 1 +x y z", "2 . -b" to "", "3 . -c" to "")
        assertEquals(shared, others.map { (left, right) -> say(left) to say(right) })
    }

    @Test
    fun `marked are the words between an old line and its new one, and only there`() {
        val rows = compared("let wait = 1000;\ngone();", "import random;\nlet wait = 3000;").orEmpty()
        val marks = rows.associate { row -> row.text to row.changed.map { row.text.substring(it) } }
        val expected =
            mapOf(
                "let wait = 1000;" to listOf("1000"),
                "gone();" to emptyList(),
                "import random;" to emptyList(),
                "let wait = 3000;" to listOf("3000"),
            )
        assertEquals(expected, marks)
    }

    private fun said(
        before: String,
        after: String,
    ): List<String> = compared(before, after).orEmpty().map(::say)

    /** A row as Git would write it, with both numbers in front. */
    private fun say(row: DiffRow?): String {
        if (row == null) return ""
        return "${row.before ?: "."} ${row.after ?: "."} ${row.kind.sign}${row.text}"
    }

    private fun look(
        rows: List<DiffRow>,
        context: Int = 3,
        hasWhere: Boolean = false,
    ): List<String> =
        sectionsOf(rows, context, hasWhere).flatMap { section ->
            when (section) {
                is DiffSection.Rows -> section.rows.map(::say)
                is DiffSection.Where -> listOf("~ ${section.where.text}")
                is DiffSection.Fold -> {
                    val parts = listOfNotNull("~", section.where?.text, section.rows.size)
                    listOf(parts.joinToString(" "))
                }
            }
        }
}
