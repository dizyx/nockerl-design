package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.roundToInt

/** Where each card of a page with widgets stands. The web has the same list of cases. */
class WidgetGridPlacesTest {
    /** So that a page can be written as a word. Somebody has made the ones with a small letter larger, apart from the squares. */
    private fun shapes(page: String): List<GridTakes> = page.map(LETTERS::getValue)

    @Test
    fun `as many stand beside each other as have room`() {
        fun room(
            wide: Int,
            many: Int,
            gap: Int,
            side: Number,
        ) {
            val room = gridRoom(wide.toFloat())
            val its = listOf(room.many, room.gap, (room.side * 100).roundToInt() / 100.0)
            assertEquals("$wide wide", listOf(many, gap.toFloat(), side.toDouble()), its)
        }
        room(0, 1, 12, 0)
        room(200, 1, 12, 200)
        room(251, 1, 12, 251)
        room(252, 2, 12, 120)
        room(296, 2, 12, 142)
        room(387, 2, 12, 187.5)
        // The page of the picture on a phone that is 443 wide.
        room(418, 2, 12, 203)
        room(559, 2, 12, 273.5)
        room(560, 2, 16, 272)
        room(631, 2, 16, 307.5)
        room(632, 3, 16, 200)
        room(768, 3, 16, 245.33)
        room(847, 3, 16, 271.67)
        room(848, 4, 16, 200)
        room(1064, 5, 16, 200)
        room(1376, 6, 16, 216)
        room(3440, 16, 16, 200)
        // As many as that at most.
        room(5104, 16, 16, 304)
        for (many in 3..16) {
            val both = listOf(wideFor(many) - 1, wideFor(many)).map { gridRoom(it).many }
            assertEquals("from 200 for each one on, there is one more", listOf(many - 1, many), both)
        }
    }

