package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.FilterWhat.GROUP
import com.dizyx.nockerl.design.components.FilterWhat.KIND
import com.dizyx.nockerl.design.components.FilterWhat.PROJECT
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** What somebody chooses in the filter of a page, and what he finds. The tables are the ones of the web. */
class FilterRulesTest {
    @Test
    fun `a tap chooses, and a tap on what is chosen takes it away again`() {
        val shop = value(projects = listOf("shop"))
        val several = value(projects = listOf("shop", "sails"))
        val cases =
            listOf(
                Tap(value(), code, next = value("code")),
                Tap(value("code"), FilterPick(KIND, "web"), next = value("web")),
                // Another kind takes the place of this one, and "All" is the way back.
                Tap(value("code"), code, next = value("code")),
                Tap(value("code", "boat"), FilterPick(KIND), next = value(group = "boat")),
                Tap(value("code"), garden, next = value("code", "garden")),
                Tap(value(group = "garden"), garden, next = value()),
                Tap(value(group = "garden"), FilterPick(GROUP), next = value()),
                Tap(value("code", "garden"), project("shop"), next = value("code", projects = listOf("shop"))),
                Tap(shop, project("shop"), next = value()),
                Tap(shop, project("sails"), next = value(projects = listOf("sails"))),
                Tap(shop, FilterPick(GROUP, "boat"), next = value(group = "boat")),
                // Holding it adds it. From two on, every tap does, or takes one away.
                Tap(shop, project("sails"), adds = true, next = several),
                Tap(value(group = "garden"), project("sails"), adds = true, next = value(projects = listOf("sails"))),
                Tap(several, project("ai"), next = value(projects = listOf("shop", "sails", "ai"))),
                Tap(several, project("shop"), next = value(projects = listOf("sails"))),
                Tap(value(projects = listOf("sails")), project("sails"), adds = true, next = value()),
            )
        for (case in cases) assertEquals("$case", case.next, case.value.after(case.pick, case.adds))
    }

    @Test
    fun `what somebody rests on takes the place of what is chosen`() {
        val chosen = value("code", "boat")
        assertEquals(value("web", "boat"), chosen.with(FilterPick(KIND, "web")))
        assertEquals(value("code", projects = listOf("shop")), chosen.with(project("shop")))
        assertEquals(value("code"), chosen.with(FilterPick(GROUP)))
    }

    @Test
    fun `the same choice is the same in whichever order the projects came`() {
        assertTrue(value(projects = listOf("a", "b")).isSame(value(projects = listOf("b", "a"))))
        val isAll =
            listOf(
                value(),
                value("code"),
                value(group = "boat"),
                value(projects = listOf("a")),
            ).map { it.isAll }
        assertEquals(listOf(true, false, false, false), isAll)
    }

    @Test
    fun `one outline is for the kind and one for whose it is, and several projects have their own`() {
        fun picks(value: NockerlFilterValue) = value.pickOfKind to value.pickOfWhose
        assertEquals(FilterPick(KIND) to FilterPick(GROUP), picks(value()))
        assertEquals(code to FilterPick(GROUP, "boat"), picks(value("code", "boat")))
        assertEquals(project("shop"), value(projects = listOf("shop")).pickOfWhose)
        assertNull(value(projects = listOf("shop", "ai")).pickOfWhose)
    }

    @Test
    fun `a project has its short name, unless only its letters would be left of it`() {
        val all = listOf("AI" to "Garden AI", "Sh" to "Shop", "De" to "Design", "Sa" to "Sails", "SS" to "Seed Store")
        assertEquals(all, seen.map { it.letters to it.calls })
        // On a line around it, it has the letters from there, and its own ones come first.
        val some =
            listOf(
                PROJECTS[0],
                PROJECTS[1].copy(letters = "Hi"),
            ).seen(GROUPS, mapOf("ai" to "Ga", "shop" to "Sp"))
        assertEquals(listOf("Ga" to "AI", "Hi" to "Shop"), some.map { it.letters to it.calls })
    }

    @Test
    fun `the one that was used last is at the end, and others from the beginning fill up what is missing`() {
        val last = seen.lastOnes(listOf("sails", "shop", "gone", "sails"))
        assertEquals(listOf("Garden AI", "Design", "Seed Store", "Shop", "Sails"), last.names())
        val many = List(9) { seen[0].copy(id = "$it", calls = "$it") }
        assertEquals(
            listOf("3", "4", "5", "6", "7", "8"),
            many.lastOnes(listOf("8", "7", "6", "5", "4", "3", "2")).names(),
        )
        assertEquals(listOf("0", "1", "2", "3", "4", "5"), many.lastOnes(emptyList()).names())
    }

    @Test
    fun `names that begin with the words come first, then the ones with a word that does`() {
        assertEquals(listOf("Shop", "Sails", "Seed Store", "Design"), seen.find("s").names())
        assertEquals(listOf("Seed Store"), seen.find(" ST ").names())
        assertEquals(listOf("Design"), seen.find("garden d").names())
        assertEquals(listOf("Garden AI", "Sails"), seen.find("ai").names())
        assertEquals(emptyList<FilterProject>(), seen.find("") + seen.find("xyz"))
    }

    @Test
    fun `a screen reader hears the number and what is chosen`() {
        val kinds = listOf(NockerlFilterKind("code", "Code", SearchSign))

        fun said(value: NockerlFilterValue) = value.said("Filter", "3 widgets", kinds, GROUPS, seen)
        assertEquals("Filter, 3 widgets", said(value()))
        assertEquals("Filter, 3 widgets, Code, Design, Shop", said(value("code", projects = listOf("design", "shop"))))
        assertEquals("Filter, 3 widgets, Garden", said(value(group = "garden")))
    }

    private data class Tap(
        val value: NockerlFilterValue,
        val pick: FilterPick,
        val adds: Boolean = false,
        val next: NockerlFilterValue,
    )

    private companion object {
        val code = FilterPick(KIND, "code")
        val garden = FilterPick(GROUP, "garden")
        val GROUPS = listOf(NockerlFilterGroup("garden", "Garden"), NockerlFilterGroup("boat", "Boat"))
        val PROJECTS =
            listOf(
                NockerlFilterProject("ai", "Garden AI", short = "AI", group = "garden", works = true),
                NockerlFilterProject("shop", "Garden Shop", short = "Shop", group = "garden"),
                NockerlFilterProject("design", "Garden Design", short = "Design", group = "garden", picture = {}),
                NockerlFilterProject("sails", "Sails", group = "boat"),
                NockerlFilterProject("seeds", "Seed Store", group = "garden"),
            )
        val seen = PROJECTS.seen(GROUPS)

        fun project(id: String) = FilterPick(PROJECT, id)

        fun value(
            kind: String? = null,
            group: String? = null,
            projects: List<String> = emptyList(),
        ) = NockerlFilterValue(kind, group, projects)

        fun List<FilterProject>.names() = map { it.calls }
    }
}
