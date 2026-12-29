package com.dizyx.nockerl.design.components

/** An organization with the signs of all its projects. */
internal class NavGroup(
    val name: String,
    val projects: List<NavSign>,
)

/** Something in the list of all projects. */
internal class NavFound(
    val sign: NavSign,
    /** Its organization, when that is not clear by itself. */
    val where: String?,
    /** It stands above all others, because it has no room on the line. */
    val isHidden: Boolean = false,
)

/**
 * What stands in the list of all projects. Without [words], these are the projects of the [chosen] organization, and above
 * them whatever has no room on the line. With words it is everything that they mean, in all organizations.
 */
internal fun findAll(
    words: String,
    chosen: String?,
    on: OnNavLine<NavSign>,
    groups: List<NavGroup>,
    hidden: List<NavSign>,
): List<NavFound> {
    if (words.isBlank()) {
        val projects = groups.firstOrNull { it.name == chosen }?.projects.orEmpty()
        val above = hidden.mapTo(mutableSetOf()) { it.id }
        return hidden.map { NavFound(it, it.group, isHidden = true) } +
            projects.filter { it.id !in above }.map { NavFound(it, null) }
    }
    val all =
        groups.flatMap { group -> group.projects.map { NavFound(it, group.name) } } +
            (on.projects + on.places).map { NavFound(it, it.group) }
    return all
        .filter { it.sign.isMeantBy(words) }
        .sortedByDescending { it.sign.howWell(words) }
        .distinctBy { it.sign.id }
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
