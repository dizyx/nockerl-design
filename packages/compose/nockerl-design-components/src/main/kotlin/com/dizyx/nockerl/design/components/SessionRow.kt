package com.dizyx.nockerl.design.components

import kotlin.math.roundToInt

/*
 * Where the sessions of a row are, when there are more than have room. Only numbers, in pixels from where the row begins,
 * and nothing of Android in them. The web can take them as they are.
 */

/** From where to where something is in a row. The same says how much of the row one sees. */
internal data class RowPiece(
    val from: Int,
    val to: Int,
) {
    val wide: Int get() = to - from
}

/** Where everybody stands in a row, and how long all of it is. */
internal data class RowOfPieces(
    val places: List<RowPiece>,
    val long: Int,
)

/**
 * They stand one behind the other.
 *
 * @param wide how wide each one is.
 * @param part how much of its room each one has. It is less than 1 while somebody comes or goes.
 * @param gap so much is free between two of them.
 */
internal fun inARow(
    wide: List<Int>,
    part: List<Float>,
    gap: Int,
): RowOfPieces {
    var next = 0f
    val places =
        wide.mapIndexed { i, its ->
            val from = next
            next += (its + gap) * part[i]
            RowPiece(from.roundToInt(), maxOf(from, next - gap).roundToInt())
        }
    return RowOfPieces(places, maxOf(0f, next - gap).roundToInt())
}

/** The beginning or the end of a row, as one reads it. */
internal enum class RowEnd { START, END }

/** The largest part of the visible row that a held open chip may take. */
private const val HELD_PART = 0.4

/** How wide a held open chip may stay at an edge: forty percent of what one sees of the row, and at least [least]. */
internal fun mostHeld(
    seen: RowPiece,
    least: Int,
): Int = maxOf(least, (seen.wide * HELD_PART).roundToInt())

/** How wide one sees the open chip: its full width at rest, and pushed narrower by the edge down to [mostHeld]. */
internal fun RowPiece.heldWide(
    seen: RowPiece,
    least: Int,
): Int {
    val held = isHeldAt(seen) ?: return wide
    val most = minOf(wide, mostHeld(seen, least))
    val room = if (held == RowEnd.START) to - seen.from else seen.to - from
    return room.coerceIn(most, wide)
}

/** Where the open one stands, and how wide one sees it. At an edge it gets narrower down to [mostHeld], and never jumps. */
internal fun RowPiece.staysIn(
    seen: RowPiece,
    least: Int,
): RowPiece {
    val shown = heldWide(seen, least)
    val at =
        when (isHeldAt(seen)) {
            RowEnd.START -> seen.from
            RowEnd.END -> seen.to - shown
            null -> from.coerceIn(seen.from, maxOf(seen.from, seen.to - shown))
        }
    return RowPiece(at, at + shown)
}

/** At which edge the open one is held, or nothing when it stands where it belongs. */
internal fun RowPiece.isHeldAt(seen: RowPiece): RowEnd? =
    when {
        from < seen.from -> RowEnd.START
        to > seen.to && wide <= seen.wide -> RowEnd.END
        else -> null
    }

/** How far the row has to go, so that one sees all of this one, and [beside] of whoever stands next to it. */
internal fun RowPiece.comesInto(
    seen: RowPiece,
    beside: Int,
): Int =
    when {
        from - beside < seen.from -> maxOf(0, from - beside)
        to + beside > seen.to -> minOf(from, to + beside - seen.wide).coerceAtLeast(0)
        else -> seen.from
    }

/**
 * At which edge this one is out of view, or nothing when one sees it.
 *
 * @param open the open one. When it is held at an edge, it hides whoever is behind it.
 * @param sign so much of one has to be seen, that one sees the sign in front of its name.
 * @param least the narrowest a held open chip gets at an edge.
 */
internal fun RowPiece.isOutOfView(
    open: RowPiece?,
    seen: RowPiece,
    sign: Int,
    least: Int,
): RowEnd? {
    val held = open?.isHeldAt(seen)
    val takes = if (held != null) open.heldWide(seen, least) else 0
    val first = seen.from + if (held == RowEnd.START) takes else 0
    val last = seen.to - if (held == RowEnd.END) takes else 0
    return when {
        from + sign > last -> RowEnd.END
        from + sign < first -> RowEnd.START
        else -> null
    }
}
