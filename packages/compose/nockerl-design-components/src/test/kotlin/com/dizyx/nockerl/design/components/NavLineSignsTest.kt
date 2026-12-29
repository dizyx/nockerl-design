package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlNavMark.ASKS
import com.dizyx.nockerl.design.components.NockerlNavMark.FAILED
import com.dizyx.nockerl.design.components.NockerlNavMark.NEW
import org.junit.Assert.assertEquals
import org.junit.Test

/** What stands on the line for everything that an app gives it. */
class NavLineSignsTest {
    private fun stops(vararg names: String) = names.map { NockerlNavStop(it, it) }

    @Test
    fun `sessions have capitals, and all projects together have letters of which no two are the same`() {
        val on =
            NavSigns(
                project = NockerlNavStop("p", "Water"),
                sessions = stops("Main", "PM", "Builder 1", "Release notes", "Map"),
                others = stops("Watering", "Weather") + NockerlNavStop("own", "Wall", letters = "Wt"),
                places = stops("Inbox", "Files"),
                groups = emptyList(),
            ).on
        assertEquals("Wa", on.head.letters)
        assertEquals(listOf("M", "PM", "B1", "RN", "MA"), on.sessions.map { it.letters })
        assertEquals("Wt belongs to the wall", listOf("We", "Wh", "Wt"), on.others.map { it.letters })
        assertEquals(listOf("In", "Fi"), on.places.map { it.letters })
    }

    @Test
    fun `a project stands for its only session, and in front of several ones`() {
        val project = NockerlNavStop("p", "Greenhouse")
        val alone = NavSigns(project, emptyList(), emptyList(), emptyList(), emptyList()).on
        assertEquals(NavSignKind.PROJECT, alone.head.kind)
        val several = NavSigns(project, stops("Main", "PM"), emptyList(), emptyList(), emptyList()).on
        assertEquals(NavSignKind.HEAD, several.head.kind)
        assertEquals("whose they are", listOf("Greenhouse", "Greenhouse"), several.sessions.map { it.project })
    }

    @Test
    fun `whoever waits says most, and whoever sleeps says nothing`() {
        fun weight(change: NockerlNavStop.() -> NockerlNavStop) =
            NavSign(NavSignKind.PROJECT, NockerlNavStop("p", "Pond").change()).weight
        assertEquals(NavWeight.SLEEPS, weight { this })
        assertEquals(NavWeight.NEW, weight { copy(mark = NEW) })
        assertEquals(NavWeight.NEW, weight { copy(count = 2) })
        assertEquals(NavWeight.WORKS, weight { copy(works = true, mark = NEW) })
        assertEquals(NavWeight.FAILED, weight { copy(works = true, mark = FAILED) })
        assertEquals(NavWeight.ASKS, weight { copy(works = true, mark = ASKS, count = 2) })
    }
}
