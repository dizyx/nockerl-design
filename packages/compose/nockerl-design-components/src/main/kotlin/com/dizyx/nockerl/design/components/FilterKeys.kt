package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/** Both stand in the same line. */
private fun Rect.isBeside(other: Rect): Boolean = min(bottom, other.bottom) - max(top, other.top) > height / 2

/**
 * Where an arrow of the keyboard goes, from one thing in a row of the filter to the next one. Left and right go through a
 * line, and at its end to the line before or after it. Up and down go to the nearest one there. Home and End go to the
 * first one and to the last one. The web has the same rules, and both have the same tests.
 *
 * @param from the number of the one that the keyboard is at.
 * @return the number of the next one, or nothing when nobody is there, or when the key is not for these.
 */
internal fun List<Rect>.nextStop(
    from: Int,
    key: Key,
    isMirrored: Boolean = false,
): Int? {
    val own = getOrNull(from) ?: return null
    val others = indices - from

    fun aside(i: Int) = this[i].center.x - own.center.x
    return when (key) {
        Key.MoveHome -> 0
        Key.MoveEnd -> lastIndex
        Key.DirectionLeft, Key.DirectionRight -> {
            val way = if (key == Key.DirectionRight) 1 else -1
            val beside = others.filter { own.isBeside(this[it]) && aside(it) * way > 0 }
            val next = from + if (isMirrored) -way else way
            beside.minByOrNull { abs(aside(it)) } ?: next.takeIf { it in indices && !own.isBeside(this[it]) }
        }
        Key.DirectionUp, Key.DirectionDown -> {
            fun farTo(i: Int) = if (key == Key.DirectionDown) this[i].top - own.top else own.top - this[i].top
            val there = others.filter { farTo(it) > 0 && !own.isBeside(this[it]) }
            // First the nearest line, and then whoever stands closest in it.
            val line = there.minOfOrNull(::farTo) ?: return null
            there.filter { farTo(it) - line < own.height / 2 }.minByOrNull { abs(aside(it)) }
        }
        else -> null
    }
}
