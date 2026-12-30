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

/** Where the open one stands. It never leaves: at the edge it stays, and the others go by behind it. */
internal fun RowPiece.staysIn(seen: RowPiece): RowPiece {
    val at = from.coerceIn(seen.from, maxOf(seen.from, seen.to - wide))
    return RowPiece(at, at + wide)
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
 */
internal fun RowPiece.isOutOfView(
    open: RowPiece?,
    seen: RowPiece,
    sign: Int,
): RowEnd? {
    val held = open?.isHeldAt(seen)
    val first = seen.from + if (held == RowEnd.START) open.wide else 0
    val last = seen.to - if (held == RowEnd.END) open.wide else 0
    return when {
        from + sign > last -> RowEnd.END
        from + sign < first -> RowEnd.START
        else -> null
    }
}
