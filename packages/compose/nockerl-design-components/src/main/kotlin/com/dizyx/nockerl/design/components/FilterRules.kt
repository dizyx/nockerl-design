package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable

/*
 * What somebody chooses in the filter of a page, and what he finds when he types. The web has the same rules, and both
 * have the same tests.
 */

/** Something that somebody can choose. Without an [id], it is "All". */
@Immutable
internal data class FilterPick(
    val what: FilterWhat,
    val id: String? = null,
)

internal enum class FilterWhat { KIND, GROUP, PROJECT }

/** A project with everything that one sees of it. */
@Immutable
internal data class FilterProject(
    val id: String,
    val name: String,
    /** What stands beside its sign. */
    val calls: String,
    val group: String?,
    val letters: String,
    val picture: (@Composable () -> Unit)?,
    val works: Boolean,
)

/** The same choice is the same in whichever order the projects came. */
internal fun NockerlFilterValue.isSame(other: NockerlFilterValue): Boolean =
    kind == other.kind && group == other.group && projects.toSet() == other.projects.toSet()

internal val NockerlFilterValue.isAll: Boolean get() = isSame(NockerlFilterValue())

/** Several projects are chosen. From then on every tap adds one, or takes one away. */
internal val NockerlFilterValue.hasSeveral: Boolean get() = projects.size > 1

/** What the page shows when somebody rests on something: that one, and what is chosen besides it. */
internal fun NockerlFilterValue.with(pick: FilterPick): NockerlFilterValue =
    when (pick.what) {
        FilterWhat.KIND -> copy(kind = pick.id)
        FilterWhat.GROUP -> NockerlFilterValue(kind, group = pick.id)
        FilterWhat.PROJECT -> NockerlFilterValue(kind, projects = listOfNotNull(pick.id))
    }

/**
 * What is chosen after a tap. A tap on what is chosen takes it away again, apart from a kind: there, "All" does that.
 *
 * @param adds whether it is for one more project.
 */
internal fun NockerlFilterValue.after(
    pick: FilterPick,
    adds: Boolean = false,
): NockerlFilterValue {
    if (pick.what == FilterWhat.PROJECT && pick.id != null && (adds || hasSeveral)) {
        return NockerlFilterValue(kind, projects = if (pick.id in projects) projects - pick.id else projects + pick.id)
    }
    val next = with(pick)
    return if (pick.what != FilterWhat.KIND && next.isSame(this)) NockerlFilterValue(kind) else next
}

/** Which kind has the outline. */
internal val NockerlFilterValue.pickOfKind: FilterPick get() = FilterPick(FilterWhat.KIND, kind)

/** Whose outline is the other one. With several projects, each has one of its own. */
internal val NockerlFilterValue.pickOfWhose: FilterPick?
    get() =
        when {
            hasSeveral -> null
            projects.isNotEmpty() -> FilterPick(FilterWhat.PROJECT, projects.single())
            else -> FilterPick(FilterWhat.GROUP, group)
        }

/**
 * What one sees of each project.
 *
 * @param letters the ones that they have on the line around the page. Without a line, they come from the same rules.
 */
internal fun List<NockerlFilterProject>.seen(
    groups: List<NockerlFilterGroup>,
    letters: Map<String, String> = emptyMap(),
): List<FilterProject> {
    val stops = associate { it.id to NockerlNavStop(it.id, it.name, it.letters, since = it.since) }
    val navGroups =
        groups.map { group ->
            NockerlNavGroup(group.label, filter { it.group == group.id }.map { stops.getValue(it.id) })
        }
    val made = nockerlLetters(stops.values.toList(), navGroups)
    return map {
        val its = it.letters ?: letters[it.id] ?: made[it.id].orEmpty()
        // When only the letters would be left of a name, all of it stands there.
        val isOnlyLetters = it.picture == null && it.short == its
        val calls = it.short?.takeUnless { short -> short.isEmpty() || isOnlyLetters } ?: it.name
        FilterProject(it.id, it.name, calls, it.group, its, it.picture, it.works)
    }
}

/** So many stand below "All" on a phone. */
internal const val FILTER_LAST = 6

/**
 * The ones that were used last. The newest one stands at the end, where the thumb is. When there are fewer, others from the
 * beginning stand in front of them.
 *
 * @param last their ids, the newest one first.
 */
internal fun List<FilterProject>.lastOnes(last: List<String>): List<FilterProject> {
    val used = last.distinct().mapNotNull { id -> firstOrNull { it.id == id } }.take(FILTER_LAST)
    return (this - used.toSet()).take(FILTER_LAST - used.size) + used.reversed()
}

/** How well a name fits to what somebody has typed: it begins with that, one of its words does, or it is somewhere in it. */
private fun FilterProject.howWell(words: String): Int {
    val (all, short) = name.lowercase() to calls.lowercase()
    return when {
        all.startsWith(words) || short.startsWith(words) || letters.lowercase() == words -> 3
        all.split(BETWEEN_WORDS).any { it.startsWith(words) } -> 2
        words in all -> 1
        else -> 0
    }
}

/** Who is meant, the best one first. Enter takes that one. Without words, nobody is. */
internal fun List<FilterProject>.find(words: String): List<FilterProject> {
    val said = words.trim().lowercase()
    if (said.isEmpty()) return emptyList()
    return map { it to it.howWell(said) }.filter { it.second > 0 }.sortedByDescending { it.second }.map { it.first }
}

/** What the filter is for a screen reader: "Filter, 3 widgets, Code, Design". */
internal fun NockerlFilterValue.said(
    filter: String,
    number: String,
    kinds: List<NockerlFilterKind>,
    groups: List<NockerlFilterGroup>,
    all: List<FilterProject>,
): String {
    val names = projects.mapNotNull { id -> all.firstOrNull { it.id == id }?.calls }
    val (ofKind, ofGroup) = kinds.firstOrNull { it.id == kind }?.label to groups.firstOrNull { it.id == group }?.label
    return (listOfNotNull(filter, number, ofKind, ofGroup) + names).joinToString()
}

private val BETWEEN_WORDS = Regex("""\s+""")
