package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NavLineShape.SIDE
import com.dizyx.nockerl.design.components.NavLineShape.TOP
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** What the line looks like in each moment, and what happens when a finger lets go of it. */
class NavLineShapeTest {
    @Test
    fun `the peak has the same sides from small to large, and its feet run apart`() {
        val side = listOf(-9 to 24.0, 0 to 24.0, 40 to 41.5, 100 to 94.4, 200 to 371.6, 311 to 1700.0, 900 to 1700.0)
        assertEquals(side, side.map { (pulled, _) -> pulled to SIDE.feetAt(pulled.toDouble()).short() })
        val top = listOf(0 to 24.0, 40 to 62.8, 80 to 164.3, 131 to 560.0, 400 to 560.0)
        assertEquals(top, top.map { (pulled, _) -> pulled to TOP.feetAt(pulled.toDouble()).short() })
    }

    @Test
    fun `the line has a gap for each sign, and the peak takes the place of all that is between its feet`() {
        fun pieces(vararg gaps: Pair<Int, Int>) =
            straightPieces(200.0, gaps.map { NavLinePiece(it.first.toDouble(), it.second.toDouble()) }).map {
                it.from.toInt() to
                    it.to.toInt()
            }
        assertEquals(listOf(0 to 200), pieces())
        assertEquals(listOf(0 to 19, 49 to 85, 115 to 200), pieces(19 to 49, 85 to 115))
        assertEquals(
            "in any order, and one inside of another one",
            listOf(0 to 30, 170 to 200),
            pieces(
                85 to 115,
                30 to 170,
            ),
        )
    }

    @Test
    fun `what a peak comes out of is one piece with it`() {
        fun line(
            vararg peaks: Int,
            gaps: List<Pair<Int, Int>> = emptyList(),
        ) = lineWithPeaks(
            length = 200.0,
            gaps = gaps.map { NavLinePiece(it.first.toDouble(), it.second.toDouble()) },
            peaks = peaks.map { NavLinePeak(it.toDouble()) },
        ).map { piece -> piece.map { (along, away) -> along.toInt() to away.toInt() } }

        val peak = listOf(76 to 0, 100 to 27, 124 to 0)
        assertEquals("alone", listOf(listOf(0 to 0) + peak + (200 to 0)), line(100))
        assertEquals(
            "between two signs",
            listOf(listOf(0 to 0, 19 to 0), listOf(49 to 0) + peak + (151 to 0), listOf(181 to 0, 200 to 0)),
            line(100, gaps = listOf(19 to 49, 85 to 115, 151 to 181)),
        )
        // On its way, a foot can be where the line has its gap for another sign.
        val inGap = listOf(listOf(0 to 0, 60 to 0), peak + (200 to 0))
        assertEquals("with a foot in a gap", inGap, line(100, gaps = listOf(60 to 90)))
        assertEquals("at the beginning", listOf(-14 to 0, 10 to 27, 34 to 0, 200 to 0), line(10).single())
        val two = listOf(0 to 0, 26 to 0, 50 to 27, 74 to 0, 98 to 0, 122 to 27, 146 to 0, 200 to 0)
        assertEquals("two peaks are two pages", two, line(122, 50).single())
        assertEquals(
            "right beside each other",
            listOf(0 to 0, 26 to 0, 50 to 27, 74 to 0, 98 to 27, 122 to 0, 200 to 0),
            line(50, 98).single(),
        )
    }

    @Test
    fun `a second peak makes room for the first one`() {
        val second = NavLinePeak(300.0)

        fun left(
            first: Double,
            part: Double = 1.0,
        ) = second.secondBeside(NavLinePeak(first), part)?.deep?.short()
        val table =
            listOf(
                100.0 to 27.0,
                252.0 to 27.0,
                264.0 to 13.5,
                276.0 to null,
                300.0 to null,
                336.0 to 13.5,
                400.0 to 27.0,
            )
        assertEquals(table, table.map { (first, _) -> first to left(first) })
        assertEquals("while it comes", 13.5, left(100.0, part = 0.5))
        assertNull(
            "a finger pulls the first one, and its feet are far away",
            second.secondBeside(NavLinePeak(100.0, 300.0, 900.0), 1.0),
        )
    }

