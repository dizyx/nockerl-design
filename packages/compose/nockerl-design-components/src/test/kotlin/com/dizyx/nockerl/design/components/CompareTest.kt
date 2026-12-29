package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The comparison has to be right first of all: nothing gets lost, and never more changes than needed. A simple table of
 * every line with every line knows the truth, for small texts. The web has the same tests.
 */
class CompareTest {
    @Test
    fun `what is left is the same in both texts, and as much as possible, also after blocks have moved`() {
        val roll = dice(7)
        val wrong = mutableListOf<String>()
        repeat(5_000) {
            val kinds = listOf("a", "b", "", "  c", "}").take(1 + roll(5))
            val text = { List(roll(14)) { kinds[roll(kinds.size)] } }
            val a = text()
            val changed = { line: String ->
                when {
                    roll(5) != 0 -> listOf(line)
                    roll(2) != 0 -> emptyList()
                    else -> listOf(line, "new")
                }
            }
            val b = if (roll(3) != 0) text() else a.flatMap(changed)
            val changes = compare(a, b)
            for (step in listOf("compared", "moved")) {
                if (step == "moved") {
                    slide(a, changes.removed, changes.added)
                    slide(b, changes.added, changes.removed)
                }
                val (ofA, ofB) = a.without(changes.removed) to b.without(changes.added)
                if (ofA != ofB || ofA.size != mostInCommon(a, b)) wrong += "$step: $a, $b"
            }
        }
        assertEquals(emptyList<String>(), wrong.take(3))
    }

    @Test
    fun `a new block begins and ends where somebody would see it`() {
        val before = "one() {\n  1;\n}\n\ntwo() {\n  2;\n}"
        val block = "one() {\n  1;\n}\n\nnew() {\n  0;\n}\n\ntwo() {\n  2;\n}"
        val all = " one() {\n   1;\n }\n \n+new() {\n+  0;\n+}\n+\n two() {\n   2;\n }"
        assertEquals(all, patch(before, block))
        // Set in, it still begins with its first line, and not with the empty one above it.
        val inClass = "class A {\n  one() {\n  }\n\n  two() {\n  }\n}"
        val withNew = "class A {\n  one() {\n  }\n\n  new() {\n  }\n\n  two() {\n  }\n}"
        assertTrue("\n \n+  new() {\n+  }\n+\n   two() {" in patch(inClass, withNew))
        // Not "a(); } for (x) {", although that would be a way, too.
        val loop = patch("go();\nfor (x) {\n  b();\n}", "go();\nfor (x) {\n  a();\n}\nfor (x) {\n  b();\n}")
        assertEquals(" go();\n+for (x) {\n+  a();\n+}\n for (x) {\n   b();\n }", loop)
        val list = patch("[\n  {\n    a: 1,\n  },\n]", "[\n  {\n    a: 1,\n  },\n  {\n    a: 2,\n  },\n]")
        assertEquals(" [\n   {\n     a: 1,\n   },\n+  {\n+    a: 2,\n+  },\n ]", list)
    }

    @Test
    fun `5,000 lines are quick, also when everything has moved`() {
        val lines = List(5_000) { if (it % 9 == 0) "" else "const value$it = compute($it);" }
        val roll = dice(5)
        val two = { List(5_000) { if (roll(2) == 0) "a" else "b" } }
        val tenth = lines.mapIndexed { i, line -> if (i % 10 == 0) "$line // new" else line }
        val texts =
            mapOf(
                "every tenth is new" to (lines to tenth),
                "everything is new" to (lines to lines.map { "$it // new" }),
                "half is gone" to (lines to lines.filterIndexed { i, _ -> i % 2 == 1 }),
                "upside down" to (lines to lines.reversed()),
                "in any order" to (lines to List(5_000) { lines[it * 1_499 % 5_000] }),
                "only two different ones" to (two() to two()),
            )
        for ((name, both) in texts) {
            val times =
                List(3) {
                    val start = System.nanoTime()
                    compare(both.first, both.second)
                    (System.nanoTime() - start) / 1_000_000
                }
            assertTrue("$name: $times ms", times.min() < 2_000)
        }
    }

    @Test
    fun `only the words that changed are marked`() {
        val (old, new) = "  val base = minOf(15_000L, wait)" to "  val base = minOf(30_000L, wait)"
        assertEquals("  val base = minOf([15_000L], wait)" to "  val base = minOf([30_000L], wait)", marked(old, new))
        // Two words in a row are one mark.
        assertEquals("let [old one] = 1;" to "let [new two] = 1;", marked("let old one = 1;", "let new two = 1;"))
        // A line that only goes on, and one that is set in further.
        assertEquals(
            "  return base" to "  return base[ + random(250)]",
            marked("  return base", "  return base + random(250)"),
        )
        assertEquals("[  ]foo(a);" to "[    ]foo(a);", marked("  foo(a);", "    foo(a);"))
        assertEquals("Größe zählt." to "Größe zählt[ nicht].", marked("Größe zählt.", "Größe zählt nicht."))
        // Too little in common: then the whole line has changed, and marks would only be in the way.
        assertNull(marked("  return base", "  val base = minOf(30_000L, wait)"))
        assertNull(marked("}", "const wide = { a: 1, b: 2, c: 3 };"))
    }