    @Test
    fun `each one goes to the first place that has room for it`() {
        fun places(
            page: String,
            many: Int,
            places: String,
            rows: Int,
        ) {
            val its = placesIn(shapes(page), many).joinToString { "${it.across} ${it.down}" }
            assertEquals("$page with $many beside each other", places, its)
            assertEquals("the rows of $page with $many beside each other", rows, rowsFor(shapes(page), many))
        }
        places("", 2, "", 0)
        places("s", 2, "0 0", 1)
        places("T", 2, "0 0", 2)
        places("ss", 2, "0 0, 1 0", 1)
        places("sss", 2, "0 0, 1 0, 0 1", 2)
        places("sTs", 2, "0 0, 1 0, 0 1", 2)
        // A square goes up beside a tall one, and the next one stands below that.
        places("Tsss", 2, "0 0, 1 0, 1 1, 0 2", 3)
        places("TT", 2, "0 0, 1 0", 2)
        places("ssT", 2, "0 0, 1 0, 0 1", 3)
        // The tall one at the end leaves a place free beside it, and that is the end of the page.
        places("ssTs", 2, "0 0, 1 0, 0 1, 1 1", 3)
        places("TsTs", 2, "0 0, 1 0, 1 1, 0 2", 3)
        places("sTsTs", 3, "0 0, 1 0, 2 0, 0 1, 2 1", 3)
        places("sTssTs", 4, "0 0, 1 0, 2 0, 3 0, 0 1, 2 1", 3)
        // The page of the picture, 1440 wide.
        places("sTsssTssTs", 4, "0 0, 1 0, 2 0, 3 0, 0 1, 2 1, 3 1, 0 2, 1 2, 3 2", 4)
        places("TTT", 1, "0 0, 0 2, 0 4", 6)
        places("sTs", 1, "0 0, 0 1, 0 3", 4)
        places("ssss", 6, "0 0, 1 0, 2 0, 3 0", 1)
        places("W", 2, "0 0", 1)
        places("L", 2, "0 0", 2)
        places("sWs", 3, "0 0, 1 0, 0 1", 2)
        // A wide one has no room beside a square, and the next square goes up into the free place. At the end, that
        // place stays free.
        places("sWs", 2, "0 0, 0 1, 1 0", 2)
        places("sW", 2, "0 0, 0 1", 2)
        places("ssWs", 3, "0 0, 1 0, 0 1, 2 0", 2)
        places("TWss", 2, "0 0, 0 2, 1 0, 1 1", 3)
        places("TWT", 2, "0 0, 0 2, 1 0", 3)
        places("WWs", 3, "0 0, 0 1, 2 0", 2)
        places("WWT", 3, "0 0, 0 1, 2 0", 2)
        places("sLss", 2, "0 0, 0 1, 1 0, 0 3", 4)
        places("sLss", 3, "0 0, 1 0, 0 1, 0 2", 3)
        places("TLsW", 4, "0 0, 1 0, 3 0, 0 2", 3)
        places("sLWsTs", 4, "0 0, 1 0, 0 2, 3 0, 3 1, 0 1", 3)
        // Where only one stands beside each other, a wide one is a square, and a large one is a tall one.
        places("sWTLs", 1, "0 0, 0 1, 0 2, 0 4, 0 6", 7)
        // One that somebody has made larger keeps its row, and whoever stood beside it goes behind it.
        places("sssls", 2, "0 0, 1 0, 0 3, 0 1, 1 3", 4)
        places("sslss", 2, "0 0, 1 0, 0 1, 0 3, 1 3", 4)
        places("ls", 2, "0 0, 0 2", 3)
        places("sl", 2, "0 2, 0 0", 3)
        // It had gone up beside the first one, so it is in that row now.
        places("sWl", 2, "0 2, 0 3, 0 0", 4)
        // Beside a tall one that begins higher up it has no room, so it stands below that one.
        places("sTlss", 2, "0 0, 1 0, 0 2, 0 1, 0 4", 5)
        // At the end of a row, it grows toward the beginning.
        places("ssslss", 4, "0 0, 1 0, 0 1, 2 0, 1 1, 0 2", 3)
        places("swss", 3, "0 0, 1 0, 0 1, 1 1", 2)
        places("ssw", 3, "0 0, 0 1, 1 0", 2)
        // Two of them never move each other.
        places("lls", 4, "0 0, 2 0, 0 2", 3)
        places("llss", 3, "0 0, 1 2, 2 0, 2 1", 4)
        places("ww", 2, "0 0, 0 1", 2)
        // Higher only: the one below it goes on, and so does everybody behind it.
        places("stss", 2, "0 0, 1 0, 0 1, 0 2", 3)
        places("sgss", 2, "0 2, 0 0, 1 2, 0 3", 4)
        places("sls", 1, "0 0, 0 1, 0 3", 4)
        places("sws", 1, "0 0, 0 1, 0 2", 3)
    }

    @Test
    fun `the larger of two shapes keeps the larger side of each`() {
        val cases =
            listOf(
                Triple(SQUARE, TALL, TALL),
                Triple(SQUARE, WIDE, WIDE),
                Triple(SQUARE, LARGE, LARGE),
                Triple(TALL, TALL, TALL),
                Triple(TALL, WIDE, LARGE),
                Triple(WIDE, TALL, LARGE),
                Triple(WIDE, LARGE, LARGE),
                Triple(LARGE, WIDE, LARGE),
            )
        for ((one, other, both) in cases) {
            assertEquals("$one and $other", listOf(both, both), listOf(largerOf(one, other), largerOf(other, one)))
        }
    }

    @Test
    fun `the order that one sees`() {
        fun seen(
            page: String,
            many: Int,
            order: String,
        ) = assertEquals(page, order, seenOrder(placesIn(shapes(page), many)).joinToString(" "))
        seen("", 2, "")
        seen("sTs", 2, "0 1 2")
        seen("sWs", 3, "0 1 2")
        // The last one has gone up beside the first one.
        seen("sWs", 2, "0 2 1")
        seen("ssWs", 3, "0 1 3 2")
        seen("TWss", 2, "0 2 3 1")
        seen("sLss", 2, "0 2 1 3")
        seen("sLWsTs", 4, "0 1 3 5 4 2")
        seen("sWs", 1, "0 1 2")
        // The large one was the second one, and has gone in front of the first one.
        seen("sls", 2, "1 0 2")
        seen("ssslss", 4, "0 1 3 2 4 5")
    }

