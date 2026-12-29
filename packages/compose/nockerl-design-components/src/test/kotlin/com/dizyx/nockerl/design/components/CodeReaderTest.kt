package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** Which color each letter of a code gets. The examples stand in a file that the web reads as well. */
class CodeReaderTest {
    private class Example(
        val title: String,
        val language: String,
        val code: String,
        val colors: List<String>,
    )

    /** Each line of code has its colors below it: one letter for each letter, and `k` is a keyword. */
    private val examples =
        javaClass
            .getResource("/code-examples.txt")!!
            .readText()
            .split(Regex("(?m)^== "))
            .drop(1)
            .map { example ->
                val lines = example.trimEnd().split("\n")
                val (code, colors) = lines.drop(1).withIndex().partition { it.index % 2 == 0 }
                Example(
                    lines[0],
                    lines[0].substringBefore(":"),
                    code.joinToString("\n") { it.value },
                    colors.map { it.value },
                )
            }

    private fun CodeWords.colorsOf(code: String): List<String> =
        code.split("\n").mapIndexed { i, line ->
            val colors = CharArray(line.length) { if (line[it].isWhitespace()) line[it] else ' ' }
            for (word in inLine(i)) {
                for (at in word.from..<word.to) {
                    if (!line[at].isWhitespace()) {
                        colors[at] =
                            word.kind.name[0].lowercaseChar()
                    }
                }
            }
            String(colors).trimEnd()
        }

    private fun colorsOf(
        code: String,
        language: String,
    ) = CodeReader(code, language).read(Int.MAX_VALUE).colorsOf(code)

    @Test
    fun `each example has the colors that it has on the web`() {
        assertTrue("${examples.size}", examples.size > 40)
        for (one in examples) {
            val expected =
                one.code
                    .split("\n")
                    .indices
                    .map { one.colors.getOrElse(it) { "" } }
            assertEquals(one.title, expected, colorsOf(one.code, one.language))
        }
    }

    @Test
    fun `it only reads as far as somebody looks`() {
        val reader = CodeReader("const a = 1;\n".repeat(5_000), "typescript")
        val some = reader.read(10)
        assertEquals(10, some.finished)
        assertEquals(emptyList<CodeWord>(), some.inLine(10))
        val words = listOf(CodeWord(0, 5, NockerlCodeKind.KEYWORD), CodeWord(10, 11, NockerlCodeKind.NUMBER))
        assertEquals(words, some.inLine(9))
        assertEquals(60, reader.read(60).finished)
        assertEquals("what somebody has already does not change", 10, some.finished)
        assertEquals(5_001, reader.read(Int.MAX_VALUE).finished)
    }

    @Test
    fun `while a code is being written, it goes on where it was, and comes to the same`() {
        for (one in examples) {
            val lines = one.code.split("\n")
            var reader: CodeReader? = null
            for (count in 1..lines.size) {
                val code = lines.take(count).joinToString("\n") + if (count < lines.size) "\n" else ""
                val next =
                    reader?.let { checkNotNull(it.grown(code)) { "${one.title}, $count" } }
                        ?: CodeReader(code, one.language)
                val colors = next.read(Int.MAX_VALUE).colorsOf(code)
                assertEquals("${one.title}, after $count lines", colorsOf(code, one.language), colors)
                reader = next
            }
        }
    }

    @Test
    fun `it also goes on when it has read only a part of the old one`() {
        val line = "const a = 1; // one\n"
        val reader = CodeReader(line.repeat(100), "typescript")
        reader.read(20)
        val code = line.repeat(120)
        assertEquals(colorsOf(code, "typescript"), reader.grown(code)!!.read(Int.MAX_VALUE).colorsOf(code))
    }

    @Test
    fun `another code begins at its beginning`() {
        val reader = CodeReader("const a = 1;\n", "typescript").also { it.read(Int.MAX_VALUE) }
        assertNull(reader.grown("let a = 1;\nlet b;"))
        assertNull("the last word can have been half of it", CodeReader("con", "typescript").grown("const"))
    }

    @Test
    fun `a line of 2,000 letters stays gray, and so does a file with more than a million`() {
        val code = "const a = 1;\nconst a = '${"b".repeat(2_000)}';\nconst a = 1;"
        assertEquals(listOf("kkkkk     n", "", "kkkkk     n"), colorsOf(code, "typescript"))
        val long = "const a = 1;\n".repeat(80_000)
        assertEquals(emptyList<CodeWord>(), CodeReader(long, "typescript").read(10).inLine(0))
    }

    @Test
    fun `a code without a single letter`() {
        assertEquals(listOf(""), colorsOf("", "typescript"))
        assertEquals(listOf("", ""), colorsOf("\n", "typescript"))
    }

    @Test
    fun `the language says which rules count, or the ending of the file`() {
        val names =
            listOf(
                "TypeScript" to "" to "typescript",
                "tsx" to "" to "react",
                "js" to "" to "react",
                "sh" to "" to "bash",
                "console" to "" to "console",
                "shell-session" to "" to "console",
                "postgresql" to "" to "sql",
                "jsonc" to "" to "json",
                "svg" to "" to "html",
                "vue" to "" to "astro",
                null to "src/lib/wait.ts" to "typescript",
                null to "theme.scss" to "css",
                " " to "Main.KT" to "kotlin",
                "text" to "wait.ts" to null,
                "diff" to "" to null,
                "Command" to "" to "command",
                null to "Command" to "command",
                null to "Output" to null,
                null to null to null,
            )
        assertEquals(names, names.map { (from, _) -> from to codeRulesFor(from.first, from.second) })
    }

    @Test
    fun `no text makes it slow, and none stops it`() {
        val pieces =
            listOf(
                "\"",
                "'",
                "`",
                "`\${",
                "$(",
                "\"$(",
                "(",
                "{",
                "<a",
                "<a ",
                "/",
                "/*",
                "\\\"",
                "#",
                "a ",
                "a: ",
                "a.b",
                "[\\",
                "<<A\n",
            )
        for (language in CodeRules.keys) {
            for (piece in pieces) {
                val code = piece.repeat(10_000 / piece.length).replace(Regex(".{80}"), "$0\n")
                val before = System.nanoTime()
                CodeReader(code, language).read(Int.MAX_VALUE)
                val took = (System.nanoTime() - before) / 1_000_000
                assertTrue("$piece again and again, in $language: $took ms", took < 1_000)
            }
        }
    }
}
