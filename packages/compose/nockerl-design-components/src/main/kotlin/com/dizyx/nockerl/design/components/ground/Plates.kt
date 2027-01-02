package com.dizyx.nockerl.design.components.ground

import kotlin.math.floor
import kotlin.math.hypot
import kotlin.math.sin

/**
 * Plates.kt: thin triangles that stand at different heights, and rise and sink slowly. Each has a
 * bright line at its upper side and throws a hard shadow on the ones that stand lower. A message
 * makes one after the other jump up.
 */

private const val CELL = 128 // how large a cell is, with two triangles in it
private const val JITTER = 0.34 // how far a corner may lie from its place, as a part of a cell
private const val MOST = 2.4 // how high a plate can stand. 1 is the highest without a wave
private const val FALL_X = 3.0 // how far the shadow of one height falls
private const val FALL_Y = 13.0
private const val SHADE = 0.034
private const val LINE = 0.06

private class Point(
    val x: Double,
    val y: Double,
)

private class Plate(
    val a: Point,
    val b: Point,
    val c: Point,
    val x: Double,
    val y: Double,
    val own: Double,
    var high: Double = 0.0,
)

/** Where two plates meet, from left to right. At the edge of the page one of them is missing. */
private class Side(
    val from: Point,
    val to: Point,
    val fromIndex: Int,
    val toIndex: Int,
    var above: Plate? = null,
    var below: Plate? = null,
    /** How much its line is turned to the light. */
    val up: Double,
    /** On which plates its shadow can fall. */
    var reaches: Array<Plate> = emptyArray(),
)

private class PlateNet(
    val plates: Array<Plate>,
    val sides: Array<Side>,
)

/**
 * A shape that is cut, one corner after the other: where it is, and how far it lies inside of its
 * smooth edge. Two fixed buffers avoid per-frame allocation.
 */
private val cutA = DoubleArray(32)
private val cutB = DoubleArray(32)
private var cutLen = 0

private fun clipEdge(
    ux: Double,
    uy: Double,
    vx: Double,
    vy: Double,
    way: Double,
    src: DoubleArray,
    srcLen: Int,
    dst: DoubleArray,
): Int {
    if (srcLen == 0) return 0
    var out = 0
    var before = srcLen - 3
    var i = 0
    val dx = vx - ux
    val dy = vy - uy
    while (i < srcLen) {
        val last = way * (dx * (src[before + 1] - uy) - dy * (src[before] - ux))
        val now = way * (dx * (src[i + 1] - uy) - dy * (src[i] - ux))
        if ((now >= 0.0) != (last >= 0.0)) {
            val t = last / (last - now)
            dst[out++] = mix(src[before], src[i], t)
            dst[out++] = mix(src[before + 1], src[i + 1], t)
            dst[out++] = mix(src[before + 2], src[i + 2], t)
        }
        if (now >= 0.0) {
            dst[out++] = src[i]
            dst[out++] = src[i + 1]
            dst[out++] = src[i + 2]
        }
        before = i
        i += 3
    }
    return out
}

