package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import org.junit.Assert.assertEquals
import org.junit.Test

/** Where an arrow of the keyboard goes in the open filter. The tables are the ones of the web. */
class FilterKeysTest {
    @Test
    fun `the arrows go to whoever is nearest there`() {
        // 0 1 2
        // 3 4
        val two = at(0 to 0, 1 to 0, 2 to 0, 0 to 1, 1 to 1)
        assertEquals(listOf(0, 2, null, 4, 0, 4), two.goes(1, ALL))
        assertEquals(listOf(1, 3, null, 4, 0, 4), two.goes(2, ALL))
        assertEquals(listOf(2, 4, 0, null, 0, 4), two.goes(3, ALL))
    }

    @Test
    fun `from group to group they go on beside each other, although all of one group come first`() {
        // 0 1   4 5
        // 2 3   6
        val groups = at(0 to 0, 1 to 0, 0 to 1, 1 to 1, 4 to 0, 5 to 0, 4 to 1)
        assertEquals(listOf(4, 3), groups.goes(1, listOf(Key.DirectionRight, Key.DirectionDown)))
        val others = listOf(Key.DirectionLeft, Key.DirectionUp, Key.DirectionRight)
        assertEquals(listOf(3, 4, null), groups.goes(6, others))
    }

    @Test
    fun `from right to left, the end of a line is at its left`() {
        // 2 1 0
        //   4 3
        val things = at(2 to 0, 1 to 0, 0 to 0, 2 to 1, 1 to 1)
        assertEquals(3, things.nextStop(2, Key.DirectionLeft, isMirrored = true))
        assertEquals(2, things.nextStop(3, Key.DirectionRight, isMirrored = true))
        assertEquals(1, things.nextStop(0, Key.DirectionLeft, isMirrored = true))
    }

    @Test
    fun `any other key is not for them`() =
        assertEquals(listOf(null, null, null), at(0 to 0, 1 to 0).goes(0, listOf(Key.A, Key.Enter, Key.Tab)))

    private companion object {
        val ALL =
            listOf(
                Key.DirectionLeft,
                Key.DirectionRight,
                Key.DirectionUp,
                Key.DirectionDown,
                Key.MoveHome,
                Key.MoveEnd,
            )

        /** Things of 40 by 20, each at its column and its line. */
        fun at(vararg places: Pair<Int, Int>) =
            places.map { (x, y) -> Rect(x * 50f, y * 30f, x * 50f + 40, y * 30f + 20) }

        fun List<Rect>.goes(
            from: Int,
            keys: List<Key>,
        ) = keys.map { nextStop(from, it) }
    }
}
