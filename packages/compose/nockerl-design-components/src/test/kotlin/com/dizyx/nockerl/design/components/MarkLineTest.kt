package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import com.dizyx.nockerl.design.components.MarkLine.HIGH
import com.dizyx.nockerl.design.components.MarkLine.Mark
import com.dizyx.nockerl.design.components.MarkLine.SLOPE
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.max
import kotlin.math.min

/** The line with marks, in numbers. The web has the same cases. */
class MarkLineTest {
    private val foot = HIGH * SLOPE

    private fun marks(vararg places: Number) = places.map { Mark(it.toFloat(), HIGH) }

    private fun lines(marks: List<Mark>) = MarkLine.lines(marks, 171f, 40f)

    /** Every piece of the line on its ground, from left to right. */
    private fun flat(pieces: List<List<Offset>>): List<Pair<Float, Float>> =
        pieces
            .flatMap { it.zipWithNext() }
            .filter { (one, next) -> one.y == 40f && next.y == 40f && next.x - one.x > 0.6f }
            .map { (one, next) -> one.x to next.x }

    private fun near(
        expected: List<Pair<Float, Float>>,
        now: List<Pair<Float, Float>>,
    ) {
        assertEquals("$now", expected.size, now.size)
        for ((one, other) in expected.zip(now)) {
            assertEquals("$now", one.first, other.first, 0.01f)
            assertEquals("$now", one.second, other.second, 0.01f)
        }
    }

    @Test
    fun `without a mark it is only a line`() {
        for (none in listOf(emptyList(), listOf(Mark(40f, 0f)))) {
            assertEquals(listOf(listOf(Offset(0f, 40f), Offset(171f, 40f))), lines(none).gray)
            assertEquals(emptyList<List<Offset>>(), lines(none).red)
        }
    }

    @Test
    fun `a mark is a peak, and the line has a gap there`() {
        val now = lines(marks(60, 120))
        near(listOf(0f to 60 - foot, 60 + foot to 120 - foot, 120 + foot to 171f), flat(now.gray))
        assertEquals(listOf(Offset(60f, 6f), Offset(120f, 6f)), now.red.map { it[2] })
    }

    @Test
    fun `two that are close to each other are one ridge`() {
        val now = lines(marks(80, 60))
        near(listOf(0f to 60 - foot, 80 + foot to 171f), flat(now.gray))
        val (_, _, first, between, second) = now.red.single()
        assertEquals(listOf(Offset(60f, 6f), Offset(80f, 6f)), listOf(first, second))
        assertEquals(70f, between.x, 0.01f)
        assertEquals("nothing lies on something else", 6 + 10 / SLOPE, between.y, 0.05f)
    }

    @Test
    fun `many at the same time are one, and a low one inside of a high one is not there`() {
        assertEquals(lines(marks(60)).red, lines(marks(60, 60, 60)).red)
        assertEquals(lines(marks(60)).red, lines(marks(60) + Mark(62f, 4f) + Mark(57f, 3f)).red)
    }

    @Test
    fun `the first and the last one stand on the line, too`() {
        val places = listOf(0f, 1f, 0.5f).map { MarkLine.placeOf(it, 171f, HIGH) }
        assertEquals(listOf(foot, 171 - foot, 85.5f), places)
        val every = lines(marks(places[0], places[1])).red.flatten()
        assertEquals(listOf(0f, 171f), listOf(every.minOf { it.x }, every.maxOf { it.x }))
    }

    @Test
    fun `whoever points at the line means the nearest mark, and nobody when it is far away`() {
        assertEquals(1, MarkLine.nearest(listOf(20f, 60f, 140f), 45f))
        assertEquals(null, MarkLine.nearest(listOf(20f, 60f, 140f), 100f))
        assertEquals(null, MarkLine.nearest(emptyList(), 5f))
        assertEquals(0, MarkLine.nearest(listOf(20f, 60f), 40f))
        val same = listOf(19f, 20f, 21f).map { MarkLine.nearest(listOf(20f, 20f, 20f), it) }
        assertEquals("of a few at the same place, each side means another one", listOf(0, 0, 2), same)
    }

    @Test
    fun `the room of one goes to the middle between it and the next one, and no further than 24`() {
        val places = listOf(20f, 60f, 140f)
        val rooms = places.indices.map { MarkLine.roomOf(places, it, 171f) }
        assertEquals(listOf(0f to 40f, 40f to 84f, 116f to 164f), rooms)
        assertEquals(
            "one that lies on another one has none",
            20f to 20f,
            MarkLine.roomOf(listOf(20f, 20f, 20f), 1, 171f),
        )
    }

    @Test
    fun `the line is either gray or red, and never both`() {
        for (many in listOf(2, 7, 40, 200)) {
            val places = List(many) { MarkLine.placeOf((it * 37) % many / many.toFloat(), 171f, HIGH) }
            val now = lines(marks(*places.toTypedArray()))
            val (gray, red) = flat(now.gray) to now.red.map { it[1].x to it[it.lastIndex - 1].x }
            for ((from, to) in gray) {
                for ((left, right) in red) assertTrue("$many", min(to, right) - max(from, left) <= 0.011f)
            }
            assertEquals("$many", 171f, (gray + red).map { it.second - it.first }.sum(), 0.6f)
        }
    }
}
