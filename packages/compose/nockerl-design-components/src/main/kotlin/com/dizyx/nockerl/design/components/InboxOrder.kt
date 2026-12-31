package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlInboxState.ARCHIVED
import com.dizyx.nockerl.design.components.NockerlInboxState.NEW
import com.dizyx.nockerl.design.components.NockerlInboxState.READ
import com.dizyx.nockerl.design.components.NockerlInboxState.WAITS

/** Whether nobody has to look at it any more. */
internal val NockerlInboxEntry.isQuiet: Boolean get() = state == READ || state == ARCHIVED

/** Whether something has come into a row that was there already. */
internal fun hasNews(
    was: NockerlInboxEntry,
    now: NockerlInboxEntry,
): Boolean {
    val isOther = was.state != NEW || was.name != now.name || was.from != now.from || was.fresh != now.fresh
    return now.state == NEW && isOther
}

/**
 * Entries in the order in which they stand.
 *
 * @property held the ids of the ones that keep their place, although the app has them somewhere else by now.
 */
internal data class InPlace(
    val entries: List<NockerlInboxEntry>,
    val held: Set<String> = emptySet(),
)

/**
 * The order of the app, except for what somebody has read or archived while it was on the screen: that one stays behind the
 * one that stood [before] it. As soon as it has something new, it goes where the app has it.
 */
internal fun inPlace(
    entries: List<NockerlInboxEntry>,
    before: InPlace,
): InPlace {
    val were = before.entries.associateBy { it.id }
    val stay =
        entries
            .filter { now ->
                val was = were[now.id]
                was != null && now.isQuiet && (now.id in before.held || !was.isQuiet)
            }.associateBy { it.id }
    if (stay.isEmpty()) return InPlace(entries)
    val rest = entries.filter { it.id !in stay }
    val places = rest.withIndex().associate { (at, entry) -> entry.id to at }
    val behind = mutableMapOf<String?, MutableList<NockerlInboxEntry>>()
    var last: String? = null
    var lowest = -1
    for (was in before.entries) {
        stay[was.id]?.let { behind.getOrPut(last) { mutableListOf() } += it }
        val at = places[was.id]
        // One that something new has brought up is no neighbor any more.
        if (at == null || at < lowest && hasNews(was, rest[at])) continue
        last = was.id
        lowest = maxOf(lowest, at)
    }
    val all = behind[null].orEmpty() + rest.flatMap { listOf(it) + behind[it.id].orEmpty() }
    return InPlace(all, stay.keys)
}

/** The words of a search, without the spaces between them. */
internal fun wordsOf(search: String?): List<String> = search.orEmpty().split(Spaces).filter { it.isNotEmpty() }

private val Spaces = Regex("\\s+")

/** Where a [text] has one of the [words] that somebody searches for, whatever its capitals are. */
internal fun placesOf(
    text: String,
    words: List<String>,
): List<IntRange> {
    if (words.isEmpty()) return emptyList()
    val any = words.sortedByDescending { it.length }.joinToString("|") { Regex.escape(it) }
    return Regex(any, RegexOption.IGNORE_CASE).findAll(text).map { it.range }.toList()
}

/** How a row sounds: first what one sees at its sign, then all of its words. One that has been read says nothing about that. */
internal fun saidOf(
    entry: NockerlInboxEntry,
    isOpen: Boolean,
): String {
    val sign =
        when (entry.state) {
            WAITS -> "Waits for you"
            ARCHIVED -> "Archived"
            READ -> null
            NEW -> if (entry.kind == NockerlInboxKind.FAILED) "Failed" else "New"
        }
    val time = if (isOpen) entry.at else entry.ago
    return listOf(sign, entry.name, entry.flag?.label, entry.outcome, entry.from, time, entry.fresh)
        .filterNot { it.isNullOrBlank() }
        .joinToString()
}

/** What stands there when there is nothing. */
internal fun nothingOf(
    show: NockerlInboxShow,
    search: String?,
): String {
    val words = search?.trim()
    return when {
        !words.isNullOrEmpty() -> "Nothing with \"$words\""
        search != null -> "Nothing found"
        show == NockerlInboxShow.ARCHIVED -> "Nothing archived"
        else -> "Nothing new"
    }
}
