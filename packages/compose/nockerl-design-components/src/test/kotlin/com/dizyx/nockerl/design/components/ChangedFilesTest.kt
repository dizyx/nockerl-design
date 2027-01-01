package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.floor
import kotlin.math.round

/** What has changed in some files, as numbers and as words. The web has the same table in `changes.test.ts`. */
class ChangedFilesTest {
    private fun files(
        lines: List<Pair<Int?, Int?>>,
        writing: Int = 0,
    ): List<NockerlChangedFile> =
        lines.mapIndexed { i, (added, removed) ->
            NockerlChangedFile(path = "$i.ts", added = added, removed = removed, isWriting = i < writing)
        }

    private fun round1(value: Double): Double = round(value * 10.0) / 10.0

    private fun inShort(all: List<ChangedMountain>): List<Any> =
        all.flatMap { listOf(it.id.removeSuffix(".ts"), round1(it.x), round1(it.high)) }

    private val six = listOf(124 to 31, 18 to 4, 96 to null, 42 to 6, 0 to 58, 3 to 1)

    @Test
    fun `mountains match the web table`() {
        data class Case(
            val name: String,
            val all: List<NockerlChangedFile>,
            val width: Double,
            val done: List<Any>,
            val writing: List<Any>,
        )
        val cases =
            listOf(
                Case(
                    "six, and the newest one is being written",
                    files(six, writing = 1),
                    330.0,
                    listOf("5", 26.0, 22.0, "4", 78.0, 49.9, "3", 130.0, 46.5, "2", 182.0, 60.8, "1", 234.0, 35.4),
                    listOf("0", 295.0, 74.0),
                ),
                Case(
                    "the same six, and nobody writes any more",
                    files(six),
                    330.0,
                    listOf(
                        "5",
                        27.5,
                        22.0,
                        "4",
                        79.6,
                        49.9,
                        "3",
                        131.6,
                        46.5,
                        "2",
                        183.7,
                        60.8,
                        "1",
                        235.8,
                        35.4,
                        "0",
                        287.8,
                        74.0,
                    ),
                    emptyList(),
                ),
                Case("one", files(listOf(96 to null)), 330.0, listOf("0", 165.0, 74.0), emptyList()),
                Case(
                    "one that has only just begun",
                    files(listOf(1 to null), writing = 1),
                    330.0,
                    emptyList(),
                    listOf("0", 295.0, 24.7),
                ),
                Case(
                    "two lines are no high mountain, also when there is nothing else",
                    files(listOf(2 to null)),
                    330.0,
                    listOf("0", 165.0, 29.9),
                    emptyList(),
                ),
                Case(
                    "a picture has no lines",
                    files(listOf(null to null, 40 to null)),
                    330.0,
                    listOf("1", 82.5, 74.0, "0", 247.5, 12.0),
                    emptyList(),
                ),
                Case(
                    "two at once",
                    files(listOf(24 to null, 6 to null, 24 to null), writing = 2),
                    330.0,
                    listOf("2", 95.0, 74.0),
                    listOf("1", 225.0, 43.0, "0", 295.0, 74.0),
                ),
                Case(
                    "there is no room for anything",
                    files(listOf(4 to null, 4 to null), writing = 1),
                    0.0,
                    emptyList(),
                    emptyList(),
                ),
            )
        for (case in cases) {
            val line = ChangesOnLine.of(case.all, case.width)
            assertEquals(case.name, case.done to case.writing, inShort(line.done) to inShort(line.writing))
        }
    }

    @Test
    fun `the oldest ones fall off at the left, and the sum still counts them`() {
        val sixty = files(List(60) { 10 to 2 })
        val done = ChangesOnLine.of(sixty, 330.0).done
        assertEquals(listOf(23, "22.ts", "0.ts"), listOf(done.size, done.first().id, done.last().id))
        assertEquals(ChangedSum(files = 60, added = 600, removed = 120), sumOf(sixty))
        // Whoever writes has the end of the line, and at most so much of it.
        val writes = ChangesOnLine.of(files(List(60) { 10 to null }, writing = 40), 330.0)
        assertEquals(
            listOf(9, 14, "13.ts", "0.ts"),
            listOf(writes.done.size, writes.writing.size, writes.writing.first().id, writes.writing.last().id),
        )
    }

    @Test
    fun `whatever has changed, all of it stands within the width and in its order`() {
        var seed = 7L

        fun upTo(most: Int): Int {
            seed = (seed * 48271L) % 2147483647L
            return floor(seed.toDouble() / 2147483647.0 * (most + 1)).toInt()
        }
        for (round in 0 until 400) {
            val width = 200.0 + upTo(900)
            val all =
                files(
                    List(1 + upTo(if (round % 2 != 0) 6 else 90)) {
                        upTo(if (round % 3 != 0) 40 else 4000) to upTo(9)
                    },
                    writing = upTo(if (round % 4 != 0) 1 else 3),
                )
            val line = ChangesOnLine.of(all, width)
            val about = "$round: $width"
            val edges =
                line.done.map { it.x - TasksOnLine.MOUNTAIN * it.high to it.x + TasksOnLine.MOUNTAIN * it.high } +
                    line.writing.map { it.x - line.slope * it.high to it.x + line.slope * it.high }
            assertEquals(
                about,
                emptyList<Pair<Double, Double>>(),
                edges.filter { (l, r) ->
                    l < -0.01 ||
                        r > width + 0.01
                },
            )
            val places = (line.done + line.writing).map { it.x }
            assertEquals(about, places.sorted(), places)
            assertTrue(about, (line.done + line.writing).all { it.high in 12.0..74.01 })
        }
    }

    @Test
    fun `in words`() {
        assertEquals(
            listOf("1,240 new lines, 1 old line", "2 old lines", ""),
            listOf(linesSaid(1240, 1), linesSaid(0, 2), linesSaid(0, 0)),
        )
        assertEquals(
            listOf(
                "5 files changed, 222 new lines, 89 old lines",
                "1 file changed, 1 old line",
                "2 files changed",
            ),
            listOf(
                sumSaid(ChangedSum(5, 222, 89)),
                sumSaid(ChangedSum(1, 0, 1)),
                sumSaid(ChangedSum(2, 0, 0)),
            ),
        )
        val samples =
            listOf(
                NockerlChangedFile(path = "src/pump/Pump.tsx", added = 12, removed = 1, isWriting = true),
                NockerlChangedFile(path = "src/pump/lid.ts", added = 1, state = NockerlChangedFileState.NEW),
                NockerlChangedFile(path = "LICENSE", removed = 21, state = NockerlChangedFileState.GONE),
                NockerlChangedFile(path = "src/peak.ts", from = "src/line.ts", added = 2),
                NockerlChangedFile(path = "pictures/pump.png"),
            )
        assertEquals(
            listOf(
                "Pump.tsx, being written, 12 new lines, 1 old line, in src/pump",
                "lid.ts, new file, 1 new line, in src/pump",
                "LICENSE, gone, 21 old lines",
                "peak.ts, 2 new lines, it was src/line.ts before",
                "pump.png, in pictures",
            ),
            samples.map(::fileSaid),
        )
    }
}
