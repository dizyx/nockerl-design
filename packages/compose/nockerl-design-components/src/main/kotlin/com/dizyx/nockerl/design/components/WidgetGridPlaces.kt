package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import kotlin.math.abs
import kotlin.math.floor
import kotlin.math.hypot

/*
 * The places on a page with widgets: how many stand beside each other, and where each one stands. Only numbers, all of them
 * in dp, and the same ones as on the web.
 */

/**
 * How much of the page one takes.
 *
 * @property small somebody has made it larger, and this is its shape otherwise. So it stays in the row in which it stands
 *   then.
 */
internal data class GridTakes(
    val shape: NockerlWidgetShape,
    val small: NockerlWidgetShape? = null,
)

/** Which column and which row, both from 0. */
internal data class GridPlace(
    val across: Int,
    val down: Int,
)

/** How many columns and how many rows it takes. */
internal data class GridSpan(
    val across: Int,
    val down: Int,
)

/**
 * What a grid has room for.
 *
 * @property many so many stand beside each other.
 * @property gap so much is between two of them, also between one row and the next.
 * @property side how wide one is.
 */
internal data class GridRoom(
    val many: Int,
    val gap: Float,
    val side: Float,
)

/** A grid that is narrower than this is on a phone. There, always two stand beside each other, and a little closer. */
internal const val WIDE_FROM = 560f

/** Below this, two would be too narrow to read. Then they stand one below the other. */
private const val TWO_FROM = 252f

/** Everywhere else, as many as have so much room, and so many at most. */
private const val LEAST_SIDE = 200f
internal const val MOST_BESIDE = 16

private const val BETWEEN_ON_PHONE = 12f
private const val BETWEEN_ON_WIDE = 16f

/** From this width on, so many stand beside each other. */
internal fun wideFor(many: Int): Float = many * LEAST_SIDE + (many - 1) * BETWEEN_ON_WIDE

/** What a grid of this width has room for. */
internal fun gridRoom(wide: Float): GridRoom {
    val isPhone = wide < WIDE_FROM
    val gap = if (isPhone) BETWEEN_ON_PHONE else BETWEEN_ON_WIDE
    val many =
        when {
            wide < TWO_FROM -> 1
            isPhone -> 2
            else -> floor((wide + gap) / (LEAST_SIDE + gap)).toInt().coerceIn(2, MOST_BESIDE)
        }
    return GridRoom(many, gap, side = maxOf(0f, wide - (many - 1) * gap) / many)
}

internal fun spanOf(
    shape: NockerlWidgetShape,
    many: Int,
): GridSpan =
    GridSpan(
        across = if (shape.isWide) minOf(2, many) else 1,
        down = if (shape.isTall) 2 else 1,
    )

private val NockerlWidgetShape.isWide get() = this == WIDE || this == LARGE
private val NockerlWidgetShape.isTall get() = this == TALL || this == LARGE

/** How a card looks that [grows]: as wide and as high as one of both. A tall one that gets wider is large. */
internal fun largerOf(
    shape: NockerlWidgetShape,
    grows: NockerlWidgetShape,
): NockerlWidgetShape {
    val isTall = shape.isTall || grows.isTall
    return if (shape.isWide || grows.isWide) {
        if (isTall) LARGE else WIDE
    } else {
        if (isTall) TALL else SQUARE
    }
}

/**
 * Where they stand, in this order, with so [many] beside each other. Each one goes to the first place that has room for it,
 * from the beginning of a row to its end, and then to the next row. So a small one goes up into what a wide one before it has
 * left free, and there is a hole only when nobody behind it fits in there.
 *
 * **One that somebody has made larger keeps its row.** It grows from the place where it stands when it is small, and at the
 * end of a row toward its beginning. Whoever is in its way goes behind it. It stands farther down only when that is not
 * possible: when another large one is there, or one that begins higher up.
 */
internal fun placesIn(
    those: List<GridTakes>,
    many: Int,
): List<GridPlace> = GridFields(those, many).places()

/** How many rows they need. */
internal fun rowsFor(
    those: List<GridTakes>,
    many: Int,
): Int = placesIn(those, many).zip(those).maxOfOrNull { (place, one) -> place.down + spanOf(one.shape, many).down } ?: 0

/** Whoever reads the page comes to them in this order. */
private val AsRead = compareBy(GridPlace::down, GridPlace::across)

/**
 * Their numbers in the list, in the order that one sees. It is another order than the one of the list when a small one has
 * gone up.
 */
internal fun seenOrder(places: List<GridPlace>): List<Int> =
    places.indices.sortedWith { one, other -> AsRead.compare(places[one], places[other]) }

/** Where one more of them would stand: in front of the first one, in front of the second one, and so on, and behind the last. */
internal fun placesAmong(
    others: List<GridTakes>,
    its: GridTakes,
    many: Int,
): List<GridPlace> =
    (0..others.size).map { at ->
        placesIn(others.take(at) + its + others.drop(at), many)[at]
    }

/**
 * Which of these [places] is the closest one, for a card whose corner somebody holds at ([across], [down]). Until [now] it
 * was at that one, and ties keep the number closest to [now] so the others move least.
 */