    @Test
    fun `when the feet are far away, nothing of the straight line is left`() {
        val all = straightPieces(800.0, listOf(NavLinePiece(-1600.0, 1800.0), NavLinePiece(19.0, 49.0)))
        assertEquals(emptyList<NavLinePiece>(), all)
        assertEquals(listOf(NavLinePiece(500.0, 800.0)), straightPieces(800.0, listOf(NavLinePiece(-300.0, 500.0))))
    }

    @Test
    fun `the finger is at the closest sign, and nothing flickers between two`() {
        val places = mapOf("M" to 132.0, "B1" to 180.0, "Wa" to 290.0)
        assertEquals("B1", signAt(170.0, places, last = null))
        // Exactly between the two, and up to four closer to the other one, it stays.
        assertEquals("M", signAt(157.0, places, last = "M"))
        assertEquals("B1", signAt(159.0, places, last = "M"))
        assertEquals("B1", signAt(155.0, places, last = "B1"))
        assertEquals("M", signAt(153.0, places, last = "B1"))
        assertNull("nothing is close", signAt(235.0, places, last = "B1"))
        assertNull("far below the last one", signAt(700.0, places, last = "Wa"))
        assertNull(signAt(10.0, emptyMap<String, Double>(), last = null))
    }

    @Test
    fun `a name gets large when the finger comes, and its neighbors a little`() {
        assertEquals(listOf(1.0, 0.25, 0.0, 0.0), listOf(0.0, 48.0, 96.0, 500.0).map(::largeAt))
        assertEquals(largeAt(20.0), largeAt(-20.0), 0.0)
        val all = List(100) { largeAt(it.toDouble()) }
        assertEquals("it only gets smaller", all.sortedDescending(), all)
        assertTrue("and never at once", all.zipWithNext { one, other -> one - other }.all { it < 0.03 })
    }

    @Test
    fun `it goes to where the finger lets go, and whoever comes back takes it back`() {
        val isOpen = { sign: String -> sign == "M" }
        assertEquals(NavLineLetsGo.To("B2"), letsGo(120.0, "B2", isOpen))
        assertEquals("the page that is open already", NavLineLetsGo.StaysOut, letsGo(120.0, "M", isOpen))
        assertEquals("at nothing", NavLineLetsGo.StaysOut, letsGo(120.0, null, isOpen))
        for (sign in listOf("B2", "M", null)) assertEquals(NavLineLetsGo.Back, letsGo(39.0, sign, isOpen))
    }

    @Test
    fun `it snaps back like a string, and swings once`() {
        for (shape in NavLineShape.entries) {
            val line = NavLineLetGo(shape.reach, shape)
            val (tips, feet) = List(900) { line.step().run { line.pulled to line.feet } }.unzip()
            assertEquals("$shape: the feet only run together", feet.sortedDescending(), feet)
            assertEquals(
                "$shape: at the end it is as before",
                0.0 to NAV_PEAK_HALF,
                tips.last().short() to feet.last().short(),
            )
            assertTrue(
                "$shape: a little too far, once: ${tips.min()}",
                tips.min() in -0.14 * shape.reach..-0.05 * shape.reach,
            )
            assertTrue(
                "$shape: and hardly back again: ${tips.drop(tips.indexOf(tips.min())).max()}",
                tips.drop(tips.indexOf(tips.min())).max() < 0.02 * shape.reach,
            )
            assertTrue("$shape: close after a third of a second: ${feet[340]}", feet[340] < 1.02 * NAV_PEAK_HALF)
            assertTrue(line.isStill)
        }
    }

    private fun Double.short(): Double = Math.round(this * 10) / 10.0 + 0.0
}
