package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** How many rows of a list have room in a card. The web has the same list of cases. */
class CardRoomTest {
    /** What is left for a list in a square card and in a tall one, on a phone with two of them beside each other. */
    private val square = 111f
    private val tall = 328f
    private val wide = 171f

    /** So many rows of the same height. A line of words is 20 high, with a small one below it 36, and each has 4 around it. */
    private fun of(
        many: Int,
        high: Number,
    ) = List(many) { high.toFloat() }

    private fun check(
        what: String,
        rows: List<Float>,
        high: Float,
        shown: Int,
        isFew: Boolean = false,
        wide: Float = this.wide,
        hasMore: Boolean = false,
    ) = assertEquals(what, CardRoom(shown, isFew), CardRoom.of(rows, 20f, high, wide, hasMore))

    @Test
    fun `as many as have room are there`() {
        check("nothing", emptyList(), square, 0)
        check("three in a square", of(3, 26), square, 3)
        check("one in a square stands in its middle", of(1, 26), square, 1)
        check("three of two lines are too high for a square: two, and how many more", of(3, 40), square, 2)
        check("six of two lines share a tall card", of(6, 40), tall, 6)
        check("two hundred: as many as have room, and one line", of(200, 40), tall, 7)
        check("they do not have to be equally high", listOf(40f, 24f, 58f, 24f, 40f), square, 2)
        check("exactly as high as the room", of(3, 37), square, 3)
        check("half a dp more", of(3, 37.1), square, 3)
        check("one dp more", of(3, 37.4), square, 2)
        check("one is there in any case", of(3, 58), 40f, 1, wide = 110f)
        check("a page of its own is as high as all of them", of(40, 40), 1604f, 40, wide = 600f)
    }

    @Test
    fun `only a few begin at the top of a tall card`() {
        check("four of them", of(4, 40), tall, 4, isFew = true)
        check("one alone, too", of(1, 24), tall, 1, isFew = true)
        check("five share it", of(5, 24), tall, 5)
        check("four high ones fill it", of(4, 70), tall, 4)
    }

    @Test
    fun `there are more than these, and the line needs its room, too`() {
        check("one row less", of(4, 26), square, 3, hasMore = true)
        check("and it has it", of(3, 26), square, 3, hasMore = true)
        check("three and the line begin at the top of a tall card", of(3, 40), tall, 3, isFew = true, hasMore = true)
        check("four and the line share it", of(4, 40), tall, 4, hasMore = true)
        check("none, only the line", emptyList(), square, 0, hasMore = true)
    }

    @Test
    fun `what is free is between them, and half of that above the first and below the last one`() {
        assertEquals(listOf(5f, 35f, 65f), RowPlaces.sharing(listOf(20f, 20f), 70f))
        assertEquals("one that is too high begins at the top", listOf(0f, 90f), RowPlaces.sharing(listOf(90f), 70f))
        assertEquals("nothing", listOf(35f), RowPlaces.sharing(emptyList(), 70f))
        assertEquals("only a few", listOf(4f, 42f, 100f), RowPlaces.fromTheTop(listOf(20f, 40f), 4f, 18f))
    }

    @Test
    fun `the rows of a table are equally high, and one that needs more has it`() {
        assertEquals(listOf(0f, 30f, 60f, 90f), RowPlaces.equal(listOf(24f, 24f, 24f), 90f))
        assertEquals(listOf(0f, 20f, 70f, 90f), RowPlaces.equal(listOf(16f, 50f, 16f), 90f))
        assertEquals("nothing is free", listOf(0f, 24f, 74f), RowPlaces.equal(listOf(24f, 50f), 60f))
    }

    @Test
    fun `mountains grow with their row, and each one only as far as it may`() {
        fun growing(
            room: Float,
            vararg most: Float,
        ) = RowPlaces.growing(List(most.size) { 36f }, room, most.toList())
        assertEquals("all of it is theirs", listOf(0f, 50f, 100f), growing(100f, 76f, 76f))
        assertEquals("and no more than they want", listOf(0f, 76f, 152f), growing(300f, 76f, 76f))
        assertEquals("the line below them never grows", listOf(0f, 64f, 100f), growing(100f, 76f, 36f))
        assertEquals("what one does not want is for the other one", listOf(0f, 40f, 130f), growing(130f, 40f, 96f))
        assertEquals("nothing is free", listOf(0f, 36f, 72f), growing(50f, 76f, 76f))
    }
}
