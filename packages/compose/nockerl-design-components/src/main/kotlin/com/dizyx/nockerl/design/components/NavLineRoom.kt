package com.dizyx.nockerl.design.components

import kotlin.math.floor

/*
 * Where each sign stands on the line at the side of an app, and who has no room there. Only numbers, in dp from the
 * beginning of the line, and each of them is the middle of a sign.
 */

/** Everything that wants to stand on the line, in the order of the app. The line never changes that order. */
internal class OnNavLine<T>(
    val projects: List<T>,
    /** The pages at the end of the line, like the inbox. */
    val places: List<T>,
)

/** Where they stand. Whoever is [hidden] stands in a list. */
internal class NavLinePlaces<T>(
    val at: Map<T, Double>,
    val hidden: List<T>,
    /** The dots for whoever has no room, and the plus for one more project. */
    val dots: Double? = null,
    val plus: Double? = null,
    /** The first project stands below the logo, when that has room. */
    val hasLogo: Boolean = false,
)

/** How much it says that somebody has to be seen. Whoever says least leaves first, when there is no room for all. */
internal enum class NavWeight { SLEEPS, NEW, WORKS, FAILED, ASKS }

/**
 * The line at the side of a wide screen, [length] high. From the top: the logo, the projects and the plus. From the lower
 * end: the places. With too little room the logo leaves first, and then whoever says least. The dots stand for them. On a
 * very low screen the places stand in the list, too.
 *
 * @param pitch from one sign to the next. With large letters it is more than [NAV_PITCH].
 * @param hasPlus whether somebody can add a project.
 */
internal fun <T> OnNavLine<T>.downTheSide(
    length: Double,
    pitch: Double = NAV_PITCH,
    hasPlus: Boolean = false,
    isOpen: (T) -> Boolean,
    weight: (T) -> NavWeight,
): NavLinePlaces<T> {
    val firstPlace = length - NAV_FIRST - places.lastIndex * pitch
    val hasPlaces = places.isNotEmpty() && NAV_FIRST + LEAST * pitch + BEFORE_PLACES <= firstPlace
    val end = if (hasPlaces) firstPlace - BEFORE_PLACES else length - NAV_FIRST
    val inList = if (hasPlaces) emptyList() else places

    fun hasRoom(
        signs: Int,
        first: Double,
    ): Boolean {
        val hasDots = signs < projects.size || inList.isNotEmpty()
        val all = signs + listOf(hasDots, hasPlus).count { it }
        return first + (all - 1) * pitch <= end
    }

    val hasLogo = hasRoom(projects.size, NAV_FIRST + BELOW_LOGO)
    val first = if (hasLogo) NAV_FIRST + BELOW_LOGO else NAV_FIRST
    val stay = whoStays(projects, isOpen, weight) { hasRoom(it.size, first) }
    val hidden = projects.filter { it !in stay } + inList
    val at = stay.withIndex().associateTo(linkedMapOf()) { (i, one) -> one to first + i * pitch }
    if (hasPlaces) places.forEachIndexed { i, place -> at[place] = firstPlace + i * pitch }
    val next = first + stay.size * pitch
    val dots = next.takeIf { hidden.isNotEmpty() }
    val plus = if (dots == null) next else next + pitch
    return NavLinePlaces(at, hidden, dots, plus.takeIf { hasPlus }, hasLogo)
}

/**
 * The line across the top of a small screen, [length] wide: the projects, and at the end the dots, which lead to all names.
 * All of them are equally far from each other. There is no logo, no plus and no place, because those stand with the names.
 */
internal fun <T> OnNavLine<T>.acrossTheTop(
    length: Double,
    pitch: Double = NAV_PITCH,
    isOpen: (T) -> Boolean,
    weight: (T) -> NavWeight,
): NavLinePlaces<T> {
    val steps = floor((length - 2 * NAV_FIRST_ACROSS) / pitch).coerceAtLeast(1.0)
    val step = (length - 2 * NAV_FIRST_ACROSS) / steps
    val stay = whoStays(projects, isOpen, weight) { it.size <= steps }
    val at = stay.withIndex().associate { (i, one) -> one to NAV_FIRST_ACROSS + i * step }
    return NavLinePlaces(at, projects.filter { it !in stay } + places, dots = length - NAV_FIRST_ACROSS)
}

/** Whoever says least leaves first, and of those the last one. The open one stays, however little room there is. */
private fun <T> whoStays(
    all: List<T>,
    isOpen: (T) -> Boolean,
    weight: (T) -> NavWeight,
    hasRoom: (List<T>) -> Boolean,
): List<T> {
    val stay = all.toMutableList()
    while (!hasRoom(stay)) {
        val next = stay.filterNot(isOpen).asReversed().minByOrNull(weight) ?: break
        stay.remove(next)
    }
    return stay
}

/** From one sign to the next: as large as something that a finger hits. */
internal const val NAV_PITCH = 48.0

/** The first sign from the top, and the last one from the lower end. The first project stands so far below the logo. */
internal const val NAV_FIRST = 34.0
private const val BELOW_LOGO = 50.0

/** So much is at least between the last sign from the top and the first place. */
private const val BEFORE_PLACES = 46.0

/** With less than so many signs beside the places, those are not worth their room. */
private const val LEAST = 4

/** The first and the last sign of the line across the top. */
internal const val NAV_FIRST_ACROSS = 30.0

/** Whatever stands beside the last one ends so far behind its middle, and so 4 before the edge. */
internal const val NAV_LAST_REACHES = NAV_FIRST_ACROSS - 4
