package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The way of a row to another place, picture by picture. The row is 58 high. */
class RowSlideTest {
    private fun slide(
        from: Float,
        speed: Float = 0f,
        before: RowSlide? = null,
    ) = RowSlide(from, high = 58, speed, before)

    /** Where it is, and how much of its ink it has. */
    private fun RowSlide.goes(
        most: Int = 300,
        stepsBack: Boolean = true,
        scale: Float = 1f,
    ) = pictures({ way.value to ink.value }, most, scale) { goesThere(stepsBack) }

    @Test
    fun `one that passes others steps back until it is nearly there`() {
        val all = slide(from = 300f).goes()
        assertEquals(300f to 1f, all.first())
        assertEquals(0f to 1f, all.last())
        val (passing, arriving) = all.partition { it.first > 29f }
        assertTrue("$passing", passing.zipWithNext { one, next -> next.second <= one.second }.all { it })
        assertTrue("a quarter of its ink, or nearly: ${passing.last()}", passing.last().second in 0.25f..0.4f)
        val ink = arriving.drop(1).map { it.second }
        assertTrue("$ink", ink.zipWithNext { one, next -> next >= one }.all { it })
    }

    @Test
    fun `one that only makes room for others keeps all of its ink`() {
        for (all in listOf(
            slide(from = 58f).goes(),
            slide(from = -82f).goes(),
            slide(from = 300f).goes(stepsBack = false),
        )) {
            assertEquals(setOf(1f), all.map { it.second }.toSet())
            assertEquals(0f, all.last().first, 0f)
        }
    }

    @Test
    fun `when it gets another place in between, it keeps its speed and its ink`() {
        val first = slide(from = 300f)
        val (where, ink) = first.goes(most = 8).last()
        val then = slide(from = where - 300f, speed = -1500f, before = first).goes()
        assertEquals(where - 300f to ink, then.first())
        assertTrue("it goes on for a moment: ${then[1]}", then[1].first < then[0].first - 5f)
        assertEquals(0f to 1f, then.last())
    }

    @Test
    fun `without animations it is there at once, and nobody sees it step back`() {
        val all = slide(from = 300f).goes(scale = 0f)
        assertEquals(setOf(1f), all.map { it.second }.toSet())
        assertEquals(0f, all.last().first, 0f)
    }
}
