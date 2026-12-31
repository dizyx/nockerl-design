package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.roundToInt

/** What one sees of the messages that share a row, and the line above them. */
class InboxDayTest {
    private fun ones(
        many: Int,
        from: Int = 1,
        isNew: (Int) -> Boolean = { false },
    ) = List(many) { NockerlInboxOne("${from + it}", "Branch ${from + it}", "1 hour", isNew = isNew(from + it)) }

    @Test
    fun `eight stand there, and one that comes adds itself to them`() {
        assertEquals(listOf(8, 8, 8), listOf(3, 8, 20).map { InboxKnown.of(ones(it)).many })
        assertEquals(listOf(false, false, true), listOf(3, 8, 20).map { InboxKnown.of(ones(it)).hasMore })
        val before = InboxKnown.of(ones(20))
        assertEquals("two have come above them", 10, InboxKnown.of(ones(22, from = -1), before).many)
        assertEquals("the two at the top are gone", 6, InboxKnown.of(ones(18, from = 3), before).many)
        assertEquals("nothing is as it was", 8, InboxKnown.of(ones(20, from = 100), before).many)
        val few = InboxKnown.of(ones(7))
        assertEquals("nobody disappears when there is a button now", 9, InboxKnown.of(ones(12, from = -1), few).many)
    }

    @Test
    fun `what was new when the row was opened stays new, also when the app has marked it as read`() {
        val before = InboxKnown.of(ones(5) { it <= 2 })
        assertEquals(setOf("1", "2"), before.fresh)
        assertEquals(setOf("0", "1", "2"), InboxKnown.of(ones(6, from = 0) { it == 0 }, before).fresh)
    }

    private fun at(vararg minutes: Int) =
        minutes.withIndex().map { (at, minute) -> NockerlInboxOne("$at", "Branch $at", "1 hour", minute * 60_000L) }

    @Test
    fun `the line goes from the first message to now, in 24 parts`() {
        val day = dayOf(at(0, 0, 60, 119, 120, 1440), fresh = setOf("3", "5"), now = 1440 * 60_000L)
        val (old, new) = InboxPart(1, false) to InboxPart(1, true)
        assertEquals(mapOf(0 to old.copy(many = 2), 1 to new.copy(many = 2), 2 to old, 23 to new), day)
        val early = dayOf(at(0, 1, 2, 3, 24), emptySet(), now = 0)
        assertEquals("a clock that is behind", setOf(0, 1, 2, 3, 23), early!!.keys)
    }

    @Test
    fun `there is no line when it would say nothing, or something wrong`() {
        val now = 1440 * 60_000L
        assertNull("too few", dayOf(at(0, 100, 200, 300), emptySet(), now))
        val unknown = at(0, 100, 200, 300, 400).map { if (it.id == "2") it.copy(time = null) else it }
        assertNull("without the time of one", dayOf(unknown, emptySet(), now))
        assertNull("all of them at once", dayOf(at(5, 5, 5, 5, 5), emptySet(), now = 5 * 60_000L))
        assertNull("all of them in one part", dayOf(at(5, 5, 5, 5, 6), emptySet(), now))
    }

    @Test
    fun `a peak is higher the more have come, and stands where they came`() {
        assertEquals(listOf(21f, 30f, 39f, 40f, 40f), listOf(1, 2, 3, 4, 50).map(::highOf))
        assertEquals(listOf(18, 312), listOf(0, 23).map { placeOf(it, 330f).roundToInt() })
    }

    private fun old(
        x: Float,
        high: Float,
    ) = InboxPeak(x, high, isNew = false)

    private fun new(
        x: Float,
        high: Float,
    ) = InboxPeak(x, high, isNew = true)

    @Test
    fun `the line is flat between its peaks, and each one has its own color`() {
        val strokes = strokesOf(listOf(old(50f, 20f), new(100f, 40f)), wide = 200f, low = 42f)
        assertEquals(listOf(false, true, false), strokes.map { it.isNew })
        val (before, new, after) = strokes.map { it.points }
        assertEquals(listOf(0f, 41f, 50f, 59f, 82f), before.map { it.x })
        assertEquals(listOf(Offset(82f, 42f), Offset(100f, 2f), Offset(118f, 42f)), new)
        assertEquals(listOf(Offset(118f, 42f), Offset(200f, 42f)), after)
    }

    @Test
    fun `the highest peak at either end stays within the line`() {
        val ends = listOf(0, 23).map { old(placeOf(it, 330f), highOf(9)) }
        val line = strokesOf(ends, wide = 330f, low = 42f).single().points
        val (feet, tips) = listOf(0f, 0f, 36f, 294f, 330f, 330f) to listOf(18f, 312f)
        assertEquals(feet, line.filter { it.y == 42f }.map { it.x })
        assertEquals(tips, line.filter { it.y == 2f }.map { it.x })
    }

    @Test
    fun `two peaks that are close meet above the line, and one in another cannot be seen`() {
        val two = strokesOf(listOf(old(50f, 40f), new(68f, 40f)), wide = 200f, low = 42f)
        val meets = two[1].points.first()
        assertEquals(59f, meets.x, 0.01f)
        assertEquals("half as high", 42f - 20f, meets.y, 0.01f)
        val inside = listOf(old(50f, 40f), new(54f, 20f), new(120f, 0f))
        assertTrue(strokesOf(inside, wide = 200f, low = 42f).none { it.isNew })
        val flat = strokesOf(emptyList(), wide = 200f, low = 42f).single()
        assertEquals("nothing has come yet", listOf(Offset(0f, 42f), Offset(200f, 42f)), flat.points)
    }
}