    @Test
    fun `on a page of squares and tall ones there is no hole, and the list is in the order that one sees`() {
        for (size in 1..40) {
            for (many in 1..6) {
                val page = pageOf(size, many, "Tss")
                val places = placesIn(page, many)
                val taken = fieldsOf(page, places, many).toSet()
                val holes = taken.filter { (across, down) -> down > 0 && GridPlace(across, down - 1) !in taken }
                assertEquals("$size with $many beside each other", emptyList<GridPlace>(), holes)
                assertEquals(page.indices.toList(), seenOrder(places))
            }
        }
    }

    @Test
    fun `nobody stands on somebody else or beyond the edge, and nobody would have had room farther ahead`() {
        for (size in 1..24) {
            for (many in 1..6) {
                val page = pageOf(size, many, "sTWsLs")
                val taken = mutableSetOf<GridPlace>()
                for ((i, place) in placesIn(page, many).withIndex()) {
                    val said = "$size with $many beside each other, number $i"
                    val span = spanOf(page[i].shape, many)

                    fun hasRoom(at: GridPlace) = fieldsOf(at, span).all { it.across < many && it !in taken }
                    val ahead = (0 until place.down * many + place.across).map { GridPlace(it % many, it / many) }
                    assertTrue(said, hasRoom(place))
                    assertEquals(said, emptyList<GridPlace>(), ahead.filter(::hasRoom))
                    taken += fieldsOf(place, span)
                }
            }
        }
    }

    @Test
    fun `one that is larger now stands in the row in which it was, or below that, and never on somebody else`() {
        for (size in 1..30) {
            for (many in 1..6) {
                val page = pageOf(size, many, "slTswsLgst")
                val places = placesIn(page, many)
                val taken = fieldsOf(page, places, many)
                assertEquals("$size with $many beside each other", taken.distinct(), taken)
                assertTrue(taken.all { it.across in 0 until many })
                for ((i, one) in page.withIndex()) {
                    val small = GridTakes(one.small ?: continue)
                    val before = page.take(i).map { GridTakes(it.small ?: it.shape) }
                    assertTrue(places[i].down >= placesIn(before + small, many)[i].down)
                }
            }
        }
    }

    @Test
    fun `placesAmong finds every place a card can stand among the others`() {
        val cases =
            listOf(
                listOf("", "s", 2, "0 0"),
                listOf("sss", "s", 2, "0 0, 1 0, 0 1, 1 1"),
                listOf("Tss", "s", 2, "0 0, 1 0, 1 1, 0 2"),
                listOf("sss", "T", 2, "0 0, 1 0, 0 1, 1 1"),
                listOf("sss", "W", 2, "0 0, 0 1, 0 1, 0 2"),
                listOf("ssss", "L", 4, "0 0, 1 0, 2 0, 0 1, 0 1"),
                listOf("WW", "s", 3, "0 0, 2 0, 2 0"),
                listOf("WW", "L", 1, "0 0, 0 1, 0 2"),
                listOf("sss", "l", 2, "0 0, 0 0, 0 1, 0 1"),
                listOf("l", "s", 2, "0 2, 0 2"),
                listOf("sl", "s", 2, "0 0, 1 0, 1 2"),
            )
        for (case in cases) {
            val others = case[0] as String
            val its = case[1] as String
            val many = case[2] as Int
            val expected = case[3] as String
            val all = placesAmong(shapes(others), LETTERS.getValue(its.single()), many)
            assertEquals("$its among $others ($many)", expected, all.joinToString { "${it.across} ${it.down}" })
            all.forEachIndexed { i, place ->
                val placed = placesIn(shapes(others.take(i) + its + others.drop(i)), many)[i]
                assertEquals(place, placed)
            }
        }
    }

