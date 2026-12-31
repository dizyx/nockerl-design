package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import kotlin.math.roundToInt

/** Where a menu stands. All of it is in pixels, and measured from the same corner as its button and its room. */
internal data class MenuPlace(
    val left: Int,
    val top: Int,
    /** The most that it can have there. A menu that is higher scrolls. */
    val high: Int,
    /** Above its button. The menu is one that grows upwards then. */
    val isAbove: Boolean,
    /** Its right edge is in line with the one of its button, and not the left one. */
    val isAtRight: Boolean,
) {
    /** The corner that it comes from. */
    val corner: TransformOrigin get() = TransformOrigin(if (isAtRight) 1f else 0f, if (isAbove) 1f else 0f)
}

/**
 * How much stays free around a menu.
 *
 * @property gap between it and its button.
 * @property edge at each edge of its room.
 * @property least so much of it has to be seen beside its button. With less, it takes the whole room and lies over the button.
 */
internal data class MenuGaps(
    val gap: Int,
    val edge: Int,
    val least: Int,
)

/**
 * Where a menu goes that belongs to a [button]: below it, or above it when it has more room there. It begins where the button
 * begins. When it would leave its [room], it ends where the button ends.
 *
 * @param menu how large it would like to be.
 * @param isMirrored the text runs from right to left. Then it is the other way around.
 * @param stays the side on which it is already. It keeps that one, also when it gets higher. It only changes over when its
 *   button has moved so far that it would lie on it otherwise.
 */
internal fun menuPlace(
    button: IntRect,
    menu: IntSize,
    room: IntRect,
    gaps: MenuGaps,
    isMirrored: Boolean = false,
    stays: Boolean? = null,
): MenuPlace {
    val (first, last) = room.top + gaps.edge to maxOf(room.top + gaps.edge, room.bottom - gaps.edge)
    // When the button is outside of the room, the menu still stands inside.
    val below = (button.bottom + gaps.gap).coerceIn(first, last)
    val above = (button.top - gaps.gap).coerceIn(first, last)
    val (under, over) = last - below to above - first
    val enough = minOf(menu.height, gaps.least)
    val keeps = stays?.takeIf { (if (it) over else under) >= enough || maxOf(under, over) < enough }
    val isAbove = keeps ?: (menu.height > under && over > under)
    val beside = if (isAbove) over else under
    val isOverButton = beside < enough
    val high = if (isOverButton) last - first else beside
    val shown = minOf(menu.height, high)

    val (start, end) = room.left + gaps.edge to room.right - gaps.edge
    val (fitsFromLeft, fitsFromRight) = (button.left + menu.width <= end) to (button.right - menu.width >= start)
    val isAtRight = if (isMirrored) fitsFromRight || !fitsFromLeft else !fitsFromLeft
    val left = if (isAtRight) button.right - menu.width else button.left
    return MenuPlace(
        left = left.coerceIn(start, maxOf(start, end - menu.width)),
        top = (if (isAbove) above - shown else below).coerceIn(first, maxOf(first, last - shown)),
        high = high,
        isAbove = isAbove,
        isAtRight = isAtRight,
    )
}

/**
 * What stands for the button when a menu opens at a finger: as much as the finger covers, so that it lies on no entry. When
 * nobody has touched it, that is the first corner of the [area] that one can see.
 */
internal fun fingerPlace(
    area: IntRect,
    finger: Offset?,
    reach: Int,
    room: IntRect,
    isMirrored: Boolean = false,
): IntRect {
    if (finger != null) {
        val at = area.topLeft + IntOffset(finger.x.roundToInt(), finger.y.roundToInt())
        return IntRect(at.x - reach, at.y - reach, at.x + reach, at.y + reach)
    }
    val side = minOf(2 * reach, area.width)
    val left = if (isMirrored) area.right - side else area.left
    val top = area.top.coerceIn(room.top, maxOf(room.top, room.bottom))
    return IntRect(left, top, left + side, minOf(area.bottom, top + 2 * reach).coerceAtLeast(top))
}
