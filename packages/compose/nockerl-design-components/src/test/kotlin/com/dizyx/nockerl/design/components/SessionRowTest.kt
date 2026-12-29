package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Four sessions in a row, each of them 100 wide with nothing between them, and one sees 200 of it. */
class SessionRowTest {
    private val all = List(4) { RowPiece(it * 100, it * 100 + 100) }

    private fun seenFrom(from: Int) = RowPiece(from, from + 200)

    @Test
    fun `the open one stands where it belongs, and at the edge when that is out of view`() {
        assertEquals(all[1], all[1].staysIn(seenFrom(0)))
        assertEquals("one has gone on", RowPiece(150, 250), all[1].staysIn(seenFrom(150)))
        assertEquals("he is further on", RowPiece(120, 220), all[3].staysIn(seenFrom(20)))
        assertEquals("exactly at the edge", all[1], all[1].staysIn(seenFrom(100)))
    }

    @Test
    fun `it says at which edge it is held`() {
        assertNull(all[1].isHeldAt(seenFrom(0)))
        assertNull(all[1].isHeldAt(seenFrom(100)))
        assertEquals(RowEnd.START, all[1].isHeldAt(seenFrom(101)))
        assertEquals(RowEnd.END, all[3].isHeldAt(seenFrom(199)))
    }

    @Test
    fun `one that is wider than what one sees begins at the edge`() {
        val wide = RowPiece(100, 400)
        assertEquals(RowPiece(50, 350), wide.staysIn(seenFrom(50)))
        assertEquals(RowPiece(150, 450), wide.staysIn(seenFrom(150)))
        assertNull(wide.isHeldAt(seenFrom(50)))
    }

    @Test
    fun `whoever gets opened comes into view, with something of whoever stands next to it`() {
        assertEquals("nothing has to move", 0, all[0].comesInto(seenFrom(0), beside = 30))
        assertEquals(130, all[2].comesInto(seenFrom(0), beside = 30))
        assertEquals("the last one", 230, all[3].comesInto(seenFrom(0), beside = 30))
        assertEquals(70, all[1].comesInto(seenFrom(200), beside = 30))
        assertEquals("the first one", 0, all[0].comesInto(seenFrom(200), beside = 30))
    }

    @Test
    fun `one that is wider than what one sees comes in with its beginning`() {
        assertEquals(100, RowPiece(100, 400).comesInto(seenFrom(0), beside = 30))
    }

    @Test
    fun `one is out of view when one doesn't see the sign in front of its name`() {
        assertNull(all[1].isOutOfView(null, seenFrom(0), sign = 28))
        assertEquals(RowEnd.END, all[2].isOutOfView(null, seenFrom(0), sign = 28))
        assertEquals("only 20 of it", RowEnd.END, all[2].isOutOfView(null, seenFrom(20), sign = 28))
        assertNull("30 of it", all[2].isOutOfView(null, seenFrom(30), sign = 28))
        assertNull("its sign is still there", all[0].isOutOfView(null, seenFrom(20), sign = 28))
        assertEquals("only its name", RowEnd.START, all[0].isOutOfView(null, seenFrom(40), sign = 28))
    }

    @Test
    fun `it is out of view, too, when the open one stands in front of it`() {
        // The open one is held at the beginning, from 100 to 200, and hides the second one.
        assertEquals(RowEnd.START, all[1].isOutOfView(all[0], seenFrom(100), sign = 28))
        assertNull(all[2].isOutOfView(all[0], seenFrom(100), sign = 28))
        // And at the end, from 200 to 300, it hides the third one.
        assertEquals(RowEnd.END, all[2].isOutOfView(all[3], seenFrom(100), sign = 28))
        assertNull(all[1].isOutOfView(all[3], seenFrom(100), sign = 28))
    }
}