    @Test
    fun `closestAmong picks the closest place and breaks ties by staying nearest to now`() {
        data class Case(
            val others: String,
            val its: Char,
            val many: Int,
            val across: Double,
            val down: Double,
            val now: Int,
            val to: Int,
        )
        val cases =
            listOf(
                Case("", 's', 2, 1.8, 3.0, 0, 0),
                Case("sss", 's', 2, 0.0, 0.0, 0, 0),
                Case("sss", 's', 2, 0.4, 0.1, 0, 0),
                Case("sss", 's', 2, 0.6, 0.1, 0, 1),
                Case("sss", 's', 2, 0.1, 0.6, 0, 2),
                Case("sss", 's', 2, 1.2, 1.4, 0, 3),
                Case("sss", 's', 2, 0.2, 9.0, 0, 2),
                Case("sss", 's', 2, 5.0, -3.0, 0, 1),
                Case("Tss", 's', 2, 1.0, 1.0, 0, 2),
                Case("Tss", 's', 2, 0.0, 0.9, 0, 0),
                Case("Tss", 's', 2, 0.0, 1.2, 0, 3),
                Case("sTsTs", 's', 3, 2.1, 1.1, 0, 4),
                Case("sTsTs", 's', 3, 0.9, 1.9, 0, 5),
                Case("sss", 'W', 2, 0.0, 0.8, 0, 1),
                Case("sss", 'W', 2, 0.0, 0.8, 3, 2),
                Case("WW", 's', 3, 1.7, 0.9, 2, 2),
                Case("WW", 's', 3, 1.7, 0.9, 0, 1),
                Case("ssss", 'L', 4, 1.6, 0.3, 0, 2),
                Case("ssss", 'L', 4, 0.4, 0.8, 0, 3),
                Case("ssss", 'l', 2, 0.0, 0.7, 1, 2),
                Case("ssss", 'l', 2, 0.3, 1.8, 0, 4),
            )
        for (c in cases) {
            val places = placesAmong(shapes(c.others), LETTERS.getValue(c.its), c.many)
            assertEquals("$c", c.to, closestAmong(places, c.across, c.down, c.now))
        }
    }

    @Test
    fun `stepAmong moves across, up, down, first and last without stopping on duplicate places`() {
        data class Case(
            val others: String,
            val its: Char,
            val many: Int,
            val now: Int,
            val step: GridStep,
            val to: Int,
        )
        val cases =
            listOf(
                Case("sss", 's', 2, 0, GridStep.ON, 1),
                Case("sss", 's', 2, 1, GridStep.ON, 2),
                Case("sss", 's', 2, 3, GridStep.ON, 3),
                Case("sss", 's', 2, 1, GridStep.BACK, 0),
                Case("sss", 's', 2, 0, GridStep.BACK, 0),
                Case("sss", 's', 2, 1, GridStep.LAST, 3),
                Case("sss", 's', 2, 2, GridStep.FIRST, 0),
                Case("sss", 's', 2, 0, GridStep.DOWN, 2),
                Case("sss", 's', 2, 1, GridStep.DOWN, 3),
                Case("sss", 's', 2, 3, GridStep.UP, 1),
                Case("sss", 's', 2, 1, GridStep.UP, 1),
                Case("sss", 's', 2, 2, GridStep.DOWN, 2),
                Case("ss", 's', 2, 1, GridStep.DOWN, 2),
                Case("Tsss", 's', 2, 3, GridStep.UP, 0),
                Case("Tsss", 's', 2, 0, GridStep.DOWN, 3),
                Case("Tsss", 's', 2, 2, GridStep.UP, 1),
                Case("Tsss", 's', 2, 2, GridStep.DOWN, 4),
                Case("", 's', 2, 0, GridStep.ON, 0),
                Case("", 's', 2, 0, GridStep.DOWN, 0),
                Case("sss", 'W', 2, 0, GridStep.ON, 1),
                Case("sss", 'W', 2, 1, GridStep.ON, 3),
                Case("sss", 'W', 2, 3, GridStep.BACK, 2),
                Case("sss", 'W', 2, 3, GridStep.UP, 2),
                Case("sss", 'W', 2, 0, GridStep.LAST, 3),
                Case("WW", 's', 3, 0, GridStep.ON, 1),
                Case("WW", 's', 3, 1, GridStep.ON, 1),
                Case("WW", 's', 3, 2, GridStep.BACK, 0),
                Case("WW", 's', 3, 0, GridStep.DOWN, 0),
                Case("ssss", 'L', 4, 2, GridStep.ON, 3),
                Case("ssss", 'L', 4, 1, GridStep.DOWN, 3),
                Case("ssss", 'L', 4, 4, GridStep.UP, 0),
            )
        for (c in cases) {
            val places = placesAmong(shapes(c.others), LETTERS.getValue(c.its), c.many)
            assertEquals("$c", c.to, stepAmong(places, c.now, c.step))
        }
    }

