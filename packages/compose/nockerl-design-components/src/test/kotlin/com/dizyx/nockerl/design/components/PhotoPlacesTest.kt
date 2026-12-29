package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Where each photo of a strip stands. The web has the same table in a test of its own, so both of them show the same. */
class PhotoPlacesTest {
    @Test
    fun `ten photos in a strip, however far it has moved`() {
        for ((strip, web) in PLACES) {
            val (room, by) = strip
            val ours = placesOf(TEN, room, by).map { listOf(it.from.short(), it.to.short(), it.shift.short()) }
            assertEquals("$room, moved by $by", web, ours)
        }
    }

    @Test
    fun `a photo keeps its shape, and its place is large enough for a finger`() {
        for ((size, web) in ROOMS) {
            for ((isAlone, expected) in listOf(false to web.first, true to web.second)) {
                val room = roomFor(size, isAlone)
                val ours = listOf(room.width, room.height, room.photo.width, room.photo.height).map { it.short() }
                assertEquals("$size, alone: $isAlone", expected, ours)
                val shape = room.photo.width / room.photo.height
                assertEquals("$size", size.width / size.height, shape, 1e-6 * shape)
            }
        }
    }

    @Test
    fun `however far it has moved, all of them are there, in their order and beside each other`() {
        for (room in listOf(120.0, 341.0, 470.0, 900.0)) {
            var by = 0.0
            while (by <= mostOf(TEN, room)) {
                val all = placesOf(TEN, room, by)
                all.forEachIndexed { i, (from, to, shift) ->
                    // Each has at least its edge, none is wider than its photo, and the photo always fills its piece.
                    assertTrue("$room $by $i: $all", to - from in 7 - 1e-9..TEN[i] + 1e-9)
                    assertTrue("$room $by $i: $all", shift <= 1e-9 && shift + TEN[i] >= to - from - 1e-9)
                    if (i > 0) assertTrue("$room $by $i: $all", from - all[i - 1].to >= 3 - 1e-9)
                }
                assertTrue("$room $by: $all", all.first().from >= 0 && all.last().to <= room + 1e-9)
                by += 7
            }
        }
    }

    @Test
    fun `when all of them fit, they stand beside each other, and nothing moves`() {
        val three = listOf(PHONE, WINDOW, PHONE)
        assertEquals(345.19, together(three).short(), 0.0)
        assertEquals(0.0, mostOf(three, 500.0), 0.0)
        assertTrue(mostOf(three, 300.0) > 0)
        val expected = listOf(0.0 to 61.0, 67.0 to 278.2, 284.2 to 345.19)
        assertEquals(expected, placesOf(three, 500.0, 0.0).map { it.from.short() to it.to.short() })
    }

    @Test
    fun `it comes to rest with a whole photo at the start, and the last steps to the end are one`() {
        // The seventh photo would stop 2 before the end.
        val end = mostOf(TEN, 470.0).short()
        assertEquals(List(4) { end }, (6..9).map { stopAt(TEN, 470.0, it).short() })
        assertEquals(listOf(0.0, 57.0, 264.2), (0..2).map { stopAt(TEN, 470.0, it).short() })
        val rests = listOf(-50, 20, 30, 160, 161, 5000).map { nearestStop(TEN, 470.0, it.toDouble()).short() }
        assertEquals(listOf(0.0, 0.0, 57.0, 57.0, 264.2, end), rests)
    }

    private fun Double.short(): Double = Math.floor(this * 100 + 0.5) / 100 + 0.0