internal fun closestAmong(
    places: List<GridPlace>,
    across: Double,
    down: Double,
    now: Int,
): Int {
    val far = places.map { hypot(it.across - across, it.down - down) }
    return places.indices.minWith(compareBy<Int> { far[it] }.thenBy { abs(it - now) })
}

/** A step with the keyboard. [BACK] is the one before it, on the left when a page reads from left to right. */
internal enum class GridStep { BACK, ON, UP, DOWN, FIRST, LAST }

/** Which of these [places] comes next, for a card that is at number [now] of them. At an edge, it stays. */
internal fun stepAmong(
    places: List<GridPlace>,
    now: Int,
    step: GridStep,
): Int {
    val from = places[now]
    val isBack = step == GridStep.BACK || step == GridStep.UP || step == GridStep.FIRST
    val isInColumn = step == GridStep.UP || step == GridStep.DOWN
    val isFar = step == GridStep.FIRST || step == GridStep.LAST

    fun reads(
        one: GridPlace,
        other: GridPlace,
    ): Int = AsRead.compare(one, other)

    fun ahead(i: Int): Int =
        (if (isBack) -1 else 1) * if (isInColumn) places[i].down - from.down else reads(places[i], from)

    fun beside(i: Int): Int = abs(places[i].across - from.across)

    val next = places.indices.filter { ahead(it) > 0 }
    val comesFirst =
        Comparator<Int> { one, other ->
            if (isInColumn) {
                val b = beside(one) - beside(other)
                if (b != 0) b else ahead(one) - ahead(other)
            } else {
                (if (isBack == isFar) 1 else -1) * reads(places[one], places[other])
            }
        }.thenBy { abs(it - now) }
    return next.minWithOrNull(comesFirst) ?: now
}

/**
 * All of them after this one has gone to place [to] of those that are [shown]. It stands right behind the one that is before
 * it on the page. So whoever a filter hides stays where he is. When nothing changes, it is the same list.
 */
internal fun orderAfter(
    all: List<String>,
    shown: List<String>,
    id: String,
    to: Int,
): List<String> {
    val from = shown.indexOf(id)
    if (from < 0 || from == to) return all
    val others = shown.filter { it != id }
    if (others.isEmpty()) return all
    val rest = all.filter { it != id }
    val before = others.getOrNull(to - 1)
    val at = if (before == null) rest.indexOf(others.first()) else rest.indexOf(before) + 1
    return rest.take(at) + id + rest.drop(at)
}

/** The fields of a page, and who has them. They have numbers, along the rows. */
private class GridFields(
    private val those: List<GridTakes>,
    private val many: Int,
) {
    private val spans = those.map { spanOf(it.shape, many) }
    private val places = arrayOfNulls<GridPlace>(those.size)
    private val whose = mutableMapOf<Int, Int>()

    /** All before this one are taken. */
    private var first = 0

    fun places(): List<GridPlace> {
        val waiting = ArrayDeque(those.indices.toList())
        while (waiting.isNotEmpty()) {
            val i = waiting.removeFirst()
            val small = those[i].small
            if (small == null) {
                take(i, freeFor(spans[i]))
            } else {
                val (place, away) = placeOfLarge(freeFor(spanOf(small, many)), spans[i])
                for (one in away) whose.keys.removeAll(fieldsOf(places[one]!!, spans[one]).toSet())
                waiting.addAll(0, away)
                first = 0
                take(i, place)
            }
        }
        return places.map { it!! }
    }

    private fun take(
        i: Int,
        place: GridPlace,
    ) {
        places[i] = place
        for (field in fieldsOf(place, spans[i])) whose[field] = i
        while (first in whose) first++
    }

    private fun fieldsOf(
        place: GridPlace,
        span: GridSpan,
    ): List<Int> =
        (0 until span.down).flatMap { y ->
            (0 until span.across).map { x -> (place.down + y) * many + place.across + x }
        }

    private fun freeFor(span: GridSpan): GridPlace =
        generateSequence(first) { it + 1 }
            .map { GridPlace(it % many, it / many) }
            .first { place -> place.across + span.across <= many && fieldsOf(place, span).none { it in whose } }

    /** The first place from there on where a large one can stand, and who has to go for it. */
    private fun placeOfLarge(
        from: GridPlace,
        span: GridSpan,
    ): Pair<GridPlace, List<Int>> =
        generateSequence(0) { it + 1 }
            .map { step -> GridPlace(from.across - step % 2, from.down + step / 2) }
            .firstNotNullOf { place -> inTheWay(place, span)?.let { place to it } }

    /** Who would have to go for a large one. Nothing, where it can't stand. */
    private fun inTheWay(
        place: GridPlace,
        span: GridSpan,
    ): List<Int>? {
        if (place.across < 0 || place.across + span.across > many) return null
        val others = fieldsOf(place, span).mapNotNull(whose::get).distinct().sorted()
        return others.takeIf { all -> all.all { those[it].small == null && places[it]!!.down >= place.down } }
    }
}
