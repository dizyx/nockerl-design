package com.dizyx.nockerl.design.components

import kotlin.math.acos
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sin
import kotlin.math.tan

/*
 * What the filter at the lower edge of a page looks like in each moment. At rest it is a pill, and open it is a card. In
 * between it is a mountain that comes out of the upper edge of the pill: its tip rises first, then its shoulders, then the
 * corners of the card.
 *
 * It always has the same seven corners. While it moves, it is made of eleven flat triangles between them, and at rest it is
 * one even ground.
 *
 * Everything here is in dp. The middle of its lower edge is 0, 0, and up is negative, as in every drawing. The web has the
 * same numbers, and both have the same tests.
 */

/** So high the pill is. */
internal const val PILL_HIGH = 52.0

/** Where its corners want to be. What is on both sides is given once, as how far it is away from the middle. */
internal data class FilterForm(
    /** The two lower corners. */
    val bottom: Double,
    /** The two upper corners, and how high they are. */
    val top: Double,
    val corner: Double,
    /** The two shoulders between a corner and the tip, and how high they are. */
    val shoulder: Double,
    val high: Double,
    /** The tip. It begins where somebody has tapped, and that can be beside the middle. */
    val tipX: Double,
    val tip: Double,
    /** How round the four outer corners are. A tip and a shoulder never are. */
    val radius: Double,
)

internal data class FilterPoint(
    val x: Double,
    val y: Double,
)

/**
 * The seven corners, from the lower left one with the clock: lower left, upper left, shoulder, tip, shoulder, upper right,
 * lower right.
 *
 * A side never bends inwards. While a shoulder rises faster than the corner below it, that corner lies on the straight way
 * down from the shoulder, or from the tip. Otherwise the round end of the pill would stick out below it, like the foot of a
 * bell.
 */
internal fun FilterForm.corners(): List<FilterPoint> {
    val peak = FilterPoint(tipX, -tip)

    fun side(way: Int): List<FilterPoint> {
        val low = way * bottom
        val beside = FilterPoint(way * shoulder + tipX * 0.4, -high)

        // Where the straight way from up there down to the lower corner is as high as the upper corner.
        fun onTheWay(from: FilterPoint) = way * (low + corner / -from.y * (from.x - low))
        var most = top
        if (high > corner + HIGHER) most = max(most, onTheWay(beside))
        if (tip > corner + HIGHER) most = max(most, onTheWay(peak))
        return listOf(FilterPoint(low, 0.0), FilterPoint(way * most, -corner), beside)
    }
    return side(-1) + peak + side(1).reversed()
}

/** One that is not higher than the corner lies on the upper edge, and has no slope down to it. */
private const val HIGHER = 0.01

/** A corner: where the round part begins, its middle, where it ends, and how round it is. One that is not is one point. */
private class Round(
    val from: FilterPoint,
    val middle: FilterPoint = from,
    val to: FilterPoint = from,
    val radius: Double = 0.0,
) {
    /** The round part up to [end]. */
    fun arc(end: FilterPoint): OutlinePiece? =
        if (radius > 0) OutlinePiece.Arc(radius, clockwise = true, end.x, end.y) else null
}

/** Whether the corner with this number is round: only the four outer ones are. */
private fun isRound(corner: Int): Boolean = corner !in 2..4

/** All corners. A side that is too short for two round corners is shared by both. */
private fun List<FilterPoint>.rounds(radius: Double): List<Round> =
    mapIndexed { i, at ->
        if (!isRound(i) || radius <= 0) return@mapIndexed Round(at)

        // The direction there, with a length of 1, and how much room the corner has on that side.
        fun toward(other: Int): Pair<FilterPoint, Double> {
            val (x, y) = this[other].x - at.x to this[other].y - at.y
            val long = hypot(x, y).takeIf { it != 0.0 } ?: 1.0
            return FilterPoint(x / long, y / long) to if (isRound(other)) long / 2 else long
        }
        val (back, before) = toward((i + size - 1) % size)
        val (on, after) = toward((i + 1) % size)
        val half = acos((back.x * on.x + back.y * on.y).coerceIn(-0.999, 0.999)) / 2
        val far = min(radius / tan(half), min(before, after))
        val its = far * tan(half)
        // Its middle lies on the line that halves the corner.
        val (x, y) = back.x + on.x to back.y + on.y
        val deep = (its / sin(half) - its) / (hypot(x, y).takeIf { it != 0.0 } ?: 1.0)
        Round(
            from = FilterPoint(at.x + back.x * far, at.y + back.y * far),
            middle = FilterPoint(at.x + x * deep, at.y + y * deep),
            to = FilterPoint(at.x + on.x * far, at.y + on.y * far),
            radius = its,
        )
    }