    @Test
    fun `orderAfter places a moved widget right behind the one before it while keeping hidden ones in place`() {
        data class Case(
            val all: String,
            val shown: String,
            val id: String,
            val to: Int,
            val after: String,
        )
        val cases =
            listOf(
                Case("abcd", "abcd", "a", 2, "bcad"),
                Case("abcd", "abcd", "a", 3, "bcda"),
                Case("abcd", "abcd", "d", 0, "dabc"),
                Case("abcd", "abcd", "c", 1, "acbd"),
                Case("aXbYcZ", "abc", "a", 1, "XbaYcZ"),
                Case("aXbYcZ", "abc", "a", 2, "XbYcaZ"),
                Case("aXbYcZ", "abc", "c", 1, "acXbYZ"),
                Case("XaYbZ", "ab", "b", 0, "XbaYZ"),
                Case("XYabZ", "ab", "b", 0, "XYbaZ"),
                Case("abcd", "abcd", "b", 1, "abcd"),
                Case("aXbYc", "abc", "b", 1, "aXbYc"),
                Case("aXY", "a", "a", 0, "aXY"),
                Case("aXb", "ab", "X", 0, "aXb"),
                Case("ab", "ab", "q", 0, "ab"),
            )
        for (c in cases) {
            val before = c.all.map { "$it" }
            val result = orderAfter(before, c.shown.map { "$it" }, c.id, c.to)
            assertEquals("$c", c.after, result.joinToString(""))
            if (c.all == c.after) assertSame(before, result) else assertNotSame(before, result)
        }
    }

    /** The numbers from 0 up to [size], always the same ones and in no order, so that no two pages are alike. */
    private fun pageOf(
        size: Int,
        from: Int,
        letters: String,
    ) = List(size) { i -> LETTERS.getValue(letters[((i + 1) * 7919 + from * 104729) % 101 % letters.length]) }

    private fun fieldsOf(
        page: List<GridTakes>,
        places: List<GridPlace>,
        many: Int,
    ) = page.zip(places).flatMap { (one, place) -> fieldsOf(place, spanOf(one.shape, many)) }

    private fun fieldsOf(
        place: GridPlace,
        span: GridSpan,
    ) = (0 until span.down).flatMap { y ->
        (0 until span.across).map { x -> GridPlace(place.across + x, place.down + y) }
    }

    private companion object {
        val LETTERS =
            mapOf(
                's' to GridTakes(SQUARE),
                'T' to GridTakes(TALL),
                'W' to GridTakes(WIDE),
                'L' to GridTakes(LARGE),
                't' to GridTakes(TALL, small = SQUARE),
                'w' to GridTakes(WIDE, small = SQUARE),
                'l' to GridTakes(LARGE, small = SQUARE),
                'g' to GridTakes(LARGE, small = TALL),
            )
    }
}
