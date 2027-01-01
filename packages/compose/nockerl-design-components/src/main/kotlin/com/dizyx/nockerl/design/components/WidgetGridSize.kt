package com.dizyx.nockerl.design.components

import androidx.compose.ui.unit.IntRect
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Something on a page with widgets, and how much of the page it takes.
 *
 * @property canGrow somebody can make it larger.
 */
internal data class GridCell(
    val id: String,
    val takes: GridTakes,
    val canGrow: Boolean = false,
    val name: String = "",
) {
    /** Whether somebody has done that. Nothing, where nobody can. */
    val isLarge: Boolean? get() = if (canGrow) takes.small != null else null
}

/**
 * How large a page with widgets is, and everything on it, in pixels.
 *
 * @property wide the whole page.
 * @property least so high is a row at least, because its letters need that.
 */
internal data class GridSize(
    val wide: Int,
    val least: Float,
    val density: Float,
) {
    private val room = gridRoom(wide / density)
    val gap = room.gap * density

    /** From one column to the next. */
    val across = room.side * density + gap

    /** From one row to the next. */
    val down = max(room.side * density, least) + gap
    val many get() = room.many
    val isOnPhone get() = wide / density < WIDE_FROM

    fun boxOf(
        place: GridPlace,
        span: GridSpan,
    ): IntRect =
        IntRect(
            left = (place.across * across).roundToInt(),
            top = (place.down * down).roundToInt(),
            right = ((place.across + span.across) * across - gap).roundToInt(),
            bottom = ((place.down + span.down) * down - gap).roundToInt(),
        )

    fun highOf(rows: Int): Int = max(0f, rows * down - gap).roundToInt()
}
