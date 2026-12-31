package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import com.dizyx.nockerl.design.components.PeakLine.THICK
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.roundToInt

/** A line with one peak for each value, as numbers. */
class PeakLineTest {
    /** How high one sees a peak: where the outer edges of its two sides meet. */
    private fun seenHigh(
        foot: Offset,
        tip: Offset,
    ) = foot.y - tip.y + THICK / 2 * hypot(1f, (foot.y - tip.y) / (tip.x - foot.x))

    private fun gray(
        highs: List<Float>,
        wide: Float,
        low: Float = 132f,
    ) = PeakLine.lines(highs.map { PeakAt(it, isCyan = false) }, wide, low).gray.single()

    /** "0 132, 34 132" */
    private fun List<Offset>.short() = joinToString { "${it.x} ${it.y}".replace(".0", "") }

    @Test
    fun `a value is between 6 and what the number above it leaves over, and a zero is flat`() {
        val highs = listOf(0.0, -3.0, Double.NaN, 0.001, 50.0, 100.0, 300.0).map { PeakLine.highOf(it, 100.0, 132f) }
        assertEquals(listOf(0, 0, 0, 6, 60, 114, 114), highs.map { it.roundToInt() })
        assertEquals(0f, PeakLine.highOf(5.0, 0.0, 132f))
    }

    @Test
    fun `without words, the highest one takes all of the height`() {
        val low = 22 - THICK / 2
        val line = gray(listOf(PeakLine.highOf(9.0, 9.0, 22f)), 200f, low)
        assertEquals(low, seenHigh(line[1], line[2]), 0.05f)
    }

    @Test
    fun `one sees a steep peak as high as a flat one of the same value, and each stays in its room`() {
        val highs = listOf(6f, 114f, 60f, 114f, 20f)
        val flat = THICK / 2 * hypot(1f, 1 / 0.4f)
        for (wide in listOf(1000f, 224f, 100f, 40f)) {
            val line = gray(highs, wide)
            val room = wide / highs.size
            for ((i, high) in highs.withIndex()) {
                val (left, tip, right) = line.drop(1 + 3 * i)
                val which = "$i in $wide"
                assertEquals(which, high + flat, seenHigh(left, tip), 0.05f)
                assertEquals(which, (i + 0.5f) * room, tip.x, 0.05f)
                assertTrue(which, left.x >= i * room && right.x <= (i + 1) * room)
            }
        }
    }

    @Test
    fun `the line goes from one edge to the other, and only a piece of it is cyan`() {
        val lines = PeakLine.lines(listOf(PeakAt(40f, false), PeakAt(0f, false), PeakAt(50f, true)), 300f, 132f)
        val gray = listOf("0 132, 34 132, 50 92, 66 132, 230 132", "270 132, 300 132")
        assertEquals(gray, lines.gray.map { it.short() })
        assertEquals(listOf("229.5 132, 230 132, 250 82, 270 132, 270.5 132"), lines.cyan.map { it.short() })
        assertEquals("0 132, 300 132", gray(emptyList(), 300f).short())
    }

    @Test
    fun `a number has room when it is no wider than the one of its peak`() {
        fun haveRoom(
            widths: List<Int>,
            vararg highs: Int,
        ) = PeakLine.haveRoom(widths.map(Int::toFloat), highs.map(Int::toFloat), room = 32f, line = 20f)
        assertTrue(haveRoom(listOf(20, 20, 20), 10, 90, 40))
        assertFalse(haveRoom(listOf(20, 20, 36), 10, 90, 40))
        // Far above the others there is nothing beside it. The highest one only has to leave its neighbors alone.
        assertTrue(haveRoom(listOf(20, 60, 20), 10, 90, 40))
        assertFalse(haveRoom(listOf(20, 60, 20), 10, 90, 80))
        assertTrue(haveRoom(emptyList()))
    }

    /** From where to where each name goes, and in which line. */
    private fun names(
        wide: Int,
        vararg widths: Int,
    ) = PeakLine.namePlaces(widths.map(Int::toFloat), wide.toFloat(), letters = 24f)?.mapIndexed { i, name ->
        name?.let { Triple(it.left, it.left + widths[i], it.line) }
    }

    @Test
    fun `names stand right below their peaks as long as something is between them`() {
        val places = names(224, 38, 25, 45, 24, 28)!!.map { it!! }
        assertEquals(listOf(0, 0, 0, 0, 0), places.map { it.third })
        for ((i, name) in places.withIndex()) assertEquals((i + 0.5f) * 224 / 5, (name.first + name.second) / 2, 2f)
        for ((one, next) in places.zipWithNext()) assertTrue("$places", next.first - one.second >= 2)
    }

    @Test
    fun `in little room every other name stands a line lower, and none goes beyond an end of the line`() {
        val places = names(168, 38, 25, 45, 24, 28)!!.map { it!! }
        assertEquals(listOf(0, 1, 0, 1, 0), places.map { it.third })
        assertTrue("$places", places.all { it.first >= 0 && it.second <= 168 })
        for (line in places.groupBy { it.third }.values) {
            for ((one, next) in line.zipWithNext()) assertTrue("$places", next.first - one.second >= 6)
        }
    }

    @Test
    fun `a name that is wider than two rooms has to break`() {
        assertNull(names(168, 120, 25, 45, 24, 28))
        assertNull(names(40, 60))
        assertEquals(1, names(100, 60)!!.size)
    }

    @Test
    fun `of many without room some are left out, and the first and the last never`() {
        val hours = intArrayOf(28, 22, 24, 24, 24, 24, 24, 24, 24, 23)
        val there = mapOf((155 to 10) to listOf(0, 3, 6, 9), (130 to 9) to listOf(0, 4, 8), (100 to 8) to listOf(0, 7))
        for ((page, expected) in there) {
            val (wide, count) = page
            val all = names(wide, *hours.copyOf(count))!!
            assertEquals("$page", expected, all.indices.filter { all[it] != null })
            val seen = all.filterNotNull()
            assertTrue("$seen", seen.all { it.third == 0 } && seen.first().first >= 0 && seen.last().second <= wide)
            for ((one, next) in seen.zipWithNext()) assertTrue("$seen", next.first - one.second >= 6)
        }
        assertNull("not even two of them have room", names(50, *hours))
    }

    @Test
    fun `words stand above their place, and never beyond an end of the line`() {
        assertEquals(listOf(0f, 40f, 80f), listOf(5f, 50f, 98f).map { within(it, 20f, 100f) })
        assertEquals("wider than the line", 0f, within(50f, 120f, 100f))
        assertTrue(abs(within(50f, 100f, 100f)) < 0.001f)
    }
}
