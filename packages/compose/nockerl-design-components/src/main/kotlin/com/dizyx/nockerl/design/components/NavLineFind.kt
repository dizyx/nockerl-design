package com.dizyx.nockerl.design.components

/** An organization with the signs of all its projects. */
internal class NavGroup(
    val name: String,
    val projects: List<NavSign>,
)

/** Something in the list of all projects, and where it belongs when that is not clear by itself. */
internal class NavFound(
    val sign: NavSign,
    val where: String?,
    /** It only stands here because it has no room on the line. */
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
        val known = groups.flatMap { it.projects }.mapTo(mutableSetOf()) { it.id }
        return hidden.filter { it.id !in known }.map { NavFound(it, it.project, isHidden = true) } +
            projects.map { NavFound(it, null) }
    }
    val all =
        groups.flatMap { group -> group.projects.map { NavFound(it, group.name) } } +
            (on.sessions + on.places).map { NavFound(it, it.project) }
    return all
        .filter {
            it.sign.isMeantBy(
                words,
            )
        }.sortedByDescending { it.sign.howWell(words) }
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
