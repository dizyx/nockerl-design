package com.dizyx.nockerl.design.components

/** An organization with the signs of all its projects. */
internal class NavGroup(
    val id: String,
    val name: String,
    val projects: List<NavSign>,
)

/** Something in the list of all projects. */
internal class NavFound(
    val sign: NavSign,
    /** Its organization, when that is not clear by itself. */
    val where: String?,
    val kind: NavFoundKind,
)

/** In which order they stand there. */
internal enum class NavFoundKind {
    /** It is on the line, but has no room there on this screen. */
    HIDDEN,

    /** One tap puts it on the line. */
    NEW,

    /** One sees it on the line already. */
    ON,
}

/**
 * What stands in the list of all projects. Without [words], these are the projects of the [chosen] organization, and above
 * them whatever has no room on the line. With words it is everything that they mean, in all organizations. Whoever is on the
 * line already comes last.
 */
internal fun findAll(
    words: String,
    chosen: String?,
    on: OnNavLine<NavSign>,
    groups: List<NavGroup>,
    hidden: List<NavSign>,
): List<NavFound> {
    val onLine = (on.projects + on.places).mapTo(mutableSetOf()) { it.id }

    fun NavSign.found(where: String?) = NavFound(this, where, if (id in onLine) NavFoundKind.ON else NavFoundKind.NEW)
    if (words.isBlank()) {
        val projects = groups.firstOrNull { it.id == chosen }?.projects.orEmpty()
        val above = hidden.map { NavFound(it, it.group, NavFoundKind.HIDDEN) }
        return (above + projects.map { it.found(where = null) }).distinctBy { it.sign.id }.sortedBy { it.kind }
    }
    val all = groups.flatMap { it.projects } + on.projects + on.places
    return all
        .distinctBy { it.id }
        .filter { it.isMeantBy(words) }
        .sortedByDescending { it.howWell(words) }
        .map { it.found(it.group) }
        .sortedBy { it.kind }
}

/** Each word is somewhere in the name, or all of it together are its letters. */
private fun NavSign.isMeantBy(words: String): Boolean =
    letters.equals(words.trim(), ignoreCase = true) ||
        words.trim().split(' ').all { stop.name.contains(it, ignoreCase = true) }

/** The letters say it best, and then the beginning of the name. Enter takes the first one of the list. */
private fun NavSign.howWell(words: String): Int =
    when {
        letters.equals(words.trim(), ignoreCase = true) -> 2
        stop.name.startsWith(words.trim(), ignoreCase = true) -> 1
        else -> 0
    }
