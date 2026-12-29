package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** What stands in the list of all projects, and what somebody finds there. */
class NavLineFindTest {
    private fun stops(vararg names: String) = names.map { NockerlNavStop(it.lowercase(), it) }

    private val all =
        NavSigns(
            project = NockerlNavStop("greenhouse", "Greenhouse"),
            sessions = stops("Main", "Builder 1", "Night"),
            others = stops("Watering"),
            places = stops("Inbox"),
            groups =
                listOf(
                    NockerlNavGroup("Garden", stops("Greenhouse", "Watering", "Pond", "Seeds and herbs")),
                    NockerlNavGroup("House", stops("Kitchen", "Nightstand")),
                ),
        )

    private fun find(
        words: String,
        chosen: String? = "Garden",
        hidden: List<NavSign> = emptyList(),
    ) = findAll(words, chosen, all.on, all.groups, hidden).map { it.sign.stop.name to it.where }

    @Test
    fun `without words, these are the projects of one organization`() {
        val garden = listOf("Greenhouse", "Watering", "Pond", "Seeds and herbs")
        assertEquals(garden.map { it to null }, find(""))
        assertEquals(listOf("Kitchen" to null, "Nightstand" to null), find(" ", chosen = "House"))
        assertEquals("nobody has chosen one", emptyList<Any>(), find("", chosen = null))
    }

    @Test
    fun `what has no room on the line stands above them, and a project only once`() {
        val hidden = listOf(all.on.sessions.last(), all.on.others.last(), all.on.places.last())
        val found = find("", chosen = "House", hidden = hidden)
        assertEquals(listOf("Night" to "Greenhouse", "Inbox" to null, "Kitchen" to null, "Nightstand" to null), found)
    }

    @Test
    fun `words look in all organizations, and in the sessions and the places, too`() {
        assertEquals(listOf("Kitchen" to "House"), find("itch"))
        assertEquals("each word is somewhere in it", listOf("Seeds and herbs" to "Garden"), find("herb see"))
        assertEquals(
            "a name that begins like that comes first",
            listOf("Night", "Nightstand"),
            find("night")
                .map {
                    it.first
                }.sorted(),
        )
        assertEquals(listOf("Inbox" to null), find("inb"))
        assertEquals(emptyList<Any>(), find("xyz"))
    }

    @Test
    fun `the letters of a sign find it, and it comes first`() {
        assertEquals(listOf("Builder 1" to "Greenhouse"), find("b1"))
        assertEquals("Po is the pond", "Pond", find("po").first().first)
        assertEquals("Wa", listOf("Watering"), find("wa").map { it.first })
    }
}
