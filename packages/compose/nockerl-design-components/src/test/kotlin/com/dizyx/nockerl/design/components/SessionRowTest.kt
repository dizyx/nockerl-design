package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Four sessions in a row, each of them 100 wide with nothing between them, and one sees 200 of it. */
class SessionRowTest {
    private val all = List(4) { RowPiece(it * 100, it * 100 + 100) }

    private fun seenFrom(
        from: Int,
        wide: Int = 200,
    ) = RowPiece(from, from + wide)

    @Test
    fun `it says at which edge it is held`() {
        assertNull(all[1].isHeldAt(seenFrom(0)))
        assertNull(all[1].isHeldAt(seenFrom(100)))
        assertEquals(RowEnd.START, all[1].isHeldAt(seenFrom(101)))
        assertEquals(RowEnd.END, all[3].isHeldAt(seenFrom(199)))
    }

    @Test
    fun `mostHeld is forty percent of what one sees, and at least least`() {
        assertEquals(120, mostHeld(seenFrom(0, 300), least = 72))
        assertEquals(80, mostHeld(seenFrom(0, 200), least = 72))
        assertEquals(72, mostHeld(seenFrom(0, 180), least = 72))
        assertEquals(72, mostHeld(seenFrom(0, 120), least = 72))
    }

    @Test
    fun `a held chip gets narrower smoothly at the start edge down to mostHeld, and never jumps`() {
        // Chip is 180 wide at [100, 280], seen is 250 wide so mostHeld = 100.
        val long = RowPiece(100, 280)
        assertEquals(180, long.heldWide(seenFrom(100, 250), least = 72))
        assertEquals(RowPiece(100, 280), long.staysIn(seenFrom(100, 250), least = 72))
        assertEquals(150, long.heldWide(seenFrom(130, 250), least = 72))
        assertEquals(RowPiece(130, 280), long.staysIn(seenFrom(130, 250), least = 72))
        assertEquals(100, long.heldWide(seenFrom(180, 250), least = 72))
        assertEquals(RowPiece(180, 280), long.staysIn(seenFrom(180, 250), least = 72))
        assertEquals(100, long.heldWide(seenFrom(240, 250), least = 72))
        assertEquals(RowPiece(240, 340), long.staysIn(seenFrom(240, 250), least = 72))
    }

    @Test
    fun `a held chip gets narrower smoothly at the end edge down to mostHeld, and never jumps`() {
        // Chip is 180 wide at [300, 480], seen is 250 wide so mostHeld = 100.
        val long = RowPiece(300, 480)
        assertEquals(180, long.heldWide(seenFrom(230, 250), least = 72))
        assertEquals(RowPiece(300, 480), long.staysIn(seenFrom(230, 250), least = 72))
        assertEquals(150, long.heldWide(seenFrom(200, 250), least = 72))
        assertEquals(RowPiece(300, 450), long.staysIn(seenFrom(200, 250), least = 72))
        assertEquals(100, long.heldWide(seenFrom(150, 250), least = 72))
        assertEquals(RowPiece(300, 400), long.staysIn(seenFrom(150, 250), least = 72))
        assertEquals(100, long.heldWide(seenFrom(50, 250), least = 72))
        assertEquals(RowPiece(200, 300), long.staysIn(seenFrom(50, 250), least = 72))
    }

    @Test
    fun `a chip not wider than mostHeld keeps its full width at both edges`() {
        // Seen is 250 wide so mostHeld = 100; chip is 80 wide.
        val small = RowPiece(100, 180)
        assertEquals(80, small.heldWide(seenFrom(140, 250), least = 72))
        assertEquals(RowPiece(140, 220), small.staysIn(seenFrom(140, 250), least = 72))
        assertEquals(80, small.heldWide(seenFrom(250, 250), least = 72))
        assertEquals(RowPiece(250, 330), small.staysIn(seenFrom(250, 250), least = 72))
        val endSmall = RowPiece(300, 380)
        assertEquals(80, endSmall.heldWide(seenFrom(100, 250), least = 72))
        assertEquals(RowPiece(270, 350), endSmall.staysIn(seenFrom(100, 250), least = 72))
        assertEquals(80, endSmall.heldWide(seenFrom(0, 250), least = 72))
        assertEquals(RowPiece(170, 250), endSmall.staysIn(seenFrom(0, 250), least = 72))
    }

    @Test
    fun `one that is wider than what one sees begins at the edge`() {
        val wide = RowPiece(100, 400)
        assertEquals(RowPiece(50, 350), wide.staysIn(seenFrom(50), least = 72))
        assertEquals(RowPiece(150, 400), wide.staysIn(seenFrom(150), least = 72))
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
        assertNull(all[1].isOutOfView(null, seenFrom(0), sign = 28, least = 72))
        assertEquals(RowEnd.END, all[2].isOutOfView(null, seenFrom(0), sign = 28, least = 72))
        assertEquals("only 20 of it", RowEnd.END, all[2].isOutOfView(null, seenFrom(20), sign = 28, least = 72))
        assertNull("30 of it", all[2].isOutOfView(null, seenFrom(30), sign = 28, least = 72))
        assertNull("its sign is still there", all[0].isOutOfView(null, seenFrom(20), sign = 28, least = 72))
        assertEquals("only its name", RowEnd.START, all[0].isOutOfView(null, seenFrom(40), sign = 28, least = 72))
    }

    @Test
    fun `it is out of view, too, when the open one stands in front of it, using the narrowed width`() {
        // Seen is 200 wide so mostHeld = 80. Open chip at [0, 100] held at start from 100 takes [100, 180].
        assertEquals(RowEnd.START, all[1].isOutOfView(all[0], seenFrom(100), sign = 28, least = 72))
        assertNull(all[2].isOutOfView(all[0], seenFrom(100), sign = 28, least = 72))
        assertNull(RowPiece(160, 240).isOutOfView(all[0], seenFrom(100), sign = 28, least = 72))
        assertEquals(RowEnd.START, RowPiece(150, 240).isOutOfView(all[0], seenFrom(100), sign = 28, least = 72))
        // And at the end, open chip at [300, 400] held at end from 100 takes [220, 300].
        assertEquals(RowEnd.END, all[2].isOutOfView(all[3], seenFrom(100), sign = 28, least = 72))
        assertNull(all[1].isOutOfView(all[3], seenFrom(100), sign = 28, least = 72))
        assertNull(RowPiece(190, 260).isOutOfView(all[3], seenFrom(100), sign = 28, least = 72))
        assertEquals(RowEnd.END, RowPiece(195, 260).isOutOfView(all[3], seenFrom(100), sign = 28, least = 72))
    }

    @Test
    fun `the fade width grows with how much stands behind the edge and caps at its full width`() {
        assertEquals(0f, sessionFadeWidth(0f, full = 30f, hasHand = false), 0.001f)
        assertEquals(6f, sessionFadeWidth(6f, full = 30f, hasHand = false), 0.001f)
        assertEquals(30f, sessionFadeWidth(30f, full = 30f, hasHand = false), 0.001f)
        assertEquals(30f, sessionFadeWidth(80f, full = 30f, hasHand = false), 0.001f)
        assertEquals(64f, sessionFadeWidth(20f, full = 64f, hasHand = true), 0.001f)
    }
}