private fun line(to: FilterPoint) = OutlinePiece.Line(to.x, to.y)

/** The line around these corners. Only the four outer ones are round. */
internal fun List<FilterPoint>.outline(radius: Double): List<OutlinePiece> =
    rounds(radius).flatMap { listOfNotNull(line(it.from), it.arc(it.to)) }

/**
 * One of the flat triangles that it is made of while it moves.
 *
 * @property corners from 0 to 6 they are the corners of the outline with the clock, and then the three inside.
 * @property light how much light falls on it, from 1 when it is turned to the light, to -1.
 */
internal class FilterTriangle(
    val corners: List<Int>,
    val light: Double,
)

internal val FILTER_TRIANGLES =
    listOf(
        FilterTriangle(listOf(0, 1, 7), 0.42),
        FilterTriangle(listOf(1, 2, 7), 0.95),
        FilterTriangle(listOf(2, 3, 7), 0.6),
        FilterTriangle(listOf(3, 8, 7), 0.12),
        FilterTriangle(listOf(3, 4, 8), -0.35),
        FilterTriangle(listOf(4, 5, 8), 0.3),
        FilterTriangle(listOf(5, 6, 8), -0.85),
        FilterTriangle(listOf(6, 9, 8), -0.5),
        FilterTriangle(listOf(7, 8, 9), -0.12),
        FilterTriangle(listOf(0, 7, 9), 0.22),
        FilterTriangle(listOf(6, 0, 9), -0.68),
    )

/** Three points inside, each as a part of the way from the left to the right, and from the lower edge to the upper one. */
private val INSIDE = listOf(FilterPoint(0.29, 0.52), FilterPoint(0.7, 0.62), FilterPoint(0.56, 0.2))

/**
 * The [FILTER_TRIANGLES], in the same order. At a round corner, a triangle ends on the round line and not beyond it.
 */
internal fun List<FilterPoint>.triangles(radius: Double): List<List<OutlinePiece>> {
    val rounds = rounds(radius)

    fun on(
        from: FilterPoint,
        to: FilterPoint,
        part: Double,
    ) = FilterPoint(from.x + (to.x - from.x) * part, from.y + (to.y - from.y) * part)
    val inside = INSIDE.map { on(on(this[0], this[6], it.x), on(this[1], this[5], it.x), it.y) }

    fun at(corner: Int) = rounds.getOrNull(corner)?.middle ?: inside[corner - rounds.size]
    return FILTER_TRIANGLES.map { triangle ->
        val (first, second, third) = triangle.corners
        val (one, other) = rounds.getOrNull(first) to rounds.getOrNull(second)
        // Between two neighbors, its side is the outline itself.
        val isOutside = one != null && other != null && second == (first + 1) % rounds.size
        val side =
            if (isOutside) {
                listOfNotNull(one.arc(one.to), line(other.from), other.arc(other.middle))
            } else {
                listOf(line(at(second)))
            }
        listOf(line(at(first))) + side + line(at(third))
    }
}

/**
 * Where something stands in the card.
 *
 * @property x its middle beside the middle of the card.
 * @property y how far its lower edge is above the one of the card.
 */
internal data class FilterBox(
    val x: Double,
    val y: Double,
    val wide: Double,
    val high: Double,
)

/** How high the outline is there. */
private fun List<FilterPoint>.highAt(x: Double): Double {
    var most = 0.0
    for (i in 1..lastIndex) {
        val (from, to) = this[i - 1] to this[i]
        if (x < min(from.x, to.x) || x > max(from.x, to.x)) continue
        val y = if (from.x == to.x) min(from.y, to.y) else from.y + (to.y - from.y) * (x - from.x) / (to.x - from.x)
        most = max(most, -y)
    }
    return most
}

/**
 * How much one sees of something in the card, from 0 to 1. It comes as soon as the outline has gone over all of it, so no
 * word is ever cut off at the edge of the mountain.
 */
internal fun List<FilterPoint>.sees(box: FilterBox): Double {
    val lowest = min(highAt(box.x - box.wide / 2), highAt(box.x + box.wide / 2))
    return ((lowest - box.y - box.high) / ALL_THERE_AT).coerceIn(0.0, 1.0)
}

/** Something is all there when so much is free above it. */
private const val ALL_THERE_AT = 10.0
