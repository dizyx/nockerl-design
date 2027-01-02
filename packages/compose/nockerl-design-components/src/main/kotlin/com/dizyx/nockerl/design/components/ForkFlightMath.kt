package com.dizyx.nockerl.design.components

import kotlin.math.max
import kotlin.math.min

/*
 * Pure geometry, curves, and scroll math for rows of a closing session panel flying into their chips in the pill.
 * No Compose UI and no Android types. Matches the web movement to the decimal.
 */

/** The single spring for the whole fork flight: rows, slots, and panel closing together. */
internal val FORK_FLIGHT = Pull(stiffness = 95.0, damping = 0.95)

/** Rectangle in pixels, used for row/chip bounds and clipping. */
internal data class FlightRect(
    val left: Float,
    val top: Float,
    val width: Float,
    val height: Float,
) {
    val right: Float get() = left + width
    val bottom: Float get() = top + height
}

/** Visible horizontal span of the pill's session row in window pixels. */
internal data class VisibleEdges(
    val left: Float,
    val right: Float,
)

/** Side of the pill's scroll viewport behind which an out-of-view chip lies. */
internal enum class FlightOutSide { LEFT, RIGHT }

/** Resolved flight destination and optional horizontal edge clip for one chip. */
internal data class FlightTarget(
    val to: FlightRect,
    val clipLeft: Float?,
    val clipRight: Float?,
    val outOfView: FlightOutSide?,
)

/** Interpolated box and horizontal edge clip for one flying row at progress x (0..1). */
internal data class FlightFrame(
    val left: Float,
    val top: Float,
    val width: Float,
    val height: Float,
    val cutLeft: Float,
    val cutRight: Float,
    val hidden: Boolean,
) {
    val right: Float get() = left + width
    val bottom: Float get() = top + height
}

internal fun clamp01(v: Double): Double = v.coerceIn(0.0, 1.0)

internal fun mix(
    a: Float,
    b: Float,
    x: Float,
): Float = a + (b - a) * x

internal fun mix(
    a: Double,
    b: Double,
    x: Double,
): Double = a + (b - a) * x

/** Opacity of what stood in the row: 1.5 - 2.6x, gone after 58 percent. */
internal fun rowContentOpacity(x: Double): Double = clamp01(1.5 - 2.6 * x)

/** Opacity of what stands in the chip (sign, name, line): 2.6x - 0.9, comes from 35 percent on. */
internal fun chipContentOpacity(x: Double): Double = clamp01(2.6 * x - 0.9)

/** Opacity of everything else on the closing panel page: gone after a fifth (1 - 5x). */
internal fun panelRestOpacity(x: Double): Double = clamp01(1.0 - 5.0 * x)

/** Opacity of the divider line while rows fly: gone with the rest of the panel so rows pass cleanly over it. */
internal fun forkLineOpacity(x: Double): Double = clamp01(1.0 - 4.0 * x)

/** Intersection of [a] and [b], clamping negative sizes to 0. */
internal fun intersectFlightRects(
    a: FlightRect,
    b: FlightRect,
): FlightRect {
    val left = max(a.left, b.left)
    val top = max(a.top, b.top)
    val right = min(a.right, b.right)
    val bottom = min(a.bottom, b.bottom)
    return FlightRect(left, top, max(0f, right - left), max(0f, bottom - top))
}

/** Intersection of [box] and [clip]. Returns null when less than 1 px is visible in either axis. */
internal fun visiblePortion(
    box: FlightRect,
    clip: FlightRect,
): FlightRect? {
    val left = max(box.left, clip.left)
    val top = max(box.top, clip.top)
    val right = min(box.right, clip.right)
    val bottom = min(box.bottom, clip.bottom)
    val width = right - left
    val height = bottom - top
    if (width < 1f || height < 1f) return null
    return FlightRect(left, top, width, height)
}

/**
 * Resolves where a row should fly for a chip at [chip] inside the pill's visible horizontal span [edges].
 * A chip past an edge aims for that edge and clips behind it, like every chip that scrolls out of view.
 */
