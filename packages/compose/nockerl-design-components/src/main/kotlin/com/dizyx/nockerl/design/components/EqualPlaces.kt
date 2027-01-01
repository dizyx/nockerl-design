package com.dizyx.nockerl.design.components

import androidx.compose.ui.unit.Constraints

/**
 * Places beside each other that are all equally wide. When there is less room than the [least] that each of them needs, fewer
 * stand in a row.
 *
 * @param width how much room there is, or [Constraints.Infinity].
 * @param most never more than these.
 * @param gap between two of them.
 */
internal class EqualPlaces(
    width: Int,
    most: Int,
    least: Int,
    private val gap: Int,
) {
    val room: Int = if (width == Constraints.Infinity) most * (least + gap) - gap else width

    /** So many stand in a row. */
    val beside: Int = ((room + gap) / (least + gap)).coerceIn(1, most)

    fun left(place: Int): Int = place * (room + gap) / beside

    /** What is left over when the room can't be divided goes to the first ones. So the last one ends where the room ends. */
    fun wide(place: Int): Int = left(place + 1) - gap - left(place)
}