/** Cuts off what does not lie on the plate. Leaves the result in [cutB] with length [cutLen]. */
private fun cutTo(on: Plate) {
    val a = on.a
    val b = on.b
    val c = on.c
    val way = if ((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0.0) 1.0 else -1.0
    var len = clipEdge(a.x, a.y, b.x, b.y, way, cutA, cutLen, cutB)
    len = clipEdge(b.x, b.y, c.x, c.y, way, cutB, len, cutA)
    cutLen = clipEdge(c.x, c.y, a.x, a.y, way, cutA, len, cutB)
}

/** What falls down from a side when its plate stands `more` higher, as far as it lies on the plate `on`. */
private fun fallsOn(
    on: Plate,
    side: Side,
    more: Double,
    px: Double,
): Boolean {
    val from = side.from
    val to = side.to
    val deep = (((to.x - from.x) * FALL_Y - (to.y - from.y) * FALL_X) / hypot(to.x - from.x, to.y - from.y)) * more
    if (deep <= 1e-3) return false
    val far = more * (1.0 + px / deep)
    cutA[0] = from.x
    cutA[1] = from.y
    cutA[2] = deep
    cutA[3] = to.x
    cutA[4] = to.y
    cutA[5] = deep
    cutA[6] = to.x + FALL_X * far
    cutA[7] = to.y + FALL_Y * far
    cutA[8] = -px
    cutA[9] = from.x + FALL_X * far
    cutA[10] = from.y + FALL_Y * far
    cutA[11] = -px
    cutLen = 12
    cutTo(on)
    return cutLen > 0
}

/**
 * All plates of a page. Each corner of a grid lies a little beside its place, and the line between
 * the two plates of a cell goes the other way in every second cell, so it never looks like stripes.
 */
private val netOf =
    kept { w, h ->
        val cols = floor(w / CELL).toInt() + 1
        val rows = floor(h / CELL).toInt() + 1
        val points =
            Array((cols + 1) * (rows + 1)) { i ->
                val col = i % (cols + 1)
                val row = i / (cols + 1)
                if (col == 0 || row == 0 || col == cols || row == rows) {
                    Point((col * CELL).toDouble(), (row * CELL).toDouble())
                } else {
                    Point(
                        (col + (chance(col, row) - 0.5) * 2.0 * JITTER) * CELL,
                        (row + (chance(col + 101, row + 211) - 0.5) * 2.0 * JITTER) * CELL,
                    )
                }
            }
        val plates = ArrayList<Plate>(cols * rows * 2)
        val sides = LinkedHashMap<Long, Side>()
        val around = Array(points.size) { ArrayList<Plate>() }

        fun addSide(
            plate: Plate,
            ui: Int,
            vi: Int,
        ) {
            val u = points[ui]
            val v = points[vi]
            val swap = v.x < u.x || (v.x == u.x && v.y < u.y)
            val fromI = if (swap) vi else ui
            val toI = if (swap) ui else vi
            val from = points[fromI]
            val to = points[toI]
            val key = (fromI.toLong() shl 32) or (toI.toLong() and 0xffffffffL)
            val side =
                sides.getOrPut(key) {
                    Side(
                        from = from,
                        to = to,
                        fromIndex = fromI,
                        toIndex = toI,
                        up = clamp(((to.x - from.x) / hypot(to.x - from.x, to.y - from.y)) * 1.4 - 0.2),
                    )
                }
            val isAbove = (to.x - from.x) * (plate.y - from.y) - (to.y - from.y) * (plate.x - from.x) < 0.0
            if (isAbove) side.above = plate else side.below = plate
        }

        fun add(
            ai: Int,
            bi: Int,
            ci: Int,
            own: Double,
        ) {
            val a = points[ai]
            val b = points[bi]
            val c = points[ci]
            val plate = Plate(a, b, c, (a.x + b.x + c.x) / 3.0, (a.y + b.y + c.y) / 3.0, own)
            plates.add(plate)
            around[ai].add(plate)
            around[bi].add(plate)
            around[ci].add(plate)
            addSide(plate, ai, bi)
            addSide(plate, bi, ci)
            addSide(plate, ci, ai)
        }

        for (row in 0 until rows) {
            for (col in 0 until cols) {
                val at = row * (cols + 1) + col
                val tl = at
                val tr = at + 1
                val bl = at + cols + 1
                val br = at + cols + 2
                val own0 = chance(col * 2 + 11, row + 5)
                val own1 = chance(col * 2 + 1 + 11, row + 5)
                if ((col + row) % 2 == 0) {
                    add(tl, tr, br, own0)
                    add(tl, br, bl, own1)
                } else {
                    add(tl, tr, bl, own0)
                    add(tr, br, bl, own1)
                }
            }
        }
        val candidates = LinkedHashSet<Plate>()
        val matched = ArrayList<Plate>()
        for (side in sides.values) {
            val above = side.above ?: continue
            candidates.clear()
            candidates.addAll(around[side.fromIndex])
            candidates.addAll(around[side.toIndex])
            matched.clear()
            for (plate in candidates) {
                if (plate !== above && fallsOn(plate, side, MOST, 1.0)) {
                    matched.add(plate)
                }
            }
            if (matched.isNotEmpty()) {
                side.reaches = matched.toTypedArray()
            }
        }
        PlateNet(plates.toTypedArray(), sides.values.toTypedArray())
    }

private fun grayOf(plate: Plate): Double = 0.052 * (plate.high - 0.55)

internal fun plates(
    s: Shapes,
    view: View,
) {
    val net = netOf(view.w, view.h)
    val all = net.plates
    val sides = net.sides
    for (pIdx in all.indices) {
        val plate = all[pIdx]
        val x = plate.x
        val y = plate.y
        val own = plate.own
        val slow = 0.5 + 0.5 * sin(TAU * (own + view.time / 17.0 - (x + y * 1.4) / 1500.0))
        plate.high = clamp(own * 0.62 + 0.38 * slow + 1.7 * ring(view, x, y, 5200.0), 0.0, MOST)
    }
    for (pIdx in all.indices) {
        val plate = all[pIdx]
        s.tri(plate.a.x, plate.a.y, plate.b.x, plate.b.y, plate.c.x, plate.c.y, grayOf(plate))
    }

    // The bright line lies inside of the lower one of two plates, at its upper side.
    for (sIdx in sides.indices) {
        val side = sides[sIdx]
        val below = side.below ?: continue
        val up = side.up
        if (up == 0.0) continue
        val from = side.from
        val to = side.to
        val long = hypot(to.x - from.x, to.y - from.y)
        val wide = 0.5 + s.px * 1.5
        val nx = (-(to.y - from.y) / long) * wide
        val ny = ((to.x - from.x) / long) * wide
        val near = 0.5 + s.px / 2.0
        val gray = grayOf(below) + LINE * up
        s.corner(from.x, from.y, gray, 1.0, near)
        s.corner(to.x, to.y, gray, 1.0, near)
        s.corner(to.x + nx, to.y + ny, gray, 1.0, near - wide)
        s.corner(from.x, from.y, gray, 1.0, near)
        s.corner(to.x + nx, to.y + ny, gray, 1.0, near - wide)
        s.corner(from.x + nx, from.y + ny, gray, 1.0, near - wide)
    }

    for (sIdx in sides.indices) {
        val side = sides[sIdx]
        val above = side.above ?: continue
        val reaches = side.reaches
        for (rIdx in reaches.indices) {
            val plate = reaches[rIdx]
            val more = above.high - plate.high
            if (more <= 0.0 || !fallsOn(plate, side, more, s.px)) continue
            val gray = grayOf(plate) - SHADE
            var i = 6
            while (i < cutLen) {
                s.corner(cutB[0], cutB[1], gray, 1.0, cutB[2])
                s.corner(cutB[i - 3], cutB[i - 2], gray, 1.0, cutB[i - 1])
                s.corner(cutB[i], cutB[i + 1], gray, 1.0, cutB[i + 2])
                i += 3
            }
        }
    }

    // And where two of them meet, one pixel goes from the one to the other.
    for (sIdx in sides.indices) {
        val side = sides[sIdx]
        val above = side.above ?: continue
        val below = side.below ?: continue
        val from = side.from
        val to = side.to
        val deep =
            (((to.x - from.x) * FALL_Y - (to.y - from.y) * FALL_X) / hypot(to.x - from.x, to.y - from.y)) *
                (above.high - below.high)
        s.seam(
            from.x,
            from.y,
            to.x,
            to.y,
            grayOf(above),
            grayOf(below) + mix(LINE * side.up, -SHADE, clamp(deep / s.px)),
        )
    }
}
