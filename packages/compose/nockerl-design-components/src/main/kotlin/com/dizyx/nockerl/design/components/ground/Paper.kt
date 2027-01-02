package com.dizyx.nockerl.design.components.ground

import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

/**
 * Paper.kt: one large sheet, folded in a zigzag, that opens and closes slowly. Each side of it has
 * one gray, as it is turned to the light. A message pushes the sheet outwards, so the folds close
 * in front of the wave and open behind it.
 */

private const val WIDE = 92.0 // from one fold to the next
private const val TALL = 112.0 // and from one row to the next
private const val DEEP = 46.0 // how far the zigzag goes up and down
private const val SWAY = 0.36 // how much the folds open and close, to the side
private const val ROLL = 0.2 // and up and down
private const val PUSH = 46.0

/** How far the two slow movements are at a place. */
private fun swayAt(
    x: Double,
    y: Double,
    time: Double,
): Double = TAU * (x / 1100.0 + y / 2700.0 - time / 26.0)

private fun rollAt(
    x: Double,
    y: Double,
    time: Double,
): Double = TAU * (y / 820.0 - x / 2900.0 + time / 34.0)

/** How tightly it is folded there, to the side and up and down. 1 is the middle. */
private fun tightAt(sway: Double): Double = 1.0 + ((SWAY * TAU) / 1100.0) * WIDE * cos(sway)

private fun flatAt(roll: Double): Double = 1.0 + ((ROLL * TAU) / 820.0) * TALL * cos(roll)

private var crossX = 0.0
private var crossY = 0.0

/**
 * Where the fold `col` crosses the row `row`. `zig` is 1 at every second fold, where the row is
 * down, and 0 at the others. The movements depend on the place itself, so it comes closer in three
 * steps. Writes its result to [crossX] and [crossY] to avoid per-frame allocation.
 */
private fun crossing(
    col: Int,
    row: Int,
    zig: Int,
    time: Double,
) {
    var x = col * WIDE
    var y = row * TALL + zig * DEEP
    for (i in 0 until 3) {
        val sway = swayAt(x, y, time)
        x -= ((x / WIDE + SWAY * sin(sway) - col) * WIDE) / tightAt(sway)
        y = TALL * (row - ROLL * sin(rollAt(x, y, time))) + zig * DEEP * (0.55 + 0.45 * tightAt(swayAt(x, y, time)))
    }
    crossX = x
    crossY = y
}

private var xs = FloatArray(0)
private var ys = FloatArray(0)
private var grays = FloatArray(0)

internal fun paper(
    s: Shapes,
    view: View,
) {
    val time = view.time
    val cols = ceil(view.w / WIDE).toInt() + 6
    val rows = ceil(view.h / TALL).toInt() + 5
    val across = cols + 1
    val sun = -2.15 + 0.5 * sin((time * TAU) / 46.0)
    val needed = across * (rows + 1)
    if (xs.size < needed) {
        xs = FloatArray(needed)
        ys = FloatArray(needed)
        grays = FloatArray(needed)
    }

    var at = 0
    for (j in 0..rows) {
        for (i in 0..cols) {
            crossing(i - 3, j - 3, i % 2, time)
            xs[at] = crossX.toFloat()
            ys[at] = crossY.toFloat()
            at++
        }
    }

    // Each side has one gray, the one of its middle.
    for (j in 0 until rows) {
        for (i in 0 until cols) {
            val a = j * across + i
            val d = a + across
            val x = (xs[a].toDouble() + xs[a + 1].toDouble() + xs[d].toDouble() + xs[d + 1].toDouble()) / 4.0
            val y = (ys[a].toDouble() + ys[a + 1].toDouble() + ys[d].toDouble() + ys[d + 1].toDouble()) / 4.0
            val sway = swayAt(x, y, time)
            val roll = rollAt(x, y, time)
            val lift = ring(view, x, y)
            val tight = tightAt(sway)
            val flat = flatAt(roll)
            grays[a] =
                (
                    (if (i % 2 == 0) 1.0 else -1.0) * 0.034 * (tight * tight) * cos(sun) * (1.0 + 2.0 * lift) +
                        (if (j % 2 == 0) 1.0 else -1.0) * 0.018 * (flat * flat) * sin(sun) +
                        0.014 * sin(sway + roll) +
                        0.012 * (chance(i + 897, j + 897) - 0.5) +
                        0.035 * lift
                ).toFloat()
        }
    }

    val waves = view.waves
    val waveCount = view.waveCount
    for (wIdx in 0 until waveCount) {
        val wave = waves[wIdx]
        for (idx in 0 until needed) {
            val x = xs[idx].toDouble()
            val y = ys[idx].toDouble()
            val dx = x - wave.x
            val dy = y - wave.y
            val dist = hypot(dx, dy)
            val by = (PUSH * ringOf(wave, x, y)) / (if (dist == 0.0) 1.0 else dist)
            xs[idx] = (x + dx * by).toFloat()
            ys[idx] = (y + dy * by).toFloat()
        }
    }

    for (j in 0 until rows) {
        for (i in 0 until cols) {
            val a = j * across + i
            val d = a + across
            s.quad(
                xs[a].toDouble(),
                ys[a].toDouble(),
                xs[a + 1].toDouble(),
                ys[a + 1].toDouble(),
                xs[d + 1].toDouble(),
                ys[d + 1].toDouble(),
                xs[d].toDouble(),
                ys[d].toDouble(),
                grays[a].toDouble(),
            )
        }
    }
    for (j in 0 until rows) {
        for (i in 0 until cols) {
            val a = j * across + i
            if (j > 0) {
                s.seam(
                    xs[a].toDouble(),
                    ys[a].toDouble(),
                    xs[a + 1].toDouble(),
                    ys[a + 1].toDouble(),
                    grays[a - across].toDouble(),
                    grays[a].toDouble(),
                )
            }
            if (i > 0) {
                s.seam(
                    xs[a].toDouble(),
                    ys[a].toDouble(),
                    xs[a + across].toDouble(),
                    ys[a + across].toDouble(),
                    grays[a].toDouble(),
                    grays[a - 1].toDouble(),
                )
            }
        }
    }
}