    private companion object {
        /** Ten photos, 132 high: seven of a phone, and three of a window. */
        const val PHONE = 132.0 * 390 / 844
        const val WINDOW = 132 * 1.6
        val TEN = listOf(PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE, WINDOW, PHONE, PHONE)

        fun at(vararg places: Double) = places.toList().chunked(3)

        /** How wide the strip is and how far it has moved, and for each photo: from, to, shift. */
        val PLACES =
            mapOf(
                (470.0 to 0.0) to
                    at(
                        0.0,
                        61.0,
                        0.0,
                        67.0,
                        278.2,
                        0.0,
                        284.2,
                        345.19,
                        0.0,
                        351.19,
                        410.0,
                        0.0,
                        413.0,
                        420.0,
                        0.0,
                        423.0,
                        430.0,
                        0.0,
                        433.0,
                        440.0,
                        0.0,
                        443.0,
                        450.0,
                        0.0,
                        453.0,
                        460.0,
                        0.0,
                        463.0,
                        470.0,
                        0.0,
                    ),
                (470.0 to 100.0) to
                    at(
                        0.0,
                        7.0,
                        -54.0,
                        10.0,
                        178.2,
                        -43.0,
                        184.2,
                        245.19,
                        0.0,
                        251.19,
                        312.19,
                        0.0,
                        318.19,
                        420.0,
                        0.0,
                        423.0,
                        430.0,
                        0.0,
                        433.0,
                        440.0,
                        0.0,
                        443.0,
                        450.0,
                        0.0,
                        453.0,
                        460.0,
                        0.0,
                        463.0,
                        470.0,
                        0.0,
                    ),
                (470.0 to 321.21) to
                    at(
                        0.0,
                        7.0,
                        -54.0,
                        10.0,
                        17.0,
                        -204.2,
                        20.0,
                        27.0,
                        -54.0,
                        30.0,
                        90.98,
                        -0.02,
                        96.98,
                        308.18,
                        0.0,
                        314.18,
                        375.17,
                        0.0,
                        381.17,
                        440.0,
                        0.0,
                        443.0,
                        450.0,
                        0.0,
                        453.0,
                        460.0,
                        0.0,
                        463.0,
                        470.0,
                        0.0,
                    ),
                (470.0 to 644.59) to
                    at(
                        0.0,
                        7.0,
                        -54.0,
                        10.0,
                        17.0,
                        -204.2,
                        20.0,
                        27.0,
                        -54.0,
                        30.0,
                        37.0,
                        -54.0,
                        40.0,
                        47.0,
                        -204.2,
                        50.0,
                        57.0,
                        -54.0,
                        60.0,
                        118.79,
                        -2.21,
                        124.79,
                        335.99,
                        0.0,
                        341.99,
                        402.98,
                        0.0,
                        408.98,
                        469.98,
                        0.0,
                    ),
                (341.0 to 264.2) to
                    at(
                        0.0,
                        7.0,
                        -54.0,
                        10.0,
                        17.0,
                        -204.2,
                        20.0,
                        80.99,
                        0.0,
                        86.99,
                        147.99,
                        0.0,
                        153.99,
                        291.0,
                        0.0,
                        294.0,
                        301.0,
                        0.0,
                        304.0,
                        311.0,
                        0.0,
                        314.0,
                        321.0,
                        0.0,
                        324.0,
                        331.0,
                        0.0,
                        334.0,
                        341.0,
                        0.0,
                    ),
            )

        /** The width and the height of the place, and of the photo in it: in a strip, and alone. */
        val ROOMS =
            mapOf(
                Extent(390.0, 844.0) to
                    (listOf(61.0, 132.0, 61.0, 132.0) to listOf(118.29, 256.0, 118.29, 256.0)),
                Extent(1280.0, 800.0) to
                    (listOf(211.2, 132.0, 211.2, 132.0) to listOf(288.0, 180.0, 288.0, 180.0)),
                Extent(60.0, 80.0) to (listOf(99.0, 132.0, 99.0, 132.0) to listOf(60.0, 80.0, 60.0, 80.0)),
                Extent(1200.0, 60.0) to (listOf(288.0, 132.0, 288.0, 14.4) to listOf(288.0, 44.0, 288.0, 14.4)),
                Extent(1080.0, 8000.0) to (listOf(44.0, 132.0, 17.82, 132.0) to listOf(44.0, 256.0, 34.56, 256.0)),
                Extent(1.0, 1.0) to (listOf(132.0, 132.0, 132.0, 132.0) to listOf(44.0, 44.0, 1.0, 1.0)),
            )
    }
}
