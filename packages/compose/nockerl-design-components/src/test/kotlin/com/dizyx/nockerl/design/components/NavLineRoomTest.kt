package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NavWeight.ASKS
import com.dizyx.nockerl.design.components.NavWeight.FAILED
import com.dizyx.nockerl.design.components.NavWeight.NEW
import com.dizyx.nockerl.design.components.NavWeight.SLEEPS
import com.dizyx.nockerl.design.components.NavWeight.WORKS
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Where each sign stands on the line, and who has no room there. */
class NavLineRoomTest {
    private val garden =
        OnNavLine(
            head = "Gr",
            sessions = listOf("M", "PM", "B1", "B2", "R", "N"),
            others = listOf("Wa", "We", "Po"),
            places = listOf("inbox", "tasks", "files", "cluster", "settings"),
        )
    private val weights =
        mapOf(
            "B1" to WORKS,
            "M" to WORKS,
            "B2" to ASKS,
            "R" to NEW,
            "Wa" to WORKS,
            "We" to ASKS,
            "Po" to NEW,
        )

    private fun side(length: Int) =
        garden.downTheSide(length.toDouble(), isOpen = { it == "M" }) {
            weights[it]
                ?: SLEEPS
        }

    private fun top(length: Int) =
        garden.acrossTheTop(length.toDouble(), isOpen = { it == "M" }) {
            weights[it]
                ?: SLEEPS
        }

    @Test
    fun `on a tablet that stands upright all of them have room`() {
        val places = side(1280)
        val sessions = listOf("Gr" to 84, "M" to 132, "PM" to 180, "B1" to 228, "B2" to 276, "R" to 324, "N" to 372)
        val others = listOf("Wa" to 434, "We" to 482, "Po" to 530)
        val end = listOf("inbox" to 1054, "tasks" to 1102, "files" to 1150, "cluster" to 1198, "settings" to 1246)
        assertEquals((sessions + others + end).toMap(), places.at.mapValues { it.value.toInt() })
        assertEquals(574.0, places.more, 0.0)
        assertEquals(emptyList<String>(), places.hidden)
    }

    @Test
    fun `with less room, whoever says least leaves first, and of those the last one`() {
        val leave = listOf("N", "PM", "Po", "R", "Wa", "B1", "We", "B2")
        val seen =
            (240..900).map { side(it) }.map { places ->
                (garden.sessions + garden.others).filter {
                    it in
                        places.hidden
                }
            }
        for (hidden in seen) assertEquals("$hidden", leave.take(hidden.size).toSet(), hidden.toSet())
        assertEquals((0..8).toList(), seen.map { it.size }.distinct().sorted())
        assertEquals("sideways, the one that sleeps the longest is not there", listOf("N"), side(800).hidden)
    }

    @Test
    fun `it keeps its order, and nobody gets closer than a finger needs`() {
        for (length in 240..1300) {
            val places = side(length)
            val order = listOf(garden.head) + garden.sessions + garden.others + garden.places
            assertEquals("$length", order.filter { it in places.at }, places.at.keys.toList())
            val all = (places.at.values + places.more).sorted()
            assertTrue("$length: $all", all.zipWithNext { one, other -> other - one }.all { it >= 44 })
            assertTrue(
                "$length: $all",
                places.at.values
                    .zipWithNext { one, other -> other - one }
                    .all { it >= NAV_PITCH },
            )
            assertEquals("$length", order.toSet(), places.at.keys + places.hidden)
            if (length > 250) assertTrue("$length: $all", all.last() <= length - NAV_FIRST)
            assertTrue("the open one is always there", "M" in places.at)
        }
    }

    @Test
    fun `on a very low screen the places are in the list`() {
        val places = side(411)
        assertEquals(listOf("Gr", "M", "B1", "B2", "We"), places.at.keys.toList())
        assertEquals(listOf("PM", "R", "N", "Wa", "Po") + garden.places, places.hidden)
        assertTrue("inbox" in side(600).at)
    }

    @Test
    fun `across the top of a phone there are eight, equally far from each other`() {
        val places = top(411)
        assertEquals(listOf("Gr", "M", "B1", "B2", "R", "Wa", "We"), places.at.keys.toList())
        assertEquals(listOf(30, 80, 130, 180, 230, 280, 330), places.at.values.map { it.toInt() })
        assertEquals(381.0, places.more, 1e-9)
        assertEquals(listOf("PM", "N", "Po") + garden.places, places.hidden)
    }

    @Test
    fun `large letters need more room`() {
        val places = garden.downTheSide(1280.0, pitch = 60.0, isOpen = { it == "M" }) { weights[it] ?: SLEEPS }
        assertEquals(
            listOf(84, 144, 204),
            places.at.values
                .take(3)
                .map { it.toInt() },
        )
        assertEquals(5, garden.acrossTheTop(411.0, pitch = 62.0, isOpen = { it == "M" }) { SLEEPS }.at.size)
    }

    @Test
    fun `a project alone, and one with a hundred sessions`() {
        val alone =
            OnNavLine("Gr", emptyList(), emptyList(), garden.places).downTheSide(800.0, isOpen = {
                it == "Gr"
            }) { FAILED }
        assertEquals(listOf("Gr") + garden.places, alone.at.keys.toList())
        assertEquals(128.0, alone.more, 0.0)
        val hundred = OnNavLine("Gr", List(100) { "S$it" }, emptyList(), garden.places)
        val places = hundred.downTheSide(800.0, isOpen = { it == "S99" }) { if (it == "S50") ASKS else SLEEPS }
        assertEquals(
            listOf("S0", "S1", "S2", "S3", "S4", "S5", "S50", "S99"),
            places.at.keys
                .toList()
                .drop(1)
                .take(8),
        )
        assertEquals(92, places.hidden.size)
    }
}
