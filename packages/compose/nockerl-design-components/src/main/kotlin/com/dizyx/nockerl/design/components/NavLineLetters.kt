package com.dizyx.nockerl.design.components

/*
 * The letters that stand on the line at the side of an app, in place of the name of a project. Greenhouse is Gr, Local Models
 * is LM, and a short name in capitals stays as it is, like CLI.
 */

/**
 * Letters for each of the [names], and no two are the same.
 *
 * Whoever stands first gets the ones that say most, so the names have to be in the order of their age. Then a new name at
 * the end never changes the letters of another one. The only exception is a second project with the same first word: from
 * then on, that word does not count for both.
 *
 * @param groups the organization of each one. When a name begins with it, only what comes after that counts: "Garden Shop"
 * is the shop of the garden.
 * @param own letters that the app has chosen for one of them. He keeps them, and nobody else gets them.
 */
internal fun lettersOf(
    names: List<String>,
    groups: List<String?> = names.map { null },
    own: List<String?> = names.map { null },
): List<String> {
    val words = names.zip(groups) { name, group -> name.words().without(group.orEmpty().words()) }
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
                all.size > 1 && all.first().lowercase() in shared -> letters(all.drop(1))
                else -> letters(all)
            }
        val free = ways.firstOrNull { it !in taken } ?: ways.first()
        free.also { taken += it }
    }
}

/**
 * What stands best for these words, and then what comes after that. Two words are two capitals, and one is a capital and a
 * small letter. When all of that is taken, it is any other small letter.
 */
private fun letters(words: List<String>): Sequence<String> {
    val (first, more) = words.first() to words.drop(1)
    val capital = first.take(1).uppercase()
    val isShort = more.isEmpty() && first.length <= SHORT && first == first.uppercase()
    val best = if (isShort) sequenceOf(first) else more.asSequence().map { capital + it.take(1).uppercase() }
    val next = (first.drop(1) + more.joinToString("")).lowercase().asSequence() + ALPHABET
    val alone = if (first.length == 1) sequenceOf(capital) else emptySequence()
    return best + alone + next.map { capital + it }
}

/** Its words without the ones of its organization in front of them, when there are others. */
private fun List<String>.without(group: List<String>): List<String> {
    val beginsWithIt = size > group.size && group.indices.all { this[it].equals(group[it], ignoreCase = true) }
    return if (beginsWithIt) drop(group.size) else this
}

/** Its words, without the signs between them. A number is a word of its own, also when it stands right behind a letter. */
private fun String.words(): List<String> = WORD.findAll(this).map { it.value }.toList()

/** For a name without a single letter, like a flower: that one, or a question mark for nothing at all. */
private fun String.firstSign(): String {
    val sign = trim().ifEmpty { return "?" }
    return sign.substring(0, sign.offsetByCodePoints(0, 1))
}

/** A name in capitals that is not longer than this has room in the ring. */
private const val SHORT = 3

private val WORD = Regex("""\p{L}+|\p{Nd}+""")
private val ALPHABET = ('a'..'z').asSequence()
