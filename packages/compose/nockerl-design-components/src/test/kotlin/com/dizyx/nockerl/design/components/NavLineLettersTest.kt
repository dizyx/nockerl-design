package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The letters that stand on the line for a name. */
class NavLineLettersTest {
    @Test
    fun `one word is a capital and a small letter, and two words are two capitals`() =
        check(
            "Greenhouse" to "Gr",
            "weather" to "We",
            "Übung" to "Üb",
            "Release notes" to "RN",
            "lower-beds" to "LB",
            "Bed 12" to "B1",
            "X" to "X",
        )

    @Test
    fun `a short name in capitals stays as it is`() =
        check("CLI" to "CLI", "PM" to "PM", "GARDEN" to "Ga", "42" to "42")

    @Test
    fun `no two are the same, and whoever was there first keeps his`() {
        check(
            "Dashboard" to "Da",
            "Daily notes" to "DN",
            "Data" to "Dt",
            "Darkroom" to "Dr",
            "Day" to "Dy",
            "Da" to "Db",
        )
        // The next word says more than the next letter.
        check("Garden" to "Ga", "Garage door" to "GD", "Garlic and dill" to "GA", "Green arrow" to "Gr")
    }

    @Test
    fun `a first word that several projects have does not count`() {
        val names = listOf("Garden Dashboard", "Garden Voice", "Garden", "House", "Garden Local Models", "Garden AI")
        assertEquals(listOf("Da", "Vo", "Ga", "Ho", "LM", "AI"), lettersOf(names))
        // Alone it does.
        check("Garden Voice" to "GV")
    }

    @Test
    fun `the name of its organization does not count either`() {
        val names = listOf("Garden Shop", "Garden", "Garden Local Models", "Gardeners")
        assertEquals(listOf("Sh", "Ga", "LM", "Gr"), lettersOf(names, groups = names.map { "Garden" }))
        assertEquals(
            "small letters are the same word",
            listOf("Sh"),
            lettersOf(listOf("garden shop"), listOf("Garden")),
        )
    }

    @Test
    fun `a new one at the end changes nothing`() {
        val words = "Some words that are not all the same at all".split(" ")
        val names = List(60) { i -> "${words[i % 10]} ${'a' + i % 7}${i / 7}" }
        val all = lettersOf(names)
        assertEquals("$all", all.size, all.toSet().size)
        // From here on, each first word has come at least twice.
        for (i in 20..names.size) assertEquals("$i", all.take(i), lettersOf(names.take(i)))
    }

    @Test
    fun `letters that the app has chosen belong to that one alone`() {
        val names = listOf("Map", "Main", "Mail")
        assertEquals(listOf("Mp", "Ma", "Mi"), lettersOf(names, own = listOf(null, "Ma", null)))
        assertEquals(listOf("Ma", "✓", "Mi"), lettersOf(names, own = listOf(null, "✓", null)))
    }

    @Test
    fun `a name without a letter is its first sign, and none at all is a question mark`() =
        check("🌱🌱" to "🌱", " " to "?", "…" to "…")

    @Test
    fun `more projects with the same first letter than there are others`() {
        val all = lettersOf(List(40) { "B" + "abcdefghij"[it % 10] + "x".repeat(it) })
        assertTrue("$all", all.all { it.first() == 'B' && it.length == 2 })
        assertEquals(26, all.toSet().size)
    }

    private fun check(vararg expected: Pair<String, String>) =
        assertEquals(expected.map { it.second }, lettersOf(expected.map { it.first }))
}
