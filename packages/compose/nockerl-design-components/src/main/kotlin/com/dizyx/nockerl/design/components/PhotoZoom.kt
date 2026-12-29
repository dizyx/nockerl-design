package com.dizyx.nockerl.design.components

import kotlin.math.max
import kotlin.math.min

/*
 * The numbers behind one photo that is as large as the screen: how large it is there, how it gets there from its place
 * in the app, and what somebody sees who goes closer. The web has the same ones, and both have the same tests.
 */

/** Where something is, and how large. */
internal data class Frame(
    val x: Double,
    val y: Double,
    val width: Double,
    val height: Double,
)

/** On the way from one to the other. 0 is the first and 1 the second. */
internal fun between(
    one: Frame,
    other: Frame,
    part: Double,
): Frame {
    fun at(
        from: Double,
        to: Double,
    ) = from + (to - from) * part
    return Frame(
        at(one.x, other.x),
        at(one.y, other.y),
        at(one.width, other.width),
        at(one.height, other.height),
    )
}

/** As large as the screen allows, in the middle of it. A small one is not blown up more than twice. */
internal fun fitted(
    size: Extent,
    room: Extent,
): Frame {
    val part = minOf(room.width / size.width, room.height / size.height, BLOWN_UP)
    val (width, height) = size.width * part to size.height * part
    return Frame((room.width - width) / 2, (room.height - height) / 2, width, height)
}

private const val BLOWN_UP = 2.0

/** How much closer somebody has gone, and how far the photo is moved for that, from the middle of the screen. */
internal data class Zoom(
    val scale: Double,
    val x: Double,
    val y: Double,
) {
    /** On the way from here to another one. */
    fun toward(
        other: Zoom,
        part: Double,
    ): Zoom =
        Zoom(
            scale + (other.scale - scale) * part,
            x + (other.x - x) * part,
            y + (other.y - y) * part,
        )

    companion object {
        /** All of the photo. */
        val FAR = Zoom(1.0, 0.0, 0.0)
    }
}

private const val CLOSEST = 8.0

/** No edge of the photo comes further in than the edge of the screen. A side with room stays in the middle. */
internal fun held(
    zoom: Zoom,
    photo: Extent,
    room: Extent,
): Zoom {
    fun hold(
        at: Double,
        photo: Double,
        room: Double,
    ): Double {
        val most = max(0.0, (photo * zoom.scale - room) / 2)
        // And no -0.0.
        return at.coerceIn(-most, most) + 0.0
    }
    return Zoom(zoom.scale, hold(zoom.x, photo.width, room.width), hold(zoom.y, photo.height, room.height))
}

/** Goes closer, or further away. What lies at one point of the screen stays there. */
internal fun zoomed(
    from: Zoom,
    scale: Double,
    x: Double,
    y: Double,
    photo: Extent,
    room: Extent,
): Zoom {
    val next = scale.coerceIn(1.0, CLOSEST)
    val (across, down) = x - room.width / 2 to y - room.height / 2
    val part = next / from.scale
    return held(Zoom(next, across - (across - from.x) * part, down - (down - from.y) * part), photo, room)
}

/**
 * What a double tap does: as close as the photo has pixels, but at least twice as close. And from there back.
 *
 * @param size how many pixels the photo has.
 * @param photo how large it is on the screen, in pixels, too.
 */
internal fun closer(
    from: Zoom,
    x: Double,
    y: Double,
    size: Extent,
    photo: Extent,
    room: Extent,
): Zoom =
    if (from.scale > 1.01) {
        Zoom.FAR
    } else {
        zoomed(from, min(4.0, max(2.0, size.width / photo.width)), x, y, photo, room)
    }