    @Test
    fun `a sign is never torn apart`() {
        val signs =
            mapOf(
                "an emoji out of two" to ("\uD83D\uDC68\u200D\uD83D\uDCBB" to "\uD83D\uDC69\u200D\uD83D\uDCBB"),
                "its look" to ("\u2764" to "\u2764\uFE0F"),
                "a color of skin" to ("\uD83D\uDC4B\uD83C\uDFFB" to "\uD83D\uDC4B\uD83C\uDFFD"),
                "a flag" to ("\uD83C\uDDE6\uD83C\uDDF9" to "\uD83C\uDDE6\uD83C\uDDFA"),
                "a flag with the letters of its country" to (flag("gbsct") to flag("gbwls")),
                "a number on a key" to ("1\uFE0F\u20E3" to "2\uFE0F\u20E3"),
                "an accent" to ("cafe\u0301" to "cafe"),
            )
        for ((name, both) in signs) {
            val (before, after) = both
            val line = { sign: String -> "Here is a $sign for you and for everybody else" }
            assertEquals(name, line("[$before]") to line("[$after]"), marked(line(before), line(after)))
        }
    }

    @Test
    fun `an old line finds the new one that stands for it, also when others come before`() {
        val (old, new) = "/** Waits longer each time. */" to "/** Waits longer each time, up to a cap. */"
        assertEquals(listOf(2), pairs(listOf(old), listOf("import random;", "", new)).toList())
        val two = pairs(listOf("go();", "let wait = 1;"), listOf("let wait = 2;", "stop();"))
        assertEquals(listOf(-1, 0), two.toList())
        // Very many at once: one with one when there are as many, and otherwise nobody knows.
        val many = List(30) { "a b" }
        assertEquals(List(30) { it }, pairs(many, List(30) { "a c" }).toList())
        assertEquals(List(30) { -1 }, pairs(many, List(31) { "a c" }).toList())
    }

    /** Always the same numbers, so that a failure comes again. */
    private fun dice(seed: Long): (Int) -> Int {
        var now = seed
        return { sides ->
            now = (now * 1_103_515_245 + 12_345) and 0x7fffffff
            ((now shr 8) % sides).toInt()
        }
    }

    private fun List<String>.without(changed: BooleanArray): List<String> = filterIndexed { i, _ -> !changed[i] }

    /** The most lines that two texts can have in common. */
    private fun mostInCommon(
        a: List<String>,
        b: List<String>,
    ): Int {
        val table = Array(a.size + 1) { IntArray(b.size + 1) }
        for ((i, x) in a.withIndex()) {
            for ((j, y) in b.withIndex()) {
                table[i + 1][j + 1] = if (x == y) table[i][j] + 1 else maxOf(table[i][j + 1], table[i + 1][j])
            }
        }
        return table[a.size][b.size]
    }

    /** A change as Git would write it. */
    private fun patch(
        before: String,
        after: String,
    ): String {
        val (a, b) = before.split("\n") to after.split("\n")
        val changes = compare(a, b)
        slide(a, changes.removed, changes.added)
        slide(b, changes.added, changes.removed)
        var (i, j) = 0 to 0
        val lines = mutableListOf<String>()
        while (i < a.size || j < b.size) {
            when {
                i < a.size && changes.removed[i] -> lines += "-${a[i++]}"

                j < b.size && changes.added[j] -> lines += "+${b[j++]}"

                else -> {
                    lines += " ${a[i++]}"
                    j++
                }
            }
        }
        return lines.joinToString("\n")
    }

    /** Both lines, with the changed words in brackets. */
    private fun marked(
        before: String,
        after: String,
    ): Pair<String, String>? {
        val (old, new) = changedWords(before, after) ?: return null
        return before.with(old) to after.with(new)
    }

    private fun String.with(marks: List<IntRange>): String =
        marks.reversed().fold(this) { line, mark -> line.replaceRange(mark, "[${line.substring(mark)}]") }

    private fun flag(region: String): String =
        buildString {
            appendCodePoint(0x1F3F4)
            for (letter in region) appendCodePoint(0xE0000 + letter.code)
            appendCodePoint(0xE007F)
        }
}
