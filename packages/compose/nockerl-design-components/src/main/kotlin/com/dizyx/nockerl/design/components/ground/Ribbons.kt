package com.dizyx.nockerl.design.components.ground

import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.sin

/**
 * Ribbons.kt: long bands of paper that hang from above and turn slowly. Each piece of a band is
 * flat, so it is bright, dark or nearly gone, as it is turned to the light. A message turns them
 * over once, one after the other.
 */

private const val WIDE = 92.0
private const val TALL = 168.0 // how long one piece is
private const val LEAN = -0.16

/** The middle of a band at a height. */
private fun middle(
    band: Int,
    y: Double,
): Double = (band + 0.5) * WIDE + LEAN * y

/** Where a piece of a band begins. */
private fun begins(
    band: Int,
    row: Int,
): Double = (row - 1 + chance(band + 40, 3)) * TALL + (chance(band, row + 60) - 0.5) * 70.0

/** How far a band is turned at a height. */
private fun turned(
    band: Int,
    y: Double,
    view: View,
): Double {
    val time = view.time
    var turn =
        1.05 * sin(TAU * (band * 0.083 + y / 1500.0 - time / 33.0)) +
            0.55 * sin(TAU * (band * 0.047 - y / 2100.0 + time / 51.0 + 0.2)) +
            0.7 * (chance(band, 7) - 0.5)
    val waves = view.waves
    val midX = middle(band, y)
    for (wIdx in 0 until view.waveCount) {
        val wave = waves[wIdx]
        turn += TAU * clamp(0.5 - (hypot(midX - wave.x, y - wave.y) - wave.age * FAST) / 560.0)
    }
    return turn
}

internal fun ribbons(
    s: Shapes,
    view: View,
) {
    val w = view.w
    val h = view.h
    val first = floor((LEAN * h) / WIDE).toInt() - 1
    val last = ceil((w - LEAN * h) / WIDE).toInt() + 1
    val rows = ceil(h / TALL).toInt() + 2
    s.ground(view, -0.034)
    // First the shadows, so none lies on a band beside it.
    for (pass in 0..1) {
        val isShadow = pass == 0
        for (band in first..last) {
            for (row in 0 until rows) {
                val y0 = begins(band, row)
                val y1 = begins(band, row + 1)
                if (y1 < 0.0 || y0 > h) continue
                val turn0 = turned(band, y0, view)
                val turn1 = turned(band, y1, view)
                val w0 = cos(turn0) * WIDE * 0.47
                val w1 = cos(turn1) * WIDE * 0.47
                val x0 = middle(band, y0)
                val x1 = middle(band, y1)
                if (isShadow) {
                    s.quad(
                        x0 - w0 + 5.0,
                        y0 + 10.0,
                        x0 + w0 + 5.0,
                        y0 + 10.0,
                        x1 + w1 + 5.0,
                        y1 + 10.0,
                        x1 - w1 + 5.0,
                        y1 + 10.0,
                        -0.08,
                        0.7,
                    )
                    continue
                }
                val turn = (turn0 + turn1) / 2.0
                val face = if (cos(turn) > 0.0) 1.0 else -1.0
                val gray = (if (face > 0.0) 0.006 else -0.008) + 0.036 * sin(turn) * face
                s.quad(x0 - w0, y0, x0 + w0, y0, x1 + w1, y1, x1 - w1, y1, gray)
                s.line(x0 - w0 * face, y0, x1 - w1 * face, y1, gray + 0.035, gray + 0.035, 0.9)
                s.line(x0 + w0 * face, y0, x1 + w1 * face, y1, gray)
            }
        }
    }
}
