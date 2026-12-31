package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** What the name of a file says about how it looks, and how large it is. The web has the same table. */
class FileTest {
    @Test
    fun `how large it is, in a few letters`() {
        val table =
            mapOf(
                0L to "0 bytes",
                1L to "1 byte",
                999L to "999 bytes",
                1000L to "1 KB",
                1549L to "1.5 KB",
                9950L to "10 KB",
                214_400L to "214 KB",
                // Never "1000 KB".
                999_499L to "999 KB",
                999_500L to "1 MB",
                48_000_000L to "48 MB",
                1_500_000_000L to "1.5 GB",
                2_000_000_000_000L to "2000 GB",
            )
        for ((bytes, said) in table) assertEquals(said, bytesSaid(bytes))
    }

    @Test
    fun `of a picture, only what somebody knows is said`() {
        fun said(
            width: Int? = null,
            height: Int? = null,
            bytes: Long? = null,
        ) = NockerlFileContent.Picture(width, height, bytes) {}.said()
        assertEquals("2560 × 1600 · 214 KB", said(2560, 1600, 214_000))
        assertEquals("2560 × 1600", said(2560, 1600))
        assertEquals("214 KB", said(width = 2560, bytes = 214_000))
        assertEquals(listOf(null, null), listOf(said(0, 0), said()))
    }

    @Test
    fun `the name says what a file will look like`() {
        fun look(
            path: String,
            line: Int? = null,
        ) = NockerlFileName(path, line).look
        for (page in listOf("README.md", "docs/start.MDX", "a.markdown")) assertEquals(page, FileLook.PAGE, look(page))
        for (photo in listOf("a.png", "a/b.JPEG", "a.svg", "favicon.ico")) assertEquals(FileLook.PICTURE, look(photo))
        for (code in listOf(
            "src/line.ts",
            "Dockerfile",
            "md",
            "a.md.txt",
            "a.pdf",
        )) {
            assertEquals(FileLook.CODE, look(code))
        }
        // A page has no lines, and neither has a picture.
        assertEquals(FileLook.CODE to FileLook.PICTURE, look("README.md", 12) to look("a.png", 12))
    }

    @Test
    fun `up to 200 lines are short`() {
        fun lines(howMany: Int) = List(howMany) { it }.joinToString("\n")
        val all = listOf("", lines(200), lines(200) + "\n", lines(202), lines(100_000))
        assertEquals(listOf(true, true, true, false, false), all.map { it.isShort() })
    }
}
