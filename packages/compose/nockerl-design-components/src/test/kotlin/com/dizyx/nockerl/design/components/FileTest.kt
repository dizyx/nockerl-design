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

    @Test
    fun `what one can choose, in every case of a file and its change`() {
        val text = NockerlFileContent.Text("new")
        val page = NockerlFileContent.Text("new") {}
        val picture = NockerlFileContent.Picture {}
        val both = NockerlFileChange(before = "old", after = "new")
        val cases =
            listOf(
                Triple(
                    "a file",
                    NockerlFile(NockerlFileName("a"), content = text),
                    listOf(listOf(FileView.CODE), FileView.CODE, "new"),
                ),
                Triple(
                    "a page",
                    NockerlFile(NockerlFileName("a"), content = page),
                    listOf(listOf(FileView.PREVIEW, FileView.CODE), FileView.PREVIEW, "new"),
                ),
                Triple(
                    "a page, and a line in it",
                    NockerlFile(NockerlFileName("a", line = 2), content = page),
                    listOf(listOf(FileView.PREVIEW, FileView.CODE), FileView.CODE, "new"),
                ),
                Triple(
                    "one that still loads",
                    NockerlFile(NockerlFileName("a")),
                    listOf(emptyList<FileView>(), null, null, "waits"),
                ),
                Triple(
                    "one that has changed",
                    NockerlFile(NockerlFileName("a"), change = both),
                    listOf(listOf(FileView.CHANGE, FileView.CODE), FileView.CHANGE, "new", "changed"),
                ),
                Triple(
                    "one that has changed, and a line in it",
                    NockerlFile(NockerlFileName("a", line = 2), change = both),
                    listOf(listOf(FileView.CHANGE, FileView.CODE), FileView.CODE, "new", "changed"),
                ),
                Triple(
                    "a page that has changed",
                    NockerlFile(NockerlFileName("a"), content = page, change = both),
                    listOf(listOf(FileView.CHANGE, FileView.PREVIEW, FileView.CODE), FileView.CHANGE, "new", "changed"),
                ),
                Triple(
                    "its text is another one meanwhile",
                    NockerlFile(
                        NockerlFileName("a"),
                        content = text,
                        change = NockerlFileChange(before = "old", after = "newer"),
                    ),
                    listOf(listOf(FileView.CHANGE, FileView.CODE), FileView.CHANGE, "newer", "changed"),
                ),
                Triple(
                    "what has changed still loads",
                    NockerlFile(NockerlFileName("a"), content = text, change = NockerlFileChange()),
                    listOf(listOf(FileView.CODE), FileView.CODE, "new", "waits"),
                ),
                Triple(
                    "a new one",
                    NockerlFile(NockerlFileName("a"), change = NockerlFileChange(after = "new")),
                    listOf(listOf(FileView.CODE), FileView.CODE, "new", "new file"),
                ),
                Triple(
                    "a new page",
                    NockerlFile(NockerlFileName("a"), content = page, change = NockerlFileChange(after = "new")),
                    listOf(listOf(FileView.PREVIEW, FileView.CODE), FileView.PREVIEW, "new", "new file"),
                ),
                Triple(
                    "one that is gone",
                    NockerlFile(NockerlFileName("a"), change = NockerlFileChange(before = "old")),
                    listOf(listOf(FileView.CHANGE), FileView.CHANGE, null, "changed"),
                ),
                Triple(
                    "one that is gone, and a line in it",
                    NockerlFile(NockerlFileName("a", line = 2), change = NockerlFileChange(before = "old")),
                    listOf(listOf(FileView.CHANGE), FileView.CHANGE, null, "changed"),
                ),
                Triple(
                    "one that is empty now",
                    NockerlFile(NockerlFileName("a"), change = NockerlFileChange(before = "old", after = "")),
                    listOf(listOf(FileView.CHANGE), FileView.CHANGE, "", "changed"),
                ),
                Triple(
                    "nothing is different",
                    NockerlFile(NockerlFileName("a"), change = NockerlFileChange(before = "new", after = "new")),
                    listOf(listOf(FileView.CODE), FileView.CODE, "new"),
                ),
                Triple(
                    "somebody else has compared it",
                    NockerlFile(NockerlFileName("a"), change = NockerlFileChange(lines = emptyList())),
                    listOf(listOf(FileView.CHANGE), FileView.CHANGE, null, "changed"),
                ),
                Triple(
                    "nobody can say what has changed",
                    NockerlFile(NockerlFileName("a"), change = NockerlFileChange(why = "Too large.")),
                    listOf(listOf(FileView.CHANGE), FileView.CHANGE, null, "Too large."),
                ),
                Triple(
                    "nobody can say it, but there is its text",
                    NockerlFile(NockerlFileName("a"), content = text, change = NockerlFileChange(why = "Too large.")),
                    listOf(listOf(FileView.CHANGE, FileView.CODE), FileView.CHANGE, "new", "Too large."),
                ),
                Triple(
                    "a picture that has changed",
                    NockerlFile(
                        NockerlFileName("a"),
                        content = picture,
                        change = NockerlFileChange(why = "A picture."),
                    ),
                    listOf(emptyList<FileView>(), null, null),
                ),
                Triple(
                    "a drawing that has changed",
                    NockerlFile(NockerlFileName("a"), content = picture, change = both),
                    listOf(listOf(FileView.CHANGE, FileView.PREVIEW, FileView.CODE), FileView.CHANGE, "new", "changed"),
                ),
            )
        for ((label, file, wanted) in cases) {
            val s = sightsOf(file)
            val actual =
                listOf(s.views, s.first, s.text) +
                    listOfNotNull(
                        "waits".takeIf { s.waits },
                        "new file".takeIf { s.isNew },
                        "changed".takeIf { s.change != null },
                        s.why,
                    )
            assertEquals(label, wanted, actual)
        }
    }
}
