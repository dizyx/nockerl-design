package com.dizyx.nockerl.design.components

import kotlin.math.max
import kotlin.math.min

/*
 * Where each photo of a strip stands. What has no room there becomes a thin edge: at the start what has gone by, at the
 * end what is still to come, like in a stack of cards. So one always sees how many there are.
 *
 * Here are only numbers, in dp. The web has the same few lines, and both have the same table as their test.
 */

/** How high all photos of a strip are, and how far they are apart. */
internal const val PHOTO_HIGH = 132.0
private const val BETWEEN = 6.0

/** No place is wider than that, no photo alone is higher, and each place is at least so large that a finger hits it. */
private const val WIDEST = 288.0
private const val HIGHEST = 256.0
private const val LEAST = 44.0

/** How wide the edge of a photo without room is, and how far it is away from the next one. */
private const val EDGE_WIDE = 7.0
private const val NEAR = 3.0
private const val ONE_EDGE = EDGE_WIDE + NEAR

/** How large something is. */
internal data class Extent(
    val width: Double,
    val height: Double,
)

/** How large the place of a photo is, and how large the photo itself is in the middle of it. */
internal data class PhotoRoom(
    val width: Double,
    val height: Double,
    val photo: Extent,
)

/**
 * The place of a photo in a strip, or of one alone. It keeps its shape and is never cut off, so a very wide one has
 * free room above and below it, and a very narrow one at both sides. In a strip, a small one gets as high as the others.
 */
internal fun roomFor(
    size: Extent,
    isAlone: Boolean,
): PhotoRoom {
    val high = if (isAlone) HIGHEST else PHOTO_HIGH
    val most = if (isAlone) 1.0 else Double.POSITIVE_INFINITY
    val part = minOf(most, WIDEST / size.width, high / size.height)
    val photo = Extent(size.width * part, size.height * part)
    return PhotoRoom(max(LEAST, photo.width), if (isAlone) max(LEAST, photo.height) else high, photo)
}

/**
 * Where the piece of a photo that one sees begins and ends, from the start of the strip.
 *
 * @param shift how far the photo is moved toward the start in that piece.
 */
internal data class PhotoPlace(
    val from: Double,
    val to: Double,
    val shift: Double,
)

/** Where all of them stand in a strip that is [room] wide, when it has moved on by [by]. */
internal fun placesOf(
    widths: List<Double>,
    room: Double,
    by: Double,
): List<PhotoPlace> {
    var next = -by
    return widths.mapIndexed { i, width ->
        val (start, end) = next to next + width
        next = end + BETWEEN
        // At the start it stands behind the edges of all that have gone, and at the end before the edges of all to come.
        val (first, last) = i * ONE_EDGE to room - (widths.lastIndex - i) * ONE_EDGE
        val from = min(max(start, first), last - EDGE_WIDE)
        val to = max(min(end, last), first + EDGE_WIDE)
        PhotoPlace(from, to, min(0.0, max(start - from, to - from - width)))
    }
}

/** How wide all of them are beside each other. */
internal fun together(widths: List<Double>): Double = widths.sumOf { it + BETWEEN } - BETWEEN

/** How far the strip can move: until the last photo stands at its end. */
internal fun mostOf(
    widths: List<Double>,
    room: Double,
): Double = max(0.0, together(widths) - room)

/**
 * How far it has to move until this photo is the first whole one. Nobody notices less than a few dp, so the last step
 * goes to the end at once.
 */
internal fun stopAt(
    widths: List<Double>,
    room: Double,
    index: Int,
): Double {
    val most = mostOf(widths, room)
    val stop = max(0.0, widths.take(index).sumOf { it + BETWEEN } - index * ONE_EDGE)
    return if (stop > most - 24 && stop > 0) most else stop
}

/** The stop that is closest to where it would come to rest by itself. */
internal fun nearestStop(
    widths: List<Double>,
    room: Double,
    by: Double,
): Double = widths.indices.map { stopAt(widths, room, it) }.minByOrNull { kotlin.math.abs(it - by) } ?: 0.0
