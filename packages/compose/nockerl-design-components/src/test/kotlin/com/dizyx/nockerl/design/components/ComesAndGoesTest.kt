package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/** Who is in a row while somebody comes or goes, and where everybody stands meanwhile. */
class ComesAndGoesTest {
    private fun stays(
        before: String,
        now: String,
    ) = keepsGone(before.toList(), now.toList()) { "$it" }.joinToString("")

    @Test
    fun `whoever goes stays behind the one who stood before him`() {
        assertEquals("in the middle", "abc", stays(before = "abc", now = "ac"))
        assertEquals("the first ones", "abc", stays(before = "abc", now = "c"))
        assertEquals("the last ones", "abc", stays(before = "abc", now = "a"))
        assertEquals("all of them", "abc", stays(before = "abc", now = ""))
        assertEquals("another one comes to the same place", "abxc", stays(before = "abc", now = "axc"))
        assertEquals("meanwhile the others changed their places", "dabc", stays(before = "abcd", now = "da"))
    }

    @Test
    fun `the entries of the beginning are there, one that comes grows, and one that goes stays for a while`() {
        val row = ComesAndGoes(listOf("a", "b")) { it }
        assertEquals(listOf(1f, 1f), row.seen.map { it.part })
        assertFalse(row.isMoving)
        row.want(listOf("b", "c"))
        assertEquals(listOf("a" to 0f, "b" to 1f, "c" to 1f), row.seen.map { it.id to it.goal })
        assertEquals(listOf(1f, 1f, 0f), row.seen.map { it.part })
        assertTrue(row.isMoving)
        for (entry in row.seen) row.forget(entry)
        assertEquals("nobody else is forgotten", listOf("b", "c"), row.seen.map { it.id })
    }

    @Test
    fun `one that has gone is never whole again, and one that comes is not whole yet`() {
        val row = ComesAndGoes(listOf("a"), most = 1) { it }
        val a = row.seen.single()
        assertTrue(a.isWhole)
        a.isWanted = false
        assertFalse("in the last picture before the row forgets it, too", a.isWhole)
        val new = RowEntry("b", "b", part = 0f)
        assertFalse(new.isWhole)
    }

    @Test
    fun `when many come and go at once, they are simply there or gone`() {
        val row = ComesAndGoes(listOf("a", "b", "c"), most = 3) { it }
        row.want(listOf("a", "x"))
        assertEquals("three of them move", listOf("a", "b", "c", "x"), row.seen.map { it.id })
        assertTrue(row.isMoving)
        row.want(listOf("p", "q", "r", "x"))
        assertEquals(listOf("p", "q", "r", "x"), row.seen.map { it.id })
        assertEquals("whoever was coming still comes", listOf(1f, 1f, 1f, 0f), row.seen.map { it.part })
    }

    @Test
    fun `whoever is wanted again is still the same one, and one that comes later is not`() {
        val row = ComesAndGoes(listOf("a", "b")) { it.take(1) }
        val a = row.seen.first()
        row.want(listOf("b"))
        row.want(listOf("a, and more", "b"))
        assertSame(a, row.seen.first())
        assertEquals("a, and more" to true, a.item to a.isWanted)
        row.want(listOf("b"))
        row.forget(a)
        row.want(listOf("a", "b"))
        assertNotSame(a, row.seen.first())
    }

    @Test
    fun `one who has half of his room lets the others come closer, with the gap behind him`() {
        val all = inARow(listOf(100, 60, 40), listOf(1f, 1f, 1f), gap = 8)
        assertEquals(listOf(RowPiece(0, 100), RowPiece(108, 168), RowPiece(176, 216)), all.places)
        assertEquals(216, all.long)
        val half = inARow(listOf(100, 60, 40), listOf(1f, 0.5f, 1f), gap = 8)
        assertEquals("34 of 68", listOf(RowPiece(0, 100), RowPiece(108, 134), RowPiece(142, 182)), half.places)
        val gone = inARow(listOf(100, 60, 40), listOf(1f, 0f, 1f), gap = 8)
        assertEquals("as if he wasn't there", inARow(listOf(100, 40), listOf(1f, 1f), gap = 8).long, gone.long)
        assertEquals(RowPiece(108, 148), gone.places.last())
    }

    @Test
    fun `the row is never shorter than nothing`() {
        assertEquals(RowOfPieces(emptyList(), 0), inARow(emptyList(), emptyList(), gap = 8))
        assertEquals("the last one is nearly gone", 0, inARow(listOf(100), listOf(0.01f), gap = 8).long)
    }
}
