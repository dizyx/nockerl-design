package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlNavMark.ASKS
import com.dizyx.nockerl.design.components.NockerlNavMark.FAILED
import org.junit.Assert.assertEquals
import org.junit.Test

/** What stands on the line for everything that an app gives it. */
class NavLineSignsTest {
    private fun stops(vararg names: String) = names.map { NockerlNavStop(it.lowercase(), it) }

    private fun sign(
        kind: NavSignKind = NavSignKind.PROJECT,
        group: String? = null,
        change: NockerlNavStop.() -> NockerlNavStop = { this },
    ) = NavSign(kind, NockerlNavStop("pond", "Pond").change(), group = group)

    @Test
    fun `a sign keeps its letters, whoever stands beside it`() {
        val groups = listOf(NockerlNavGroup("Garden", stops("Wall", "Greenhouse", "Garden Shop", "Water")))
        val alone = NavSigns(stops("Water"), stops("Inbox", "Files"), groups)
        assertEquals("the wall is older", listOf("Wt"), alone.on.projects.map { it.letters })
        assertEquals(listOf("In", "Fi"), alone.on.places.map { it.letters })
        val all = NavSigns(stops("Water", "Garden Shop", "Greenhouse", "Wall", "Roof"), groups = groups)
        assertEquals(listOf("Wt", "Sh", "Gr", "Wa", "Ro"), all.on.projects.map { it.letters })
    }

    @Test
    fun `the oldest project gets the letters that say most, whatever organization it belongs to`() {
        fun letters(vararg all: Pair<String, Long?>): List<String> {
            val stops = all.map { (name, since) -> NockerlNavStop(name.lowercase(), name, since = since) }
            val groups = listOf(NockerlNavGroup("Garden", stops.take(1)), NockerlNavGroup("House", stops.drop(1)))
            return NavSigns(stops, groups = groups).on.projects.map { it.letters }
        }
        assertEquals(listOf("Wa", "Wl", "Wt"), letters("Wall" to null, "Walk" to null, "Water" to null))
        assertEquals(listOf("Wl", "Wk", "Wa"), letters("Wall" to 2, "Walk" to 3, "Water" to 1))
        assertEquals(
            "whoever has none comes last, in the order of the app",
            listOf("Wl", "Wk", "Wa"),
            letters("Wall" to null, "Walk" to null, "Water" to 0),
        )
    }

    @Test
    fun `an app gets the same letters as the line, also for a project that is not on it`() {
        val garden = stops("Wall", "Garden Shop") + NockerlNavStop("cli", "CLI", letters = ">_")
        val groups = listOf(NockerlNavGroup("Garden", garden))
        val line = listOf(NockerlNavStop("water", "Water", since = 1)) + stops("Wall")
        val letters = nockerlLetters(line, groups)
        assertEquals(mapOf("wall" to "Wl", "garden shop" to "Sh", "cli" to ">_", "water" to "Wa"), letters)
        for (sign in NavSigns(line, groups = groups).on.projects) assertEquals(sign.letters, letters[sign.id])
        assertEquals(mapOf("pond" to "Po"), nockerlLetters(stops("Pond")))
        assertEquals(emptyMap<String, String>(), nockerlLetters())
    }

    @Test
    fun `each project knows its organization, and on the line it says what goes on there`() {
        val groups =
            listOf(NockerlNavGroup("Garden", stops("Pond", "Greenhouse")), NockerlNavGroup("House", stops("Roof")))
        val works = NockerlNavStop("roof", "Roof", works = true)
        val signs = NavSigns(listOf(works) + stops("Pond", "Path"), stops("Inbox"), groups)
        assertEquals(listOf("House", "Garden", null), signs.on.projects.map { it.group })
        assertEquals(
            works,
            signs.on.projects
                .first()
                .stop,
        )
        assertEquals(
            "a place belongs to nobody",
            null,
            signs.on.places
                .single()
                .group,
        )
    }

    @Test
    fun `without somebody who can add one, there is no plus, and the list has nobody that is not on the line`() {
        val groups =
            listOf(NockerlNavGroup("Garden", stops("Pond", "Greenhouse")), NockerlNavGroup("House", stops("Roof")))

        fun signs(
            canAdd: Boolean,
            all: List<NockerlNavGroup> = groups,
        ) = NavSigns(stops("Pond"), groups = all, canAdd = canAdd)

        fun inList(canAdd: Boolean) = signs(canAdd).groups.map { group -> group.projects.map { it.id } }
        val plus = listOf(signs(true), signs(false), signs(true, emptyList())).map { it.hasPlus }
        assertEquals("and none without anybody to add", listOf(true, false, false), plus)
        assertEquals(listOf(listOf("pond", "greenhouse"), listOf("roof")), inList(canAdd = true))
        assertEquals(listOf(listOf("pond")), inList(canAdd = false))
    }

    @Test
    fun `each project can go but the last one`() {
        assertEquals(true, NavSigns(stops("Pond", "Roof"), canClose = true).hasCrosses)
        assertEquals(false, NavSigns(stops("Pond"), canClose = true).hasCrosses)
        assertEquals("nobody listens", false, NavSigns(stops("Pond", "Roof")).hasCrosses)
    }

    @Test
    fun `whoever waits says most, and whoever sleeps says nothing`() {
        fun weight(change: NockerlNavStop.() -> NockerlNavStop) = sign(change = change).weight
        assertEquals(NavWeight.SLEEPS, weight { this })
        assertEquals(NavWeight.NEW, weight { copy(count = 2) })
        assertEquals(NavWeight.WORKS, weight { copy(works = true, count = 2) })
        assertEquals(NavWeight.FAILED, weight { copy(works = true, mark = FAILED) })
        assertEquals(NavWeight.ASKS, weight { copy(works = true, mark = ASKS, count = 2) })
    }

    @Test
    fun `only a project that sleeps is gray, and the plus`() {
        val sleeps = listOf(sign(), sign(NavSignKind.PLACE), NAV_LOGO, NAV_DOTS, NAV_PLUS)
        assertEquals(listOf(true, false, false, false, true), sleeps.map { it.isQuiet })
        assertEquals(false, sign { copy(count = 1) }.isQuiet)
    }

    @Test
    fun `what a screen reader says`() {
        val busy = sign(group = "Garden") { copy(works = true, count = 2, subagents = 1, mark = ASKS) }
        assertEquals("Pond, Garden, works, 2 to read, 1 subagent, waits for an answer", busy.said())
        assertEquals("Pond", sign().said())
        assertEquals("Pond, 3 new", sign(NavSignKind.PLACE) { copy(count = 3) }.said())
        assertEquals("Pond, works, 4 subagents", sign { copy(works = true, subagents = 4) }.said())
    }
}
