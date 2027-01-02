package com.dizyx.nockerl.design.components.ground

import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.sin

/**
 * Mountains.kt: the three peaks of the logo as a landscape. The sun goes over it once a minute, and
 * each side of a mountain gets its light and its shade. A message makes every mountain rise once,
 * the front ones first.
 */

private const val RANGES = 7
private const val ROOM = 64 // more mountains than any screen has in one range
private val lists = Array(RANGES) { DoubleArray(ROOM * 2) }

private class MountainRange(
    /** From the back (0) to the front (1). */
    var near: Double = 0.0,
    var many: Int = 0,
    var side: Double = 0.0,
    var foot: Double = 0.0,
    var step: Double = 0.0,
    /** The lowest place of its upper edge. */
    var valley: Double = 0.0,
)

private val ranges = Array(RANGES) { MountainRange() }

private fun rises(
    view: View,
    x: Double,
    foot: Double,
    step: Double,
): Double = 0.8 * ring(view, x, foot - step * 0.4)

internal fun mountains(
    s: Shapes,
    view: View,
) {
    val w = view.w
    val h = view.h
    val time = view.time
    val wide = clamp(w / 1280.0, 0.5, 1.25)
    val day = sin((time * TAU) / 60.0 + 0.9)
    val sun = 0.25 + 0.75 * day
    val lean = 0.34 * day

    for (i in 0 until RANGES) {
        val list = lists[i]
        val near = i.toDouble() / (RANGES - 1)
        val step = mix(150.0, 430.0, near) * wide
        val side = mix(1.0, 0.8, near)
        val foot = h * mix(0.27, 0.9, near.pow(1.1)) + step * side * 0.62
        // The front ones go by more quickly than the ones far away.
        val gone = time * mix(0.5, 4.5, near * near) + i * 377.0
        var many = 0
        val kStart = floor(gone / step).toInt() - 2
        val kEnd = ceil((gone + w) / step).toInt() + 1
        var k = kStart
        while (k <= kEnd && many < ROOM) {
            val x = (k + 0.5 + (chance(k, i * 7) - 0.5) * 0.5) * step - gone
            list[many * 2] = x
            list[many++ * 2 + 1] =
                step * side * (0.45 + 0.55 * chance(k + 31, i * 5 + 2)) * (1.0 + rises(view, x, foot, step))
            k++
        }
        many = seen(list, many, side)
        var valley = 0.0
        for (m in 1 until many) {
            valley =
                max(
                    valley,
                    foot - (list[m * 2 - 1] + list[m * 2 + 1] - side * (list[m * 2] - list[m * 2 - 2])) / 2.0,
                )
        }
        val range = ranges[i]
        range.near = near
        range.many = many
        range.side = side
        range.foot = foot
        range.step = step
        range.valley = valley
    }

    s.ground(view, 0.016)
    for (i in 0 until RANGES) {
        val range = ranges[i]
        val near = range.near
        val many = range.many
        val side = range.side
        val foot = range.foot
        val step = range.step
        val list = lists[i]
        // What the next range covers as a whole is left out.
        val floorY = if (i + 1 < RANGES) min(h, ranges[i + 1].valley + 1.0) else h
        val base = mix(0.03, -0.034, near)
        val part = mix(0.009, 0.016, near)
        var before = 0.0
        for (k in 0 until many - 1) {
            val ax = list[k * 2]
            val ah = list[k * 2 + 1]
            val bx = list[k * 2 + 2]
            val bh = list[k * 2 + 3]
            val x = (ax + bx) / 2.0 + (ah - bh) / (2.0 * side)
            val high = ah - side * (x - ax)
            val shade = base - part * (sun + rises(view, ax, foot, step))
            val light = base + part * (sun + rises(view, bx, foot, step))
            // The line between light and shade goes down from each peak and each valley, as the sun stands.
            val downA = ax + lean * (ah - (foot - floorY))
            val downX = x + lean * (high - (foot - floorY))
            val downB = bx + lean * (bh - (foot - floorY))
            s.under(ax, foot - ah, x, foot - high, downX, floorY, downA, floorY, shade)
            s.under(x, foot - high, bx, foot - bh, downB, floorY, downX, floorY, light)
            if (k > 0) s.seam(ax, foot - ah, downA, floorY, shade, before)
            s.seam(x, foot - high, downX, floorY, light, shade)
            before = light
        }
    }
}
