package com.dizyx.nockerl.design.components.ground

import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/**
 * Lines.kt: the line of the navigation, many times, one below the other. Each one rises to peaks
 * with straight sides, a little beside the ones of the line before, so together they draw a range
 * that moves. A message sends a peak along each line, one to the left and one to the right.
 */

private const val GAP = 24.0 // from one line to the next
private const val FAR = 330.0 // from one range to the next
private const val SIDE = 0.92 // how steep a peak is
private const val MOST = 130.0 // and how high it can get
private const val FLAT = 0.016 // how bright a flat line is
private const val FULL = 46.0 // at this height a line is as bright as it gets

/** Straight up and straight down again, from -1 to 1. */
private fun zag(x: Double): Double = abs((x - floor(x)) * 2.0 - 1.0) * 2.0 - 1.0

private var list = DoubleArray(128)

private fun lineTone(
    h: Double,
    most: Double,
): Double = mix(FLAT, most, clamp(h / FULL))

/** One side of a peak: what is below it in one gray, and its line. */
private fun side(
    s: Shapes,
    y: Double,
    x0: Double,
    h0: Double,
    x1: Double,
    h1: Double,
    top: Double,
) {
    if (x1 - x0 < 1e-4) return
    val isLit = h1 > h0
    s.under(x0, y - h0, x1, y - h1, x1, y + GAP, x0, y + GAP, (if (isLit) 0.012 else -0.016) * clamp(top / 60.0))
    val most = if (isLit) 0.09 else 0.046
    if (min(h0, h1) < FULL && max(h0, h1) > FULL) {
        val x = x0 + ((FULL - h0) / (h1 - h0)) * (x1 - x0)
        s.line(x0, y - h0, x, y - FULL, lineTone(h0, most), most)
        s.line(x, y - FULL, x1, y - h1, most, lineTone(h1, most))
    } else {
        s.line(x0, y - h0, x1, y - h1, lineTone(h0, most), lineTone(h1, most))
    }
}

internal fun lines(
    s: Shapes,
    view: View,
) {
    val time = view.time
    val waves = view.waves
    val waveCount = view.waveCount
    val ranges = ceil(view.w / FAR).toInt() + 2
    val needed = (ranges + waveCount * 2) * 2
    if (list.size < needed) list = DoubleArray((ranges + waveCount * 2) * 4)
    s.ground(view, 0.0)
    val lastRow = ceil((view.h + MOST) / GAP).toInt()
    for (i in -1..lastRow) {
        val y = (i + 0.5) * GAP
        var many = 0
        for (range in -1 until ranges - 1) {
            val own = chance(range, 5)
            val h = (60.0 + 66.0 * zag(y / mix(380.0, 560.0, own) + range * 0.61 - time / 44.0)) * (0.6 + 0.5 * own)
            if (h <= 0.0) continue
            list[many * 2] =
                (range + 0.5 + (own - 0.5) * 0.4) * FAR +
                84.0 * zag(y / mix(520.0, 760.0, own) + range * 0.37 + time / 58.0)
            list[many++ * 2 + 1] = h
        }
        for (wIdx in 0 until waveCount) {
            val wave = waves[wIdx]
            // Where the ring meets this line.
            val r = wave.age * FAST
            val dy = y - wave.y
            val far = r * r - dy * dy
            val x = if (far > 0.0) sqrt(far) else 0.0
            val h = 96.0 * strength(wave) * clamp(x / 90.0)
            if (h < 0.5) continue
            list[many * 2] = wave.x - x
            list[many++ * 2 + 1] = h
            list[many * 2] = wave.x + x
            list[many++ * 2 + 1] = h
        }
        many = seen(list, many, SIDE)
        var x = -2.0
        for (k in 0 until many) {
            val at = list[k * 2]
            val h = list[k * 2 + 1]
            val foot = at - h / SIDE
            if (foot > x) s.line(x, y, foot, y, FLAT)
            val from = max(x, foot)
            side(s, y, from, h - SIDE * (at - from), at, h, h)
            // Down to where the next one begins, or to the line.
            val next =
                if (k + 1 < many) {
                    (at + list[k * 2 + 2]) / 2.0 + (h - list[k * 2 + 3]) / (2.0 * SIDE)
                } else {
                    Double.POSITIVE_INFINITY
                }
            x = min(next, at + h / SIDE)
            side(s, y, at, h, x, h - SIDE * (x - at), h)
        }
        if (x < view.w) s.line(x, y, view.w + 2.0, y, FLAT)
    }
}
