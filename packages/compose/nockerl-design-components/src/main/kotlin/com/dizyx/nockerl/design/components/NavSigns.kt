package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable

/** What stands on the line. */
@Immutable
internal data class NavSign(
    val kind: NavSignKind,
    val stop: NockerlNavStop,
    /** What one sees when it has no icon. */
    val letters: String = "",
    /** The project of a session, for a screen reader. */
    val project: String? = null,
) {
    val id: String get() = stop.id

    /** Whether it has a page. */
    val leads: Boolean get() = kind != NavSignKind.LOGO && kind != NavSignKind.HEAD && kind != NavSignKind.DOTS

    /** Whether a finger that pulls the line can let go here. */
    val canBeChosen: Boolean get() = leads || kind == NavSignKind.DOTS

    /** Whoever sleeps is gray, and so is the project in front of its sessions. */
    val isQuiet: Boolean
        get() =
            when (kind) {
                NavSignKind.HEAD -> true
                NavSignKind.SESSION, NavSignKind.PROJECT -> weight == NavWeight.SLEEPS
                else -> false
            }

    /** How much it says that somebody has to go there. */
    val weight: NavWeight
        get() =
            when {
                stop.mark == NockerlNavMark.ASKS -> NavWeight.ASKS
                stop.mark == NockerlNavMark.FAILED -> NavWeight.FAILED
                stop.works -> NavWeight.WORKS
                stop.mark == NockerlNavMark.NEW || stop.count > 0 -> NavWeight.NEW
                else -> NavWeight.SLEEPS
            }
}

/** What a sign stands for, and how much of the line is free before and behind its middle. */
internal enum class NavSignKind(
    val free: Double,
) {
    LOGO(20.0),

    /** The open project, when it stands in front of its sessions. It only says whose sessions they are. */
    HEAD(15.0),
    SESSION(15.0),
    PROJECT(15.0),
    DOTS(12.0),
    PLACE(16.0),
}

/** These two are always there. No app has such an id. */
internal val NAV_LOGO = NavSign(NavSignKind.LOGO, NockerlNavStop("nockerl:logo", "Nockerl"))
internal val NAV_DOTS = NavSign(NavSignKind.DOTS, NockerlNavStop("nockerl:dots", "All projects"))

/** Everything that the app has given, with letters for whoever has none. */
@Immutable
internal class NavSigns(
    project: NockerlNavStop,
    sessions: List<NockerlNavStop>,
    others: List<NockerlNavStop>,
    places: List<NockerlNavStop>,
    groups: List<NockerlNavGroup>,
) {
    /** What stands on the line. */
    val on: OnNavLine<NavSign>
    val groups: List<NavGroup>

    init {
        // The letters come from all projects together, so that a sign stays the same whoever stands beside it.
        val known = groups.flatMap { it.projects }
        val all = (known + project + others).distinctBy { it.id }
        val projects = signs(all, NavSignKind.PROJECT, LettersOf.PROJECTS).associateBy { it.id }

        // What the app says about it on the line counts there.
        fun NockerlNavStop.asProject() = projects.getValue(id).copy(stop = this)
        val head = project.asProject()
        this.groups = groups.map { group -> NavGroup(group.name, group.projects.map { it.asProject() }) }
        on =
            OnNavLine(
                head = if (sessions.isEmpty()) head else head.copy(kind = NavSignKind.HEAD),
                sessions = signs(sessions, NavSignKind.SESSION, LettersOf.SESSIONS, inside = project.name),
                others = others.map { it.asProject() },
                places = signs(places, NavSignKind.PLACE, LettersOf.PROJECTS),
            )
    }

    private fun signs(
        stops: List<NockerlNavStop>,
        kind: NavSignKind,
        whose: LettersOf,
        inside: String? = null,
    ): List<NavSign> {
        val letters = lettersOf(stops.map { it.name }, whose, own = stops.map { it.letters })
        return stops.zip(letters) { stop, own -> NavSign(kind, stop, own, inside) }
    }
}
