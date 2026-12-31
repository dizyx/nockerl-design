package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** Where the page of a filter goes, and when the pill falls off it. The tables are the ones of the web. */
class FilterPageTest {
    @Test
    fun `something new begins at the top, and without a filter the page is where it was before`() =
        go(
            Step(ALL, at = 0),
            Step(CODE, at = 700, goes = 0),
            Step(WEB, at = 90, goes = 0),
            Step(ALL, at = 40, goes = 700),
            Step(WEB, at = 300, goes = 0),
            Step(ALL, at = 0, goes = 300),
        )

    @Test
    fun `whoever has only tried something comes back to where he was`() {
        go(
            Step(ALL, at = 700),
            Step(ALL, tried = CODE, at = 700, goes = 0),
            Step(ALL, tried = WEB, at = 10, goes = 0),
            Step(ALL, at = 0, goes = 700),
        )
        // And whoever keeps it, too, as soon as nothing is chosen any more.
        go(
            Step(ALL, at = 700),
            Step(ALL, tried = CODE, at = 700, goes = 0),
            Step(CODE, at = 0, goes = 0),
            Step(CODE, tried = WEB, at = 50, goes = 0),
            Step(CODE, at = 0, goes = 50),
            Step(ALL, at = 60, goes = 700),
        )
    }

    @Test
    fun `nothing happens when it stays the same, or when a page begins with a filter`() =
        go(Step(CODE, at = 0), Step(CODE, at = 200), Step(ALL, at = 200, goes = 200))

    @Test
    fun `down it goes and up it comes back`() {
        val falls = PillFalls()

        fun scrolled(vararg by: Int) = by.map { falls.by(it.toDouble()) }
        assertEquals(listOf(null, null, true), scrolled(4, 4, 3))
        // Another direction counts from the beginning.
        assertEquals(listOf(null, null, false), scrolled(-3, -2, -2))
        assertEquals(listOf(false, true, false), scrolled(-64, 20, -53))
        assertEquals("a finger that only goes to the side", listOf(null, null, true), scrolled(6, 0, 5))
    }

    private class Step(
        val value: NockerlFilterValue,
        val tried: NockerlFilterValue? = null,
        val at: Int,
        val goes: Int? = null,
    )

    private fun go(vararg steps: Step) {
        val places = PagePlaces()
        val goes = steps.map { places.goesTo(it.value, it.tried, PagePlace(offset = it.at))?.offset }
        assertEquals(steps.map { it.goes }, goes)
    }

    private companion object {
        val ALL = NockerlFilterValue()
        val CODE = NockerlFilterValue("code")
        val WEB = NockerlFilterValue("web")
    }
}
