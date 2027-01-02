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
private const val LEAST = 7.0 // no triangle is smaller, from its middle to a corner

private val bufA = DoubleArray(6)
private val bufB = DoubleArray(6)
private var twistTurn = 0.0
private var twistMore = 0.0

/**
 * The triangle `p` in one gray, without what the next one on top of it hides. All of them whole
 * would paint each pixel nine times.
 */
private fun around(
    s: Shapes,
    p: DoubleArray,
    next: DoubleArray,
    gray: Double,
) {
    var u = 0
    while (u < 6) {
        val v = (u + 2) % 6
        val dx = next[v] - next[u]
        val dy = next[v + 1] - next[u + 1]
        val long = hypot(dx, dy)
        val nuX = next[u]
        val nuY = next[u + 1]
        var many = 0
        var x0 = 0.0
        var y0 = 0.0
        var x1 = 0.0
        var y1 = 0.0
        var i = 0
        while (i < 6) {
            val j = (i + 2) % 6
            // How far a corner lies outside of this side of the next one. It is moved in by one
            // point, so there is never a gap between the two.
            val here = 1.0 - (dx * (p[i + 1] - nuY) - dy * (p[i] - nuX)) / long
            val there = 1.0 - (dx * (p[j + 1] - nuY) - dy * (p[j] - nuX)) / long
            if (here > 0.0) {
                val ax = p[i]
                val ay = p[i + 1]
                if (many == 0) {
                    x0 = ax
                    y0 = ay
                } else if (many > 1) {
                    s.tri(x0, y0, x1, y1, ax, ay, gray)
                }
                x1 = ax
                y1 = ay
                many++
            }
            if ((here > 0.0) != (there > 0.0)) {
                val t = here / (here - there)
                val ax = mix(p[i], p[j], t)
                val ay = mix(p[i + 1], p[j + 1], t)
                if (many == 0) {
                    x0 = ax
                    y0 = ay
                } else if (many > 1) {
                    s.tri(x0, y0, x1, y1, ax, ay, gray)
                }
                x1 = ax
                y1 = ay
                many++
            }
            i += 2
        }
        u += 2
    }
}

/** Turns the next one, as far as the waves push it, and writes its corners into [dst]. */
private fun place(
    size: Double,
    cx: Double,
    cy: Double,
    bend: Double,
    waves: Array<Wave>,
    waveCount: Int,
    dst: DoubleArray,
) {
    var more = 0.0
    for (wIdx in 0 until waveCount) {
        val wave = waves[wIdx]
        val off = abs(size * 0.62 - hypot(wave.x - cx, wave.y - cy)) - wave.age * FAST
        more += strength(wave) * exp((-off * off) / 30_000.0)
    }
    twistMore = more
    twistTurn += bend + 0.16 * more
    val turn = twistTurn
    for (i in 0 until 3) {
        val at = turn + (i * TAU) / 3.0
        dst[i * 2] = cx + sin(at) * size
        dst[i * 2 + 1] = cy - cos(at) * size
    }
}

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
    twistTurn = time / 75.0
    twistMore = 0.0

    // The first one is larger than the page.
    var size = hypot(max(cx, w - cx), max(cy, h - cy)) * 2.1
    var p = bufA
    var next = bufB
    place(size, cx, cy, bend, waves, waveCount, p)
    var high = 0
    while (size > LEAST) {
        val gray = LOW + 0.003 * high + 0.03 * twistMore
        // A small one lies lower, so its shadow is shorter.
        val deep = clamp(size / 60.0, 0.12, 1.0)
        var i = 0
        while (i < 6) {
            val j = (i + 2) % 6
            with(s) { shadow(p[j], p[j + 1], p[i], p[i + 1], 3.0 * deep, 11.0 * deep, gray - 0.05) }
            i += 2
        }
        val nextSize = size * EACH
        place(nextSize, cx, cy, bend, waves, waveCount, next)
        if (nextSize > LEAST) {
            around(s, p, next, gray)
        } else {
            s.tri(p[0], p[1], p[2], p[3], p[4], p[5], gray)
        }
        i = 0
        while (i < 6) {
            val j = (i + 2) % 6
            val up = clamp(((p[j] - p[i]) / hypot(p[j] - p[i], p[j + 1] - p[i + 1])) * 1.3 - 0.1)
            s.line(p[i], p[i + 1], p[j], p[j + 1], gray + 0.055 * up, gray + 0.055 * up, if (up > 0.0) 1.0 else 0.5)
            i += 2
        }
        val tmp = p
        p = next
        next = tmp
        size = nextSize
        high++
    }
}
