package com.dizyx.nockerl.design.components

/*
 * The letters that stand on the line at the side of an app, in place of a name. A session has capitals: Main is M, and
 * Builder 1 is B1. A project has a capital and a small letter, as in the periodic table: Greenhouse is Gr. So nobody mixes
 * them up, and one letter more says which project it is.
 */

/** What the letters are for. */
internal enum class LettersOf { SESSIONS, PROJECTS }

/**
 * Letters for each of the [names], and no two are the same.
 *
 * Whoever stands first gets the ones that say most, so the names have to be in the order of their age. Then a new name at
 * the end never changes the letters of another one. The only exception is a second project with the same first word: from
 * then on, that word does not count for both.
 *
 * @param own letters that the app has chosen for one of them. He keeps them, and nobody else gets them.
 */
internal fun lettersOf(
    names: List<String>,
    kind: LettersOf,
    own: List<String?> = names.map { null },
): List<String> {
    val words = names.map { it.words() }
    val shared =
        words
            .mapNotNull { it.firstOrNull()?.lowercase() }
            .groupingBy { it }
            .eachCount()
            .filterValues { it > 1 }
    val taken = own.filterNotNull().toMutableSet()
    return names.mapIndexed { i, name ->
        own[i]?.let { return@mapIndexed it }
        val all = words[i]
        val ways =
            when {
                all.isEmpty() -> sequenceOf(name.firstSign())
                kind == LettersOf.SESSIONS -> sessionLetters(name.trim(), all)
                all.size > 1 && all.first().lowercase() in shared -> projectLetters(all.drop(1))
                else -> projectLetters(all)
            }
        val free = ways.firstOrNull { it !in taken } ?: ways.first()
        free.also { taken += it }
    }
}

/** A capital and a small letter. The second one is the next in the name, or else the first of another word, or any other. */
private fun projectLetters(words: List<String>): Sequence<String> {
    val (first, more) = words.first() to words.drop(1)
    val next =
        first.drop(1).take(1) + more.joinToString("") { it.take(1) } + first.drop(2) +
            more.joinToString("") { it.drop(1) }
    val seconds = if (next.isEmpty()) sequenceOf("") else next.asSequence().map { it.lowercase() }
    return (seconds + ALPHABET.map { it.toString() }).map { first.take(1).uppercase() + it }
}

/** One capital, or two for two words, and a number at the end belongs to them. A short name in capitals stays as it is. */
private fun sessionLetters(
    name: String,
    words: List<String>,
): Sequence<String> {
    if (name.length <= 3 && name.all { it.isUpperCase() || it.isDigit() }) return sequenceOf(name) + numbered(name)
    val number = words.last().takeIf { last -> last.all { it.isDigit() } }.orEmpty()
    val spoken = words.dropLast(if (number.isEmpty()) 0 else 1).map { it.uppercase() }
    if (spoken.isEmpty()) return sequenceOf(number.takeLast(3)) + numbered(number.take(1))
    val (first, others) = spoken.first().take(1) to spoken.first().drop(1) + spoken.drop(1).joinToString("")
    val best = if (number.isEmpty() && spoken.size > 1) first + spoken[1].take(1) else first
    return (sequenceOf(best) + others.asSequence().map { first + it }).map { it + number.takeLast(2) } + numbered(first)
}

/** When there is no letter left: B2, B3, and so on. */
private fun numbered(letter: String): Sequence<String> = generateSequence(2) { it + 1 }.map { letter + it }

/** Its words, without the signs between them. A number is a word of its own, also when it stands right behind a letter. */
private fun String.words(): List<String> = WORD.findAll(this).map { it.value }.toList()

/** For a name without a single letter, like a flower: that one, or a question mark for nothing at all. */
private fun String.firstSign(): String {
    val sign = trim().ifEmpty { return "?" }
    return sign.substring(0, sign.offsetByCodePoints(0, 1))
}

private val WORD = Regex("""\p{L}+|\p{Nd}+""")
private val ALPHABET = ('a'..'z').asSequence()
