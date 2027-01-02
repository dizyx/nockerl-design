package com.dizyx.nockerl.design.components.ground

import kotlin.math.ceil
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

/**
 * Terraces.kt: a landscape from straight above, as a map shows it. Each step is a layer that is cut
 * along straight lines, with a bright line at its upper side and a hard shadow below. The land
 * rises and sinks slowly, so the steps wander. A message sends a swell through it, and a step of
 * its own runs out from there.
 */

private const val CELL = 104.0
private const val JITTER = 0.3
private const val STEPS = 7
private const val LOW = -0.036
private const val EACH = 0.0135 // how much brighter one step is than the one below

// Darker than this would be less than black on the dark ground, and a chip cuts that off before blending.
private const val SHADE = -0.09

/** How high the land is there, from 0 to 1. */
private fun land(
    x: Double,
    y: Double,
    view: View,
): Double {
    val t = view.time
    val waves =
        0.2 * sin(TAU * (x / 1130.0 + y / 1710.0 + t / 97.0)) +
            0.16 * sin(TAU * (x / 790.0 - y / 940.0 - t / 71.0 + 0.31)) +
            0.15 * sin(TAU * (x / 1490.0 - y / 560.0 + t / 113.0 + 0.62)) +
            0.07 * sin(TAU * (x / 430.0 + y / 610.0 + t / 61.0 + 0.18))
    return clamp(0.5 + waves + 0.3 * ring(view, x, y, 26_000.0), 0.0, 0.999)
}

/**
 * The net that the steps are cut from. It always lies in the same place, and `cells` has three
 * numbers of corners for each of its triangles.
 */
private class TerraceNet(
    val xs: FloatArray,
    val ys: FloatArray,
    val heights: FloatArray,
    val cells: IntArray,
)

private val netOf =
    kept { w, h ->
        val cols = ceil(w / CELL).toInt() + 3
        val rows = ceil(h / CELL).toInt() + 3
        val xs = FloatArray(cols * rows)
        val ys = FloatArray(cols * rows)
        val cells = IntArray((cols - 1) * (rows - 1) * 6)
        var at = 0
        var to = 0
        for (row in 0 until rows) {
            for (col in 0 until cols) {
                xs[at] =
                    (
                        (col - 1 + (if (row % 2 != 0) 0.5 else 0.0) + (chance(col, row) - 0.5) * 2.0 * JITTER) *
                            CELL
                    ).toFloat()
                ys[at] = ((row - 1 + (chance(col + 101, row + 211) - 0.5) * 2.0 * JITTER) * CELL).toFloat()
                if (row != rows - 1 && col != cols - 1) {
                    val below = at + cols
                    if (row % 2 != 0) {
                        cells[to] = at
                        cells[to + 1] = at + 1
                        cells[to + 2] = below + 1
                        cells[to + 3] = at
                        cells[to + 4] = below + 1
                        cells[to + 5] = below
                    } else {
                        cells[to] = at
                        cells[to + 1] = at + 1
                        cells[to + 2] = below
                        cells[to + 3] = at + 1
                        cells[to + 4] = below + 1
                        cells[to + 5] = below
                    }
                    to += 6
                }
                at++
            }
        }
        TerraceNet(xs, ys, FloatArray(xs.size), cells)
    }

private var flatBuf = DoubleArray(1024)
private var flatLen = 0
private var edgeX0 = DoubleArray(256)
private var edgeY0 = DoubleArray(256)
private var edgeX1 = DoubleArray(256)
private var edgeY1 = DoubleArray(256)
private var edgeAbove = BooleanArray(256)
private var edgeCount = 0

private fun pushFlat(
    x0: Double,
    y0: Double,
    x1: Double,
    y1: Double,
    x2: Double,
    y2: Double,
) {
    if (flatLen + 6 > flatBuf.size) flatBuf = flatBuf.copyOf(flatBuf.size * 2)
    flatBuf[flatLen++] = x0
    flatBuf[flatLen++] = y0
    flatBuf[flatLen++] = x1
    flatBuf[flatLen++] = y1
    flatBuf[flatLen++] = x2
    flatBuf[flatLen++] = y2
}

private fun pushEdge(
    x0: Double,
    y0: Double,
    x1: Double,
    y1: Double,
    isAbove: Boolean,
) {
    if (edgeCount == edgeX0.size) {
        val next = edgeX0.size * 2
        edgeX0 = edgeX0.copyOf(next)
        edgeY0 = edgeY0.copyOf(next)
        edgeX1 = edgeX1.copyOf(next)
        edgeY1 = edgeY1.copyOf(next)
        edgeAbove = edgeAbove.copyOf(next)
    }
    edgeX0[edgeCount] = x0
    edgeY0[edgeCount] = y0
    edgeX1[edgeCount] = x1
    edgeY1[edgeCount] = y1
    edgeAbove[edgeCount] = isAbove
    edgeCount++
}

