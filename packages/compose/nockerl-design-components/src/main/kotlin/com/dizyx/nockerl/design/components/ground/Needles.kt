package com.dizyx.nockerl.design.components.ground

import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

/**
 * Needles.kt: a field of thin blades that lean in a slow wind. Each has two sides, and the light
 * from above shines on the one that is turned to it. A message is a gust that blows all of them
 * away from it.
 */

private const val GAP = 58.0 // from one blade to the next
private const val LONG = 58.0
private const val WIDE = 11.0

internal fun needles(
    s: Shapes,
    view: View,
) {
    val time = view.time
    val waves = view.waves
    val waveCount = view.waveCount
    val rows = ceil(view.h / (GAP * 0.87)).toInt() + 2
    val cols = ceil(view.w / GAP).toInt() + 2
    s.ground(view, -0.014)
    for (row in 0 until rows) {
        for (col in 0 until cols) {
            val x = (col + (if (row % 2 != 0) 0.5 else 0.0) - 0.5) * GAP
            val y = (row - 0.3) * GAP * 0.87
            // Straight up is 0.
            var turn =
                0.9 * sin(TAU * (x / 980.0 + y / 1500.0 - time / 23.0)) +
                    0.55 * sin(TAU * (x / 1900.0 - y / 720.0 + time / 37.0 + 0.4)) +
                    0.25 * (chance(col, row) - 0.5)
            var lift = 0.0
            for (wIdx in 0 until waveCount) {
                val wave = waves[wIdx]
                val off = hypot(x - wave.x, y - wave.y) - wave.age * FAST
                val its = min(1.0, strength(wave) * exp((-off * off) / 30_000.0) * 1.25)
                if (its <= 0.004) continue
                var away = atan2(y - wave.y, x - wave.x) + PI / 2.0
                while (away - turn > PI) away -= TAU
                while (away - turn < -PI) away += TAU
                turn = mix(turn, away, its)
                lift += its
            }
            val ux = sin(turn)
            val uy = -cos(turn)
            val topX = x + ux * LONG * 0.5
            val topY = y + uy * LONG * 0.5
            val endX = x - ux * LONG * 0.275
            val endY = y - uy * LONG * 0.275
            // Where it is widest.
            val midX = x - ux * LONG * 0.1
            val midY = y - uy * LONG * 0.1
            val sideX = -uy * WIDE * 0.5
            val sideY = ux * WIDE * 0.5
            s.tri(
                topX + 2.0,
                topY + 7.0,
                midX + sideX + 2.0,
                midY + sideY + 7.0,
                midX - sideX + 2.0,
                midY - sideY + 7.0,
                -0.05,
                0.6,
            )
            s.tri(
                endX + 2.0,
                endY + 7.0,
                midX + sideX + 2.0,
                midY + sideY + 7.0,
                midX - sideX + 2.0,
                midY - sideY + 7.0,
                -0.05,
                0.6,
            )
            val gray = 0.016 + 0.02 * lift
            val light = (uy * 0.5 - ux * 0.87) * (0.046 + 0.03 * lift)
            s.quad(topX, topY, midX + sideX, midY + sideY, endX, endY, midX, midY, gray + light)
            s.quad(topX, topY, midX - sideX, midY - sideY, endX, endY, midX, midY, gray - light)
        }
    }
}
