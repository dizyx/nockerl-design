package com.dizyx.nockerl.design.components

import kotlin.math.floor

/*
 * Where each sign stands on the line at the side of an app, and who has no room there. Only numbers, in dp from the
 * beginning of the line, and each of them is the middle of a sign.
 */

/** Everything that wants to stand on the line, in the order of the app. The line never changes that order. */
internal class OnNavLine<T>(
    /** The open project, in front of its sessions. */
    val head: T,
    val sessions: List<T>,
    /** Other projects where something goes on. */
    val others: List<T>,
    /** The pages at the end of the line, like the inbox. */
    val places: List<T>,
)

/** Where they stand. Whoever is [hidden] stands in the list with the names. */
internal class NavLinePlaces<T>(
    val at: Map<T, Double>,
    /** The dots that lead to everything else. */
    val more: Double,
    val hidden: List<T>,
)

/** How much it says that somebody has to be seen. Whoever says least leaves first, when there is no room for all. */
internal enum class NavWeight { SLEEPS, NEW, WORKS, FAILED, ASKS }

/**
 * The line at the side of a wide screen, [length] high. From the top: the logo, the open project with its sessions, the
 * others, and the dots. From the lower end: the places. On a very low screen those stand in the list, too.
 *
 * @param pitch from one sign to the next. With large letters it is more than [NAV_PITCH].
 */
internal fun <T> OnNavLine<T>.downTheSide(
    length: Double,
    pitch: Double = NAV_PITCH,
    isOpen: (T) -> Boolean,
    weight: (T) -> NavWeight,
): NavLinePlaces<T> {
    fun stand(stay: List<T>): Pair<Map<T, Double>, Double> {
        val at = linkedMapOf(head to NAV_FIRST + BELOW_LOGO)
        var last = NAV_FIRST + BELOW_LOGO
        for ((i, group) in listOf(sessions, others).withIndex()) {
            val here = group.filter { it in stay }
            if (i > 0 && here.isNotEmpty()) last += BETWEEN_GROUPS
            for (one in here) at[one] = (last + pitch).also { last = it }
        }
        return at to last + AROUND_DOTS
    }

    val all = sessions + others
    val firstPlace = length - NAV_FIRST - places.lastIndex * pitch
    val hasPlaces = places.isNotEmpty() && NAV_FIRST + BELOW_LOGO + LEAST * pitch + 2 * AROUND_DOTS <= firstPlace
    val end = if (hasPlaces) firstPlace - AROUND_DOTS else length - NAV_FIRST
    val stay = whoStays(all, isOpen, weight) { stand(it).second <= end }
    val (at, more) = stand(stay)
    val atTheEnd = if (hasPlaces) places.mapIndexed { i, place -> place to firstPlace + i * pitch } else emptyList()
    return NavLinePlaces(at + atTheEnd, more, all - stay.toSet() + if (hasPlaces) emptyList() else places)
}

/**
 * The line across the top of a small screen, [length] wide: the open project, its sessions, the others, and at the end the
 * dots. All of them are equally far from each other, and there is no logo and no place.
 */
internal fun <T> OnNavLine<T>.acrossTheTop(
    length: Double,
    pitch: Double = NAV_PITCH,
    isOpen: (T) -> Boolean,
    weight: (T) -> NavWeight,
): NavLinePlaces<T> {
    val all = sessions + others
    val steps = floor((length - 2 * NAV_FIRST_ACROSS) / pitch).coerceAtLeast(2.0)
    val step = (length - 2 * NAV_FIRST_ACROSS) / steps
    val stay = whoStays(all, isOpen, weight) { it.size < steps }
    val at =
        (listOf(head) + all.filter { it in stay }).withIndex().associate { (i, one) ->
            one to
                NAV_FIRST_ACROSS + i * step
        }
    return NavLinePlaces(at, length - NAV_FIRST_ACROSS, all - stay.toSet() + places)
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

/** The first sign from the top, and the last one from the lower end. The open project stands so far below the logo. */
internal const val NAV_FIRST = 34.0
private const val BELOW_LOGO = 50.0

/** So much more is free between two groups. */
private const val BETWEEN_GROUPS = 14.0

/** The dots are low, so they stand closer to what is above and below them. */
private const val AROUND_DOTS = 44.0

/** With less than so many signs beside the places, those are not worth their room. */
private const val LEAST = 4

/** The first and the last sign of the line across the top. */
internal const val NAV_FIRST_ACROSS = 30.0
