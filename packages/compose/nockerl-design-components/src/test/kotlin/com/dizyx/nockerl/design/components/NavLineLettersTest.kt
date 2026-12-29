package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.LettersOf.PROJECTS
import com.dizyx.nockerl.design.components.LettersOf.SESSIONS
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The letters that stand on the line for a name. */
class NavLineLettersTest {
    @Test
    fun `a session has capitals, and a number belongs to them`() =
        check(
            SESSIONS,
            "Main" to "M",
            "PM" to "PM",
            "Builder 1" to "B1",
            "Builder 2" to "B2",
            "builder-12" to "B12",
            "Release notes" to "RN",
            "Night" to "N",
            "QA2" to "QA2",
            "Tests3" to "T3",
            "Session 2026" to "S26",
        )

    @Test
    fun `a project has a capital and a small letter`() =
        check(
            PROJECTS,
            "Greenhouse" to "Gr",
            "Watering" to "Wa",
            "weather" to "We",
            "3D prints" to "3d",
            "X" to "X",
            "Übung" to "Üb",
        )

    @Test
    fun `no two are the same, and whoever was there first keeps his`() {
        check(SESSIONS, "Main" to "M", "Map" to "MA", "Mail" to "MI", "Main" to "MN", "Main" to "M2", "M" to "M3")
        check(PROJECTS, "Dashboard" to "Da", "Daily notes" to "Dn", "Data" to "Dt", "Darkroom" to "Dr")
        // The next word says more than the next letter.
        check(PROJECTS, "Garden" to "Ga", "Garage door" to "Gd")
    }

    @Test
    fun `a first word that several projects have does not count`() {
        val names = listOf("Garden Dashboard", "Garden Voice", "Garden", "House", "Garden Local Models", "Garden AI")
        assertEquals(listOf("Da", "Vo", "Ga", "Ho", "Lo", "Ai"), lettersOf(names, PROJECTS))
        // Alone it does.
        check(PROJECTS, "Garden Voice" to "Ga")
    }

    @Test
    fun `a new one at the end changes nothing`() {
        val names =
            List(
                60,
            ) { i -> "${"Some words that are not all the same at all".split(" ")[i % 10]} ${'a' + i % 7}${i / 7}" }
        for (kind in LettersOf.entries) {
            val all = lettersOf(names, kind)
            assertEquals("$kind: $all", all.size, all.toSet().size)
            // From here on, each first word has come at least twice.
            for (i in 20..names.size) assertEquals("$kind, $i", all.take(i), lettersOf(names.take(i), kind))
        }
    }

    @Test
    fun `letters that the app has chosen belong to that one alone`() {
        val names = listOf("Map", "Main", "Mail")
        assertEquals(listOf("MA", "M", "MI"), lettersOf(names, SESSIONS, own = listOf(null, "M", null)))
        assertEquals(listOf("M", "✓", "MA"), lettersOf(names, SESSIONS, own = listOf(null, "✓", null)))
    }

    @Test
    fun `a name without a letter is its first sign, and none at all is a question mark`() {
        assertEquals(listOf("🌱", "?", "…"), lettersOf(listOf("🌱🌱", " ", "…"), PROJECTS))
        assertEquals(listOf("42", "?"), lettersOf(listOf("42", ""), SESSIONS))
    }

    @Test
    fun `more projects with the same first letter than there are others`() {
        val all = lettersOf(List(40) { "B" + "abcdefghij"[it % 10] + "x".repeat(it) }, PROJECTS)
        assertTrue("$all", all.all { it.first() == 'B' && it.length == 2 })
        assertEquals(26, all.toSet().size)
    }

    private fun check(
        kind: LettersOf,
        vararg expected: Pair<String, String>,
    ) = assertEquals(expected.map { it.second }, lettersOf(expected.map { it.first }, kind))
}
