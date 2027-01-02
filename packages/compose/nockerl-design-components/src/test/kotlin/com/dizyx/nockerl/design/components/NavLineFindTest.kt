package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** What stands in the list of all projects, and what somebody finds there. */
class NavLineFindTest {
    private fun stops(vararg names: String) = names.map { NockerlNavStop(it.lowercase(), it) }

    private val all =
        NavSigns(
            projects = stops("Greenhouse", "Watering", "Nightstand"),
            places = stops("Inbox"),
            groups =
                listOf(
                    NockerlNavGroup("Garden", stops("Greenhouse", "Watering", "Pond", "Seeds and herbs")),
                    NockerlNavGroup("House", stops("Kitchen", "Nightstand", "Lamp for the night", "Nightlight")),
                ),
            canAdd = true,
        )

    private fun find(
        words: String,
        chosen: String? = "Garden",
        hidden: List<NavSign> = emptyList(),
    ) = foundFor(words, chosen, hidden).map { it.sign.stop.name to it.where }

    private fun foundFor(
        words: String,
        chosen: String? = "Garden",
        hidden: List<NavSign> = emptyList(),
    ) = findAll(words, chosen, all.on, all.groups, hidden)

    @Test
    fun `without words, these are the projects of one organization, and last whoever is on the line`() {
        val garden = listOf("Pond", "Seeds and herbs", "Greenhouse", "Watering")
        assertEquals(garden.map { it to null }, find(""))
        val house = listOf("Kitchen", "Lamp for the night", "Nightlight", "Nightstand")
        assertEquals(house.map { it to null }, find(" ", "House"))
        assertEquals("nobody has chosen one", emptyList<Any>(), find("", chosen = null))
    }

    @Test
    fun `it says of each one whether a tap puts it on the line`() {
        val kinds = foundFor("", "House", hidden = all.on.places).map { it.kind }
        assertEquals(listOf(NavFoundKind.HIDDEN) + List(3) { NavFoundKind.NEW } + NavFoundKind.ON, kinds)
        assertEquals("a place is always there", NavFoundKind.ON, foundFor("inbox").single().kind)
    }

    @Test
    fun `what has no room on the line stands above them, and a project only once`() {
        val hidden = all.on.projects.drop(1) + all.on.places
        val found = listOf("Watering" to "Garden", "Nightstand" to "House", "Inbox" to null)
        val house = listOf("Kitchen" to null, "Lamp for the night" to null, "Nightlight" to null)
        assertEquals(found + house, find("", chosen = "House", hidden = hidden))
    }

    @Test
    fun `words look in all organizations, and in the places, too`() {
        assertEquals(listOf("Kitchen" to "House"), find("itch"))
        assertEquals("each word is somewhere in it", listOf("Seeds and herbs" to "Garden"), find("herb see"))
        val night = listOf("Nightlight", "Lamp for the night", "Nightstand").map { it to "House" }
        assertEquals("a name that begins like that comes first, but not before the new ones", night, find("night"))
        assertEquals(listOf("Inbox" to null), find("inb"))
        assertEquals(emptyList<Any>(), find("xyz"))
    }

    @Test
    fun `the letters of a sign find it, and it comes first`() {
        assertEquals(
            "SA",
            all.groups
                .first()
                .projects
                .last()
                .letters,
        )
        assertEquals("Seeds and herbs" to "Garden", find("sa").first())
        assertEquals("Pond" to "Garden", find("po").first())
    }

    @Test
    fun `two organizations with the same name stay distinct by id`() {
        val same =
            NavSigns(
                projects = stops("Greenhouse"),
                groups =
                    listOf(
                        NockerlNavGroup("Shared", stops("Greenhouse", "Pond"), id = "org-1"),
                        NockerlNavGroup("Shared", stops("Kitchen"), id = "org-2"),
                    ),
                canAdd = true,
            )
        val first = findAll("", "org-1", same.on, same.groups, emptyList()).map { it.sign.stop.name }
        val second = findAll("", "org-2", same.on, same.groups, emptyList()).map { it.sign.stop.name }
        assertEquals(listOf("Pond", "Greenhouse"), first)
        assertEquals(listOf("Kitchen"), second)
    }
}
