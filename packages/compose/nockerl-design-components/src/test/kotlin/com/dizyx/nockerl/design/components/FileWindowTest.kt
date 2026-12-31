package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The window for a file: where it stands, and how it looks on its way there. The web has the same numbers. */
class FileWindowTest {
    private val name = Frame(100.0, 200.0, 150.0, 20.0)
    private val wide = placeIn(Extent(1000.0, 700.0))
    private val whole = placeIn(Extent(443.0, 970.0))

    @Test
    fun `it leaves 24 free on every side, is never wider than 1280, and takes all of a narrow room`() {
        val table =
            mapOf(
                Extent(1921.0, 1000.0) to Frame(320.0, 24.0, 1280.0, 952.0),
                Extent(852.0, 883.0) to Frame(24.0, 24.0, 804.0, 835.0),
                Extent(600.0, 500.0) to Frame(24.0, 24.0, 552.0, 452.0),
                Extent(599.0, 970.0) to Frame(0.0, 0.0, 599.0, 970.0),
            )
        for ((room, place) in table) assertEquals("in $room", place, placeIn(room))
    }

    @Test
    fun `it keeps away from the clock and from the bar of the system, but not when it takes all of the room`() {
        val system = SystemEdges(top = 50.0, bottom = 30.0)
        assertEquals(Frame(24.0, 74.0, 804.0, 755.0), placeIn(Extent(852.0, 883.0), system))
        assertEquals(Frame(0.0, 0.0, 443.0, 970.0), placeIn(Extent(443.0, 970.0), system))
        // The same screen with two and a half pixels for each dp. Everything stands on whole ones.
        val sharp = placeIn(Extent(2130.0, 2207.0), SystemEdges(top = 125.0, bottom = 75.0), dp = 2.5)
        assertEquals(Frame(60.0, 185.0, 2010.0, 1887.0), sharp)
    }

    @Test
    fun `at the beginning it is a box around the name, and one sees nothing of it`() {
        for (place in listOf(wide, whole)) {
            val look = onItsWay(0.0, name, place, isWhole = place == whole)
            assertEquals(WindowLook(0.0, Frame(97.0, 197.0, 156.0, 26.0), 8.0, 0.0, 0.0, 0.0, 0.0, 0.0), look)
        }
    }

    @Test
    fun `at the end nothing of its way is left`() {
        assertEquals(WindowLook(1.0, wide, 16.0, 1.0, 0.0, 1.0, 1.0, 1.0), onItsWay(1.0, name, wide, isWhole = false))
        // One that takes all of the room has no corners.
        assertEquals(WindowLook(1.0, whole, 0.0, 1.0, 0.0, 1.0, 1.0, 1.0), onItsWay(1.0, name, whole, isWhole = true))
    }

    @Test
    fun `its ground comes first, then its head, and then the page in it, and its edge is there as long as it moves`() {
        fun at(part: Double) =
            onItsWay(part, name, wide, isWhole = false).run { listOf(ground, edge, head, page, dark) }
        val table =
            mapOf(
                0.04 to listOf(null, 1.0, 0.0, 0.0, 0.056),
                0.2 to listOf(1.0, 1.0, 0.0, 0.0, 0.28),
                0.3 to listOf(1.0, 1.0, 0.0, 0.0, 0.42),
                0.5 to listOf(1.0, 1.0, null, 0.0, 0.7),
                0.55 to listOf(1.0, 1.0, 1.0, 0.1, 0.77),
                0.75 to listOf(1.0, 1.0, 1.0, 0.5, 1.0),
                0.9 to listOf(1.0, 1.0, 1.0, 0.8, 1.0),
            )
        for ((part, expected) in table) {
            at(part).zip(expected) { is_, should -> if (should != null) assertEquals("at $part", should, is_, 1e-9) }
        }
    }

    @Test
    fun `it goes a little too far, as something with a weight does, and nothing gets a value that there is not`() {
        for (part in listOf(-0.03, 1.02)) {
            val look = onItsWay(part, name, wide, isWhole = false)
            look.run { listOf(ground, edge, head, page, dark) }.forEach { assertTrue("$it at $part", it in 0.0..1.0) }
            assertTrue(look.box.width > 0 && look.round in 8.0..16.0)
        }
    }

    @Test
    fun `a finger takes it along, and it gets its edge and its corners`() {
        val pulled = onItsWay(1.0, name, whole, isWhole = true, down = 97.0)
        assertEquals(WindowLook(1.0, Frame(0.0, 97.0, 443.0, 970.0), 16.0, 1.0, 1.0, 1.0, 1.0, 0.9), pulled)
        // Only a little, so there is only a little of both. And a pixel is as large as it is.
        val little = onItsWay(1.0, name, whole, isWhole = true, down = 20.0, dp = 2.0)
        assertEquals(8.0 to 0.25, little.round to little.edge)
    }

    @Test
    fun `without a name, it comes and goes where it stands`() {
        val there = onItsWay(1.0, wide, wide, isWhole = false)
        assertEquals(there.copy(scale = 0.96, seen = 0.0, dark = 0.0), there.inItsPlace(0.0))
        assertEquals(there, there.inItsPlace(1.0))
        // It is there before it stands still.
        assertEquals(1.0, there.inItsPlace(0.6).seen, 1e-9)
    }
}
