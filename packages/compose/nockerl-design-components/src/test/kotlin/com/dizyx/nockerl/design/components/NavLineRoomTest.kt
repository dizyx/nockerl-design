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
            projects = listOf("Gr", "Wa", "We", "Po", "Se", "Co", "Be", "To", "Sh"),
            places = listOf("inbox", "tasks", "files", "settings"),
        )
    private val weights = mapOf("Gr" to WORKS, "Wa" to WORKS, "We" to ASKS, "Po" to FAILED, "Se" to NEW)

    private fun side(
        length: Int,
        hasPlus: Boolean = true,
    ) = garden.downTheSide(length.toDouble(), hasPlus = hasPlus, isOpen = { it == "Co" }) { weights[it] ?: SLEEPS }

    private fun top(length: Int) =
        garden.acrossTheTop(length.toDouble(), isOpen = { it == "Co" }) { weights[it] ?: SLEEPS }

    private fun NavLinePlaces<String>.numbers() = at.mapValues { it.value.toInt() }

    @Test
    fun `on a tablet all of them have room, below the logo and above the plus`() {
        val projects = garden.projects.withIndex().associate { (i, one) -> one to 84 + 48 * i }
        for ((length, firstPlace) in listOf(1280 to 1102, 800 to 622)) {
            val places = side(length)
            val end = garden.places.withIndex().associate { (i, one) -> one to firstPlace + 48 * i }
            assertEquals("$length", projects + end, places.numbers())
            assertEquals("$length: below the last project", 516.0, places.plus!!, 0.0)
            assertEquals("$length", null to emptyList<String>(), places.dots to places.hidden)
            assertTrue("$length", places.hasLogo)
        }
        assertEquals("somebody who cannot add a project sees no plus", null, side(1280, hasPlus = false).plus)
    }

    @Test
    fun `with less room the logo leaves first, then whoever says least, and of those the last one`() {
        val leave = listOf("Sh", "To", "Be", "Se", "Wa", "Gr", "Po", "We")
        for (hasPlus in listOf(true, false)) {
            val seen = (180..900).map { side(it, hasPlus) }
            for (places in seen) {
                val gone = garden.projects.filter { it in places.hidden }
                assertEquals("$gone", leave.take(gone.size).toSet(), gone.toSet())
                if (gone.isNotEmpty()) assertTrue("the logo first", !places.hasLogo)
            }
            assertTrue("without the logo, there is still room for all", seen.any { !it.hasLogo && it.dots == null })
        }
    }

    @Test
    fun `it keeps its order, and nobody gets closer than a finger needs`() {
        for (length in 180..1300) {
            for (hasPlus in listOf(true, false)) {
                val places = side(length, hasPlus)
                val why = "$length, $hasPlus: ${places.at}, ${places.dots}, ${places.plus}"
                val order = garden.projects + garden.places
                assertEquals(why, order.filter { it in places.at }, places.at.keys.toList())
                assertEquals(why, order.toSet(), places.at.keys + places.hidden)
                val logo = 34.0.takeIf { places.hasLogo }
                val all = (places.at.values + listOfNotNull(logo, places.dots, places.plus)).sorted()
                val steps = all.zipWithNext { one, other -> other - one }.sorted()
                assertTrue(why, steps.drop(1).all { it >= NAV_PITCH })
                assertTrue("$why: before the first place it is a little less", steps.first() >= 46)
                assertTrue(why, all.first() >= NAV_FIRST && all.last() <= length - NAV_FIRST)
                assertEquals(why, places.hidden.isNotEmpty(), places.dots != null)
                assertEquals(why, hasPlus, places.plus != null)
                assertTrue("the open one is always there", "Co" in places.at)
            }
        }
    }

    @Test
    fun `on a very low screen the places are in the list`() {
        val places = side(411)
        assertEquals(
            mapOf("Gr" to 34, "Wa" to 82, "We" to 130, "Po" to 178, "Se" to 226, "Co" to 274),
            places.numbers(),
        )
        assertEquals(listOf("Be", "To", "Sh") + garden.places, places.hidden)
        assertEquals("the dots, and then the plus", 322.0 to 370.0, places.dots to places.plus)
        assertEquals(listOf(false, true), listOf(449, 450).map { "inbox" in side(it).at })
    }

    @Test
    fun `across the top of a phone there are eight, equally far from each other`() {
        val places = top(411)
        assertEquals(listOf("Gr", "Wa", "We", "Po", "Se", "Co", "Be"), places.at.keys.toList())
        assertEquals(listOf(30, 80, 130, 180, 230, 280, 330), places.numbers().values.toList())
        assertEquals("the dots are the last one", 381.0, places.dots!!, 1e-9)
        assertEquals(listOf("To", "Sh") + garden.places, places.hidden)
        assertEquals("there is no plus", null, places.plus)
        for (length in 160..599) {
            val all = top(length).run { at.values + dots!! }
            val steps = all.zipWithNext { one, other -> other - one }
            assertTrue("$length: $all", steps.all { it >= NAV_PITCH })
            assertTrue("$length", "Co" in top(length).at)
        }
    }

    @Test
    fun `large letters need more room`() {
        val side = garden.downTheSide(1280.0, pitch = 60.0, isOpen = { it == "Co" }) { SLEEPS }
        assertEquals(listOf(84, 144, 204), side.numbers().values.take(3))
        assertEquals(5, garden.acrossTheTop(411.0, pitch = 62.0, isOpen = { it == "Co" }) { SLEEPS }.at.size)
    }

    @Test
    fun `nobody at all, a project alone, and a hundred of them`() {
        fun List<String>.places(open: String) =
            OnNavLine(this, garden.places).downTheSide(800.0, hasPlus = true, isOpen = { it == open }) {
                if (it == "P50") ASKS else SLEEPS
            }
        assertEquals(garden.places to 84.0, emptyList<String>().places("inbox").run { at.keys.toList() to plus })
        assertEquals(listOf("Gr") + garden.places to 132.0, listOf("Gr").places("Gr").run { at.keys.toList() to plus })
        val hundred = List(100) { "P$it" }.places("P99")
        val stay = List(8) { "P$it" } + listOf("P50", "P99")
        assertEquals(stay + garden.places, hundred.at.keys.toList())
        assertEquals(90, hundred.hidden.size)
    }
}
