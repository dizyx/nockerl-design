package com.dizyx.nockerl.design.components.ground

import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.exp
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.sin

/**
 * Twist.kt: thin triangles on top of each other, each a little smaller and turned a little further,
 * like a shell seen from above. Each has a bright line at its upper side and throws a hard shadow
 * on the one below. Where the wave of a message is, they turn further for a moment.
 */

private const val EACH = 0.86 // how large one is beside the one below it
private const val LOW = -0.026
private val p = DoubleArray(6)

internal fun twist(
    s: Shapes,
    view: View,
) {
    val w = view.w
    val h = view.h
    val time = view.time
    val waves = view.waves
    val waveCount = view.waveCount
    val cx = w * 0.63
    val cy = h * 0.46
    val bend = 0.13 + 0.045 * sin((time * TAU) / 47.0)
    s.ground(view, LOW)
    var turn = time / 75.0
    var size = hypot(max(cx, w - cx), max(cy, h - cy)) * 2.1
    var high = 0
    while (size > 7.0) {
        var more = 0.0
        for (wIdx in 0 until waveCount) {
            val wave = waves[wIdx]
            val off = abs(size * 0.62 - hypot(wave.x - cx, wave.y - cy)) - wave.age * FAST
            more += strength(wave) * exp((-off * off) / 30_000.0)
        }
        turn += bend + 0.16 * more
        val gray = LOW + 0.003 * high + 0.03 * more
        for (i in 0 until 3) {
            val at = turn + (i * TAU) / 3.0
            p[i * 2] = cx + sin(at) * size
            p[i * 2 + 1] = cy - cos(at) * size
        }
        // A small one lies lower, so its shadow is shorter.
        val deep = clamp(size / 60.0, 0.12, 1.0)
        var i = 0
        while (i < 6) {
            val j = (i + 2) % 6
            with(s) { shadow(p[j], p[j + 1], p[i], p[i + 1], 3.0 * deep, 11.0 * deep, gray - 0.05) }
            i += 2
        }
        s.tri(p[0], p[1], p[2], p[3], p[4], p[5], gray)
        i = 0
        while (i < 6) {
            val j = (i + 2) % 6
            val up = clamp(((p[j] - p[i]) / hypot(p[j] - p[i], p[j + 1] - p[i + 1])) * 1.3 - 0.1)
            s.line(p[i], p[i + 1], p[j], p[j + 1], gray + 0.055 * up, gray + 0.055 * up, if (up > 0.0) 1.0 else 0.5)
            i += 2
        }
        size *= EACH
        high++
    }
}
