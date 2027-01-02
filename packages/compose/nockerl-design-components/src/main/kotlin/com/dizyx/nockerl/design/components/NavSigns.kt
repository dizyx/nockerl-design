package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable

/** What stands on the line. */
@Immutable
internal data class NavSign(
    val kind: NavSignKind,
    val stop: NockerlNavStop,
    /** What one sees when it has neither an icon nor a picture. */
    val letters: String = "",
    /** The organization of a project. Its name stands below the one of the project. */
    val group: String? = null,
) {
    val id: String get() = stop.id

    /** Whether it has a page. */
    val leads: Boolean get() = kind == NavSignKind.PROJECT || kind == NavSignKind.PLACE

    /** Whether a finger that pulls the line can let go here. */
    val canBeChosen: Boolean get() = kind != NavSignKind.LOGO

    /** Whoever sleeps is gray, and so is the plus. */
    val isQuiet: Boolean
        get() =
            when (kind) {
                NavSignKind.PROJECT -> weight == NavWeight.SLEEPS
                NavSignKind.PLUS -> true
                else -> false
            }

    /** How much of the line is free before and behind its middle. */
    val free: Double get() = if (stop.picture != null) AROUND_PICTURE else kind.free

    /** How much it says that somebody has to go there. */
    val weight: NavWeight
        get() =
            when {
                stop.mark == NockerlNavMark.ASKS -> NavWeight.ASKS
                stop.mark == NockerlNavMark.FAILED -> NavWeight.FAILED
                stop.works -> NavWeight.WORKS
                stop.count > 0 -> NavWeight.NEW
                else -> NavWeight.SLEEPS
            }
}

/** These three are the line's own. No app has such an id. */
internal val NAV_LOGO = NavSign(NavSignKind.LOGO, NockerlNavStop("nockerl:logo", "Nockerl"))
internal val NAV_DOTS = NavSign(NavSignKind.DOTS, NockerlNavStop("nockerl:dots", "More projects"))
internal val NAV_PLUS = NavSign(NavSignKind.PLUS, NockerlNavStop("nockerl:plus", "Add a project"))

/**
 * Everything that the app has given, with letters for whoever has none.
 *
 * @param canAdd whether somebody can put a project on the line.
 * @param canClose whether somebody can take one off.
 * @param canMove whether somebody can change their order.
 */
@Immutable
internal class NavSigns(
    projects: List<NockerlNavStop>,
    places: List<NockerlNavStop> = emptyList(),
    groups: List<NockerlNavGroup> = emptyList(),
    canAdd: Boolean = false,
    canClose: Boolean = false,
    val canMove: Boolean = false,
) {
    /** What stands on the line. */
    val on: OnNavLine<NavSign>

    /** What the list of all projects shows. When nobody can put one on the line, only the ones that are there already. */
    val groups: List<NavGroup>

    /** The letters of every project, by its id, also of the ones that nobody can put on the line. */
    val letters: Map<String, String>

    /** Whether there is a plus. */
    val hasPlus: Boolean = canAdd && groups.isNotEmpty()

    /** Whether each project can be taken off. The last one stays, or there would be no page. */
    val hasCrosses: Boolean = canClose && projects.size > 1

    init {
        // The letters come from all projects together, so that a sign stays the same whoever stands beside it.
        val whose = groups.flatMap { group -> group.projects.map { it.id to group.name } }.toMap()
        val all = (groups.flatMap { it.projects } + projects).distinctBy { it.id }
        val signs = all.asSigns(NavSignKind.PROJECT, whose).associateBy { it.id }
        letters = signs.mapValues { it.value.letters }

        // What the app says about it on the line counts there.
        fun NockerlNavStop.asProject() = signs.getValue(id).copy(stop = this)
        val onLine = projects.associateBy { it.id }
        this.groups =
            groups
                .map { group -> group.copy(projects = group.projects.filter { canAdd || it.id in onLine }) }
                .filter { it.projects.isNotEmpty() }
                .map { group ->
                    NavGroup(group.id, group.name, group.projects.map { (onLine[it.id] ?: it).asProject() })
                }
        on = OnNavLine(projects.map { it.asProject() }, places.asSigns(NavSignKind.PLACE, emptyMap()))
    }

    private fun List<NockerlNavStop>.asSigns(
        kind: NavSignKind,
        whose: Map<String, String>,
    ): List<NavSign> {
        val byAge = sortedBy { it.since ?: Long.MAX_VALUE }
        val letters =
            lettersOf(byAge.map { it.name }, groups = byAge.map { whose[it.id] }, own = byAge.map { it.letters })
        val its = byAge.map { it.id }.zip(letters).toMap()
        return map { NavSign(kind, it, its.getValue(it.id), whose[it.id]) }
    }
}

/** "Greenhouse, Garden, works, 2 to read, 1 subagent, waits for an answer". */
internal fun NavSign.said(): String {
    val unread = if (kind == NavSignKind.PLACE) "new" else "to read"
    val subagents = if (stop.subagents == 1) "subagent" else "subagents"
    return listOfNotNull(
        stop.name,
        group,
        "works".takeIf { stop.works },
        "${stop.count} $unread".takeIf { stop.count > 0 },
        "${stop.subagents} $subagents".takeIf { stop.subagents > 0 },
        stop.mark?.said,
    ).joinToString()
}

/** A picture is larger than letters, so the line leaves it more room. */
private const val AROUND_PICTURE = 19.0
