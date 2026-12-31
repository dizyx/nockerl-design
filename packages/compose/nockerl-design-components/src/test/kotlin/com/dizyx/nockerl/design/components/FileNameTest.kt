package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.system.measureTimeMillis

/** Which words of a reply can be the name of a file. The web reads the same table, so both make a link of the same words. */
class FileNameTest {
    private val rows =
        javaClass
            .getResource("/file-names.txt")!!
            .readText()
            .lines()
            .filter { it.isNotEmpty() && !Regex("#( .*)?").matches(it) }

    @Test
    fun `every row of the table is answered as it says`() {
        assertTrue("${rows.size} rows", rows.size > 60)
        for (row in rows) {
            val (text, answer) = Regex("(.+) ->(?: (.+))?").matchEntire(row)!!.destructured
            val expected =
                answer.takeIf { it.isNotEmpty() }?.split(' ')?.let { said ->
                    NockerlFileName(said[0], said.getOrNull(1)?.toInt(), said.getOrNull(2)?.toInt())
                }
            assertEquals(text, expected, nockerlFileName(text))
        }
    }

    @Test
    fun `letters that nobody sees are in no name`() {
        for (hidden in "‮​⁦ \u0000") assertNull(nockerlFileName("src/li${hidden}ne.ts"))
        assertNull(nockerlFileName(""))
        assertNull(nockerlFileName("src/line.ts\nsrc/other.ts"))
    }

    @Test
    fun `a very long word is answered at once`() {
        val many = 100_000
        val long =
            listOf(
                "a/".repeat(many / 2),
                "a".repeat(many) + ".ts:1",
                ":1".repeat(many / 2),
                ".".repeat(many),
                "a." + "a".repeat(many) + "-",
                "a." + "1a".repeat(many / 2) + "-",
            )
        // No path is longer than 4,096 letters, so nobody looks at the rest. Just below that, a word takes no time either.
        val all = long + long.map { it.take(4000) + it.last() }
        val took = measureTimeMillis { repeat(50) { all.forEach(::nockerlFileName) } }
        assertTrue("$took ms", took < 1500)
    }

    @Test
    fun `a path can be as long as Linux lets it, and no longer`() {
        val folders = "folder/".repeat(584)
        val names = listOf("line.ts", "lines.ts", "lines2.ts").map { nockerlFileName(folders + it)?.path?.length }
        assertEquals(listOf(4095, 4096, null), names)
    }

    @Test
    fun `an ending has a letter in it, wherever that is`() {
        val yes = listOf("ts", "mp3", "json5", "ps1", "7z", "1a2b3")
        assertEquals(yes.map { "folder/a.$it" }, yes.map { nockerlFileName("folder/a.$it")?.path })
        for (no in listOf("3", "123", "a_b", "")) assertNull(no, nockerlFileName("folder/a.$no"))
    }

    @Test
    fun `a name is cut in front of its ending, which can have two parts`() {
        val names = listOf("backoff.test.ts", "Peak.kt", "Dockerfile", "a.b.c.d", ".env", "v1.2.png")
        val expected =
            listOf(
                "backoff" to ".test.ts",
                "Peak" to ".kt",
                "Dockerfile" to "",
                "a.b" to ".c.d",
                ".env" to "",
                "v1.2" to ".png",
            )
        assertEquals(expected, names.map(::stemAndEnding))
    }
}