internal fun terraces(
    s: Shapes,
    view: View,
) {
    val net = netOf(view.w, view.h)
    val xs = net.xs
    val ys = net.ys
    val heights = net.heights
    val cells = net.cells
    for (i in heights.indices) {
        heights[i] = (land(xs[i].toDouble(), ys[i].toDouble(), view) * STEPS).toFloat()
    }
    s.ground(view, LOW)
    for (step in 1 until STEPS) {
        val gray = LOW + step * EACH
        edgeCount = 0
        flatLen = 0
        var i = 0
        while (i < cells.size) {
            var p = cells[i]
            var q = cells[i + 1]
            var r = cells[i + 2]
            i += 3
            val isP = heights[p] > step
            val isQ = heights[q] > step
            val isR = heights[r] > step
            if (!isP && !isQ && !isR) continue
            if (isP && isQ && isR) {
                // What the next step covers as a whole is left out.
                if (min(heights[p], min(heights[q], heights[r])) <= step + 1) {
                    pushFlat(
                        xs[p].toDouble(),
                        ys[p].toDouble(),
                        xs[q].toDouble(),
                        ys[q].toDouble(),
                        xs[r].toDouble(),
                        ys[r].toDouble(),
                    )
                }
                continue
            }
            // `p` is the corner that is alone on its side of the edge.
            if (isP == isR) {
                val oldP = p
                p = q
                q = r
                r = oldP
            } else if (isP == isQ) {
                val oldP = p
                p = r
                r = q
                q = oldP
            }
            val hp = heights[p].toDouble()
            val hq = heights[q].toDouble()
            val hr = heights[r].toDouble()
            val xp = xs[p].toDouble()
            val yp = ys[p].toDouble()
            val xq = xs[q].toDouble()
            val yq = ys[q].toDouble()
            val xr = xs[r].toDouble()
            val yr = ys[r].toDouble()
            val toQ = (step - hp) / (hq - hp)
            val toR = (step - hp) / (hr - hp)
            val x0 = xp + (xq - xp) * toQ
            val y0 = yp + (yq - yp) * toQ
            val x1 = xp + (xr - xp) * toR
            val y1 = yp + (yr - yp) * toR
            val isAlone = hp > step
            if (isAlone) {
                pushFlat(xp, yp, x0, y0, x1, y1)
            } else {
                pushFlat(x0, y0, xq, yq, xr, yr)
                pushFlat(x0, y0, xr, yr, x1, y1)
            }
            val ex0: Double
            val ey0: Double
            val ex1: Double
            val ey1: Double
            if (x1 < x0) {
                ex0 = x1
                ey0 = y1
                ex1 = x0
                ey1 = y0
            } else {
                ex0 = x0
                ey0 = y0
                ex1 = x1
                ey1 = y1
            }
            val isOver = (ex1 - ex0) * (yp - ey0) - (ey1 - ey0) * (xp - ex0) < 0.0
            pushEdge(ex0, ey0, ex1, ey1, isOver == isAlone)
        }
        for (e in 0 until edgeCount) {
            if (edgeAbove[e]) {
                with(s) { shadow(edgeX0[e], edgeY0[e], edgeX1[e], edgeY1[e], 3.0, 10.0, SHADE, 0.45) }
            }
        }
        var f = 0
        while (f < flatLen) {
            s.tri(flatBuf[f], flatBuf[f + 1], flatBuf[f + 2], flatBuf[f + 3], flatBuf[f + 4], flatBuf[f + 5], gray)
            f += 6
        }
        for (e in 0 until edgeCount) {
            val ex0 = edgeX0[e]
            val ey0 = edgeY0[e]
            val ex1 = edgeX1[e]
            val ey1 = edgeY1[e]
            val isAbove = edgeAbove[e]
            val dist = hypot(ex1 - ex0, ey1 - ey0)
            val up = if (isAbove) 0.0 else clamp(((ex1 - ex0) / (if (dist == 0.0) 1.0 else dist)) * 1.4 - 0.2)
            s.line(ex0, ey0, ex1, ey1, gray + 0.05 * up, gray + 0.05 * up, if (isAbove) 0.5 else 0.35 + 0.65 * up)
        }
    }
}
