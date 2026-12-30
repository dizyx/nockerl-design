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
