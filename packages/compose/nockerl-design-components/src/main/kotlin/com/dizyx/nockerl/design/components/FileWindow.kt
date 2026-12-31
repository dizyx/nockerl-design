package com.dizyx.nockerl.design.components

import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/*
 * The numbers behind the window for a file: how much room it takes, and how it looks on its way from the name of the file
 * until it stands there. The web has the same ones, and both have the same tests.
 *
 * All lengths are pixels, and dp says how many of them one dp has.
 */

/** With so much room, the app behind it is seen on every side. With less, the window takes all of it. In dp. */
internal const val WIDE_WINDOW = 600

/** So much of the app is seen on every side, and so wide the window gets at most. */
private const val FREE = 24.0
private const val WIDEST = 1280.0

/** What the system has at the edges of the screen, like the clock at the top. */
internal data class SystemEdges(
    val left: Double = 0.0,
    val top: Double = 0.0,
    val right: Double = 0.0,
    val bottom: Double = 0.0,
)

/** Where it stands. A window that takes all of the room also lies below the clock, and what is in it keeps away from that. */
internal fun placeIn(
    room: Extent,
    system: SystemEdges = SystemEdges(),
    dp: Double = 1.0,
): Frame {
    if (room.width < WIDE_WINDOW * dp) return Frame(0.0, 0.0, room.width, room.height)
    val wide = room.width - system.left - system.right
    val width = min(WIDEST * dp, wide - 2 * FREE * dp)
    val height = max(0.0, room.height - system.top - system.bottom - 2 * FREE * dp)
    // On a whole pixel, or its letters are not sharp.
    return Frame(
        x = floor(system.left + (wide - width) / 2),
        y = floor(system.top + FREE * dp),
        width = floor(width),
        height = floor(height),
    )
}

/** Where the window stands when it is open. */
internal data class WindowStands(
    val place: Frame = Frame(0.0, 0.0, 1.0, 1.0),
    /** Whether it takes all of the room. Then so much of it at the top lies below the [clock]. */
    val isWhole: Boolean = false,
    val clock: Double = 0.0,
    val dp: Double = 1.0,
)

/** How the window looks in one moment. All but the box and its corners are parts, from 0 to 1. */
internal data class WindowLook(
    /** 0 in the name, and 1 as the window. */
    val part: Double,
    val box: Frame,
    val round: Double,
    /** How much one sees of its ground, of its cyan edge, of its head and of the page in it. */
    val ground: Double,
    val edge: Double,
    val head: Double,
    val page: Double,
    /** How dark the app behind it is. */
    val dark: Double,
    /** How large all of it is, and how much one sees of it. That changes only without a name to come from. */
    val scale: Double = 1.0,
    val seen: Double = 1.0,
)

/**
 * On its way from the box of the [name] to its [place]: 0 is the name, and 1 is the window.
 *
 * Its ground comes first, so that the name does not vanish at once. Then come its head and the page in it. The cyan edge
 * is there as long as it moves.
 *
 * @param isWhole whether it takes all of the room.
 * @param down how far a finger has pulled it.
 */
internal fun onItsWay(
    part: Double,
    name: Frame,
    place: Frame,
    isWhole: Boolean,
    down: Double = 0.0,
    dp: Double = 1.0,
): WindowLook {
    val pulled = upTo1(down / (PULLED * dp))
    val around = AROUND_NAME * dp
    val begins = Frame(name.x - around, name.y - around, name.width + 2 * around, name.height + 2 * around)
    val grows = ROUND + (ROUND_WINDOW - ROUND) * upTo1(part)
    // One that takes all of the room has no corners in the end.
    val round = if (isWhole) max(min(grows, 10 * ROUND_WINDOW * upTo1(1 - part)), pulled * ROUND_WINDOW) else grows
    return WindowLook(
        part = part,
        box = between(begins, place.copy(y = place.y + down), part),
        round = round * dp,
        ground = softly(part, 0.0, 0.2),
        edge = softly(part, 0.0, 0.04) * max(1 - softly(part, 0.9, 1.0), pulled),
        head = softly(part, 0.3, 0.55),
        page = upTo1(2 * part - 1),
        dark = upTo1(1.4 * part) * (1 - upTo1(down / place.height)),
    )
}

/** Without a name that one can see, it comes and goes where it stands: a little smaller, and clear. */
internal fun WindowLook.inItsPlace(part: Double): WindowLook =
    copy(dark = dark * upTo1(part), scale = 0.96 + 0.04 * part, seen = softly(part, 0.0, 0.6))

private fun upTo1(value: Double): Double = value.coerceIn(0.0, 1.0)

/** The box around the name, out of which it grows: so much is free on every side, and so round are its corners. */
private const val AROUND_NAME = 3.0
private const val ROUND = 8.0

/** The corners of the window. */
internal const val ROUND_WINDOW = 16.0

/** So far a finger has to pull it down until its edge and its corners are there. */
private const val PULLED = 40.0
