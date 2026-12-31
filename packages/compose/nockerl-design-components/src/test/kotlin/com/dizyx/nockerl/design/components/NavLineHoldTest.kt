package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertSame
import org.junit.Test

/** A project that somebody holds: where the others go meanwhile, how far the line bends after it, and when it is off. */
class NavLineHoldTest {
    /** Five projects. The one in the middle has no room on this screen. */
    private val ids = listOf("a", "b", "hidden", "c", "d")
    private val at =
        mapOf("logo" to 34.0, "a" to 84.0, "b" to 132.0, "c" to 180.0, "d" to 228.0, "inbox" to 700.0)

    private fun order(
        id: String,
        along: Double,
        isOff: Boolean = false,
    ) = orderAt(ids, at, id, along, isOff).joinToString(" ")

    @Test
    fun `it takes the place that is next to the finger, and whoever has no room keeps his own`() {
        assertEquals("b a hidden c d", order("b", 84.0))
        assertEquals("b a hidden c d", order("b", 107.0))
        assertEquals("a b hidden c d", order("b", 109.0))
        assertEquals("a hidden c b d", order("b", 170.0))
        assertEquals("b hidden c d a", order("a", 228.0))
        assertEquals("d a b hidden c", order("d", 0.0))
        assertEquals("it does not come among the places", "a hidden c d b", order("b", 700.0))
    }

    @Test
    fun `without a move nothing changes, also not for whoever has no room`() {
        for (id in ids - "hidden") assertSame(ids, orderAt(ids, at, id, at.getValue(id), isOff = false))
        val two = listOf("a", "hidden")
        assertSame("nobody else is seen", two, placedAt(two, listOf("a"), "a", 3))
        assertSame(ids, placedAt(ids, listOf("a", "b"), "nobody", 0))
    }

    @Test
    fun `the one that is off comes last, so the others close up`() {
        assertEquals("b hidden c d a", order("a", 84.0, isOff = true))
        val places = placesIn(orderAt(ids, at, "a", 84.0, isOff = true), at)
        val all = listOf("logo", "b", "c", "d", "a", "inbox").map(places::getValue)
        assertEquals(listOf(34.0, 84.0, 132.0, 180.0, 228.0, 700.0), all)
    }

    @Test
    fun `a whole row goes no farther than to the first place and to the last one`() {
        val along = listOf(0.0, 84.0, 100.0, 228.0, 700.0)
        assertEquals(listOf(84.0, 84.0, 100.0, 228.0, 228.0), along.map { rowAt(ids, at, it) })
        assertEquals("a single one stays", listOf(84.0, 84.0), listOf(0.0, 700.0).map { rowAt(listOf("a"), at, it) })
    }

    @Test
    fun `the line bends after it like a string, and snaps back when it is too far away`() {
        val away = listOf(0.0, 30.0, 31.0, 84.0, 176.0, 189.0, 190.0, 400.0)
        assertEquals(listOf(0.0, 0.0, 5.0, 58.0, 150.0, 150.0, 0.0, 0.0), away.map(::bendAt))
        assertEquals(listOf(false, true), listOf(84.0, 85.0).map(::isOffAt))
    }

    @Test
    fun `the line has a peak behind it, and one that is flat is none`() {
        fun peaks(change: NavLineNow.() -> NavLineNow) =
            NavLineNow(base = 44.0, along = 84.0).change().peaks.map { it.at to it.deep }
        assertEquals(listOf(84.0 to 27.0), peaks { this })
        assertEquals(listOf(84.0 to 27.0, 228.0 to 58.0), peaks { copy(bend = 58.0, bendsAt = 228.0) })
        assertEquals("the open one is off", emptyList<Any>(), peaks { copy(deep = 0.0) })
        val two = peaks { copy(second = 400.0, secondPart = 1.0, bend = 58.0, bendsAt = 400.0) }
        assertEquals("the second one makes room for it", listOf(84.0 to 27.0, 400.0 to 58.0), two)
    }

    @Test
    fun `a peak that is flat takes no room from a second one`() {
        val second = NavLinePeak(at = 100.0)
        assertEquals(second, second.secondBeside(NavLinePeak(at = 100.0, deep = 0.0), part = 1.0))
        assertEquals(null, second.secondBeside(NavLinePeak(at = 100.0), part = 1.0))
    }
}
