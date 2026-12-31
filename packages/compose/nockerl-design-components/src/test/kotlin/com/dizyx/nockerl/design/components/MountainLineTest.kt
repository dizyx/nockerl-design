package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Many values as mountains on a line, as numbers. */
class MountainLineTest {
    private val days =
        listOf(
            31,
            44,
            28,
            62,
            57,
            12,
            8,
            39,
            71,
            66,
            48,
            83,
            21,
            5,
            52,
            47,
            90,
            64,
            73,
            18,
            11,
            58,
            96,
            77,
            69,
            102,
            34,
            15,
            81,
            54,
        )

    private fun highs(
        values: List<Int>,
        height: Float,
    ) = FloatArray(values.size) { MountainLine.highOf(values[it].toDouble(), values.max().toDouble(), height) }

    @Test
    fun `the highest one has room for its number above it, the smallest one is still a mountain, and a zero is none`() {
        assertEquals(108f, MountainLine.highOf(102.0, 102.0, 132f), 0.001f)
        assertEquals(0f, MountainLine.highOf(0.0, 102.0, 132f), 0f)
        assertEquals(0f, MountainLine.highOf(0.0, 0.0, 132f), 0f)
        assertEquals(5.1f, MountainLine.highOf(1.0, 1000.0, 132f), 0.05f)
        // A small one is as high as its drawing.
        assertEquals(25.4f, MountainLine.highOf(52.0, 52.0, 26f), 0.001f)
        assertEquals(0f, MountainLine.highOf(0.0, 52.0, 26f), 0f)
        assertEquals(3f, MountainLine.highOf(1.0, 1000.0, 26f), 0.05f)
        // Nothing is higher than the drawing, also with a `max` that is too small.
        assertEquals(108f, MountainLine.highOf(300.0, 100.0, 132f), 0.001f)
    }

    @Test
    fun `the first one begins and the last one ends with the line, and all have the same distance`() {
        val highs = highs(days, 110f)
        val middles = MountainLine.middlesOf(highs, 395f, MountainLine.slopeOf(110f, 395f, 30))
        assertEquals(highs.first() / 2, middles.first(), 0.001f)
        assertEquals(395 - highs.last() / 2, middles.last(), 0.001f)
        val steps = middles.toList().zipWithNext { one, next -> next - one }
        assertTrue("$steps", steps.max() - steps.min() < 0.001f)
    }

    @Test
    fun `no foot goes beyond the line, however wide it is`() {
        val sets =
            listOf(
                days,
                listOf(1, 90) + days,
                days + listOf(100, 1),
                listOf(102) + days + 102,
                listOf(0, 0, 102) + days.map { 0 },
                days.map { 7 },
            )
        for (wide in listOf(168f, 224f, 395f, 760f)) {
            for (values in sets) {
                val highs = highs(values, 96f)
                val slope = MountainLine.slopeOf(96f, wide, values.size)
                for ((i, x) in MountainLine.middlesOf(highs, wide, slope).withIndex()) {
                    val half = highs[i] * slope
                    assertTrue("$i of ${values.size} in $wide", x - half > -0.01f && x + half < wide + 0.01f)
                }
            }
        }
    }

    @Test
    fun `with a lot of them in little room all are steeper, so each one can still be seen`() {
        val usual =
            listOf(
                MountainLine.slopeOf(110f, 395f, 30),
                MountainLine.slopeOf(110f, 395f, 24),
                MountainLine.slopeOf(80f, 171f, 24),
            )
        assertEquals(listOf(0.5f, 0.5f, 0.5f), usual)
        assertEquals(0.42f, MountainLine.slopeOf(26f, 132f, 14))
        assertEquals(0.23f, MountainLine.slopeOf(132f, 168f, 30), 0.005f)
    }

    @Test
    fun `the first and the last name are always there, and others as often as they have room`() {
        fun names(
            wide: Float,
            many: Int,
            each: Float,
        ): List<Int> {
            val there = MountainLine.namesThere(many, wide)
            return MountainLine.namesWithRoom(
                there,
                there.map { each },
                FloatArray(many) { it * wide / (many - 1) },
                wide,
            )
        }
        assertEquals(listOf(0, 15, 29), names(395f, 30, 38f))
        assertEquals(listOf(0, 12, 23), names(395f, 24, 38f))
        assertEquals(listOf(0, 29), names(168f, 30, 38f))
        assertEquals(listOf(0, 7, 15, 22, 29), names(760f, 30, 38f))
        assertEquals(listOf(0, 29), names(168f, 30, 150f))
    }
}