internal fun resolveFlightTarget(
    chip: FlightRect,
    edges: VisibleEdges,
): FlightTarget {
    if (chip.left >= edges.right - 0.5f) {
        return FlightTarget(
            to = FlightRect(edges.right, chip.top, chip.width, chip.height),
            clipLeft = null,
            clipRight = edges.right,
            outOfView = FlightOutSide.RIGHT,
        )
    }
    if (chip.right <= edges.left + 0.5f) {
        return FlightTarget(
            to = FlightRect(edges.left - chip.width, chip.top, chip.width, chip.height),
            clipLeft = edges.left,
            clipRight = null,
            outOfView = FlightOutSide.LEFT,
        )
    }
    return FlightTarget(
        to = chip,
        clipLeft = if (chip.left < edges.left) edges.left else null,
        clipRight = if (chip.right > edges.right) edges.right else null,
        outOfView = null,
    )
}

/**
 * Interpolates a flying row's rectangle and horizontal edge clip at progress [x] (0..1).
 * Edge clip boundaries interpolate from the row's own edges to the pill's scroll edges so the row is never
 * clipped while still down inside the panel, and clips cleanly behind the scroll edge as it enters the pill.
 */
internal fun interpolateFlightBox(
    from: FlightRect,
    target: FlightTarget,
    x: Float,
): FlightFrame {
    val left = mix(from.left, target.to.left, x)
    val top = mix(from.top, target.to.top, x)
    val width = max(0f, mix(from.width, target.to.width, x))
    val height = max(0f, mix(from.height, target.to.height, x))
    val right = left + width

    var cutLeft = 0f
    var cutRight = 0f
    if (target.clipLeft != null) {
        val edge = mix(min(from.left, target.clipLeft), target.clipLeft, x)
        cutLeft = max(0f, edge - left)
    }
    if (target.clipRight != null) {
        val edge = mix(max(from.right, target.clipRight), target.clipRight, x)
        cutRight = max(0f, right - edge)
    }
    val hidden = width - cutLeft - cutRight < 0.5f
    return FlightFrame(left, top, width, height, cutLeft, cutRight, hidden)
}

/**
 * Computes the target scroll offset (non-negative magnitude along reading direction) that brings all newly
 * forked chips into view, or at least the first one when all of them together do not fit. At an edge the open
 * chip gets narrower, but never less than [leastHeld].
 */
internal fun scrollTargetForNew(
    places: List<RowPiece>,
    newIndices: List<Int>,
    openIndex: Int,
    viewWidth: Int,
    currentScroll: Int,
    fade: Int,
    leastHeld: Int,
): Int {
    if (newIndices.isEmpty() || viewWidth <= 0) return currentScroll
    val firstIdx = newIndices.first()
    val lastIdx = newIndices.last()
    val first = places.getOrNull(firstIdx) ?: return currentScroll
    val last = places.getOrNull(lastIdx) ?: return currentScroll

    val openOne = if (openIndex >= 0) places.getOrNull(openIndex) else null
    val group = RowPiece(min(first.from, last.from), max(first.to, last.to))

    val seen = RowPiece(currentScroll, currentScroll + viewWidth)
    val held = if (openOne != null && openIndex != firstIdx) openOne.isHeldAt(seen) else null
    val takes = if (held != null) openOne!!.heldWide(seen, leastHeld) else 0
    val startHeld = if (held == RowEnd.START) takes else 0
    val free = RowPiece(seen.from + startHeld, max(seen.from + startHeld, seen.to - takes + startHeld))
    val next = max(0, group.comesInto(free, fade) - startHeld)
    // Re-check whether scrolling to `next` causes the open chip to stick at start and cover the target.
    val afterSeen = RowPiece(next, next + viewWidth)
    val covers = openOne != null && openIndex < firstIdx && openOne.isHeldAt(afterSeen) == RowEnd.START
    return if (covers) min(next, max(0, group.from - openOne.heldWide(afterSeen, leastHeld))) else next
}
