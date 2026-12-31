package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import org.junit.Assert.assertEquals
import org.junit.Test

/** Where a menu goes. The room is a closed Fold: 443 wide, with 36 for the bar at the top and 24 for the one at the bottom. */
class MenuPlaceTest {
    private val room = IntRect(0, 36, 443, 946)
    private val gaps = MenuGaps(gap = 6, edge = 8, least = 160)
    private val menu = IntSize(264, 300)

    private fun place(
        left: Int,
        top: Int,
        menu: IntSize = this.menu,
        room: IntRect = this.room,
        isMirrored: Boolean = false,
        stays: Boolean? = null,
    ) = menuPlace(IntRect(left, top, left + 40, top + 40), menu, room, gaps, isMirrored, stays)

    @Test
    fun `it stands below its button and begins where the button begins`() {
        val it = place(20, 100)
        assertEquals(listOf(20, 146, 792), listOf(it.left, it.top, it.high))
        assertEquals(false to false, it.isAbove to it.isAtRight)
    }

    @Test
    fun `at the right edge both end at the same place`() {
        val it = place(395, 100)
        assertEquals(395 + 40 - 264, it.left)
        assertEquals(true, it.isAtRight)
        assertEquals(1f to 0f, it.corner.pivotFractionX to it.corner.pivotFractionY)
    }

    @Test
    fun `in the middle it is moved into the room when neither edge fits`() {
        val wide = IntSize(420, 300)
        assertEquals(8, place(200, 100, wide).left)
        // Wider than the room: its first edge counts.
        assertEquals(8, place(200, 100, IntSize(500, 300)).left)
    }

    @Test
    fun `it goes above its button when there is more room, and grows upwards`() {
        val it = place(20, 880)
        assertEquals(listOf(20, 880 - 6 - 300, true), listOf(it.left, it.top, it.isAbove))
        assertEquals(0f to 1f, it.corner.pivotFractionX to it.corner.pivotFractionY)
    }

    @Test
    fun `it stays below as long as it fits there, or when there is no more room above`() {
        assertEquals(false, place(20, 590).isAbove)
        assertEquals(true, place(20, 600).isAbove)
        val high = place(20, 400, IntSize(264, 2_000))
        assertEquals(listOf(false, 446, 938 - 446), listOf(high.isAbove, high.top, high.high))
    }

    @Test
    fun `it stays on its side when it gets higher`() {
        val before = place(20, 590)
        val after = place(20, 590, IntSize(264, 420), stays = before.isAbove)
        assertEquals(listOf(before.top, before.high, false), listOf(after.top, after.high, after.isAbove))
        val above = place(20, 700, IntSize(264, 500), stays = true)
        assertEquals(700 - 6, above.top + 500)
    }

    @Test
    fun `when its button moves to the lower edge, it changes over and does not lie on it`() {
        val it = place(20, 880, stays = false)
        assertEquals(listOf(true, 880 - 6 - 300), listOf(it.isAbove, it.top))
        assertEquals("the same at the upper edge", 60 + 40 + 6, place(20, 60, stays = true).top)
        // With so much room below it stays, and scrolls.
        assertEquals(false, place(20, 730, stays = false).isAbove)
    }

    @Test
    fun `with hardly any room beside the button it takes all of it, and lies over the button`() {
        val low = IntRect(0, 0, 443, 300)
        val it = place(20, 130, IntSize(264, 400), low)
        assertEquals(listOf(8, 284), listOf(it.top, it.high))
        // A short one fits beside it, so it does not have to.
        assertEquals(176, place(20, 130, IntSize(264, 100), low).top)
    }

    @Test
    fun `a button that is outside of the room`() {
        assertEquals(44, place(20, -200).top)
        assertEquals(938 - 300, place(20, 1_200).top)
    }

    @Test
    fun `from right to left it begins at the right edge of its button`() {
        assertEquals(395 + 40 - 264, place(395, 100, isMirrored = true).left)
        assertEquals(20, place(20, 100, isMirrored = true).left)
    }

    @Test
    fun `a finger covers as much as a button of 48`() {
        val message = IntRect(12, 200, 431, 700)
        assertEquals(IntRect(88, 276, 136, 324), fingerPlace(message, Offset(100f, 100f), reach = 24, room))
    }

    @Test
    fun `without a finger it is the first corner that one sees`() {
        val reach = 24
        assertEquals(IntRect(12, 200, 60, 248), fingerPlace(IntRect(12, 200, 431, 700), null, reach, room))
        assertEquals(IntRect(383, 200, 431, 248), fingerPlace(IntRect(12, 200, 431, 700), null, reach, room, true))
        // The message is higher than the screen, and it begins above it.
        assertEquals(IntRect(12, 36, 60, 84), fingerPlace(IntRect(12, -900, 431, 2_000), null, reach, room))
        assertEquals(IntRect(12, 200, 42, 220), fingerPlace(IntRect(12, 200, 42, 220), null, reach, room))
    }

    @Test
    fun `letters lead to the entry that begins with them`() {
        val typed = TypedLetters()
        val names = listOf("Rename", null, "Open the project", "Delete", "Run", "ordered list")
        assertEquals(2, typed.add("o", names, from = 0, now = 0))
        assertEquals("the word goes on", 5, typed.add("r", names, from = 2, now = 200))
        assertEquals("after a pause it begins anew", 0, typed.add("r", names, from = 5, now = 1_000))
        assertEquals("the same letter goes on to the next", 4, typed.add("r", names, from = 0, now = 1_100))
        assertEquals("and around", 0, typed.add("R", names, from = 4, now = 1_200))
        assertEquals("nobody can choose that one", -1, TypedLetters().add("x", names, from = 0, now = 0))
    }

    @Test
    fun `a space belongs to a word that somebody types, and to nothing else`() {
        val typed = TypedLetters()
        assertEquals(false, typed.goOn(0))
        typed.add("o", listOf("Open"), 0, 0)
        assertEquals(true, typed.goOn(500))
        assertEquals(false, typed.goOn(700))
    }
}
