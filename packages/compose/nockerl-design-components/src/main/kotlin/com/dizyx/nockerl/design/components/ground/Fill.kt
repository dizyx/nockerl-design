package com.dizyx.nockerl.design.components.ground

import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min

/**
 * Fill.kt: the same picture as the graphics chip makes, by plain arithmetic. For older Android,
 * previews, software bitmaps and tests, where the ground stands still.
 */

/**
 * A number from 0 to 1 for a pixel of the screen, as different as possible from the ones beside
 * it. A screen has 255 steps for a gray, and in the dark theme one of them is 6 % more light. So a
 * gray between two steps becomes some pixels of the one and some of the other, and this number
 * decides which.
 */
internal fun dot(
    x: Double,
    y: Double,
): Double {
    val a = 0.06711056 * x + 0.00583715 * y
    val b = 52.9829189 * (a - floor(a))
    return b - floor(b)
}

internal fun fill(
    shapes: Shapes,
    w: Double,
    h: Double,
    dpr: Double,
    baseR: Double,
    baseG: Double,
    baseB: Double,
): IntArray {
    val wide = floor(w * dpr + 0.5).toInt()
    val high = floor(h * dpr + 0.5).toInt()
    if (wide <= 0 || high <= 0) return IntArray(0)
    val gray = FloatArray(wide * high)
    val all = shapes.all
    val limit = shapes.many * SIZE
    var at = 0
    while (at < limit) {
        val p = at
        var q = at + SIZE
        var r = at + SIZE * 2
        at += SIZE * 3
        val px = all[p].toDouble()
        val py = all[p + 1].toDouble()
        var qx = all[q].toDouble()
        var qy = all[q + 1].toDouble()
        var rx = all[r].toDouble()
        var ry = all[r + 1].toDouble()
        val twice = (qx - px) * (ry - py) - (qy - py) * (rx - px)
        if (twice == 0.0) continue
        if (twice < 0.0) {
            val tmp = q
            q = r
            r = tmp
            val tx = qx
            qx = rx
            rx = tx
            val ty = qy
            qy = ry
            ry = ty
        }
        val pxD = px * dpr
        val pyD = py * dpr
        val qxD = qx * dpr
        val qyD = qy * dpr
        val rxD = rx * dpr
        val ryD = ry * dpr

        // A pixel right on a side that two triangles have in common belongs to one of them.
        val qrDx = rxD - qxD
        val qrDy = ryD - qyD
        val qrLeast = if (ryD < qyD || (ryD == qyD && rxD > qxD)) 0.0 else Double.MIN_VALUE

        val rpDx = pxD - rxD
        val rpDy = pyD - ryD
        val rpLeast = if (pyD < ryD || (pyD == ryD && pxD > rxD)) 0.0 else Double.MIN_VALUE

        val pqDx = qxD - pxD
        val pqDy = qyD - pyD
        val pqLeast = if (qyD < pyD || (qyD == pyD && qxD > pxD)) 0.0 else Double.MIN_VALUE

        val part = 1.0 / (abs(twice) * dpr * dpr)
        val top = max(0, floor(min(py, min(qy, ry)) * dpr).toInt())
        val end = min(high, ceil(max(py, max(qy, ry)) * dpr).toInt() + 1)
        val from = max(0, floor(min(px, min(qx, rx)) * dpr).toInt())
        val to = min(wide, ceil(max(px, max(qx, rx)) * dpr).toInt() + 1)

        val pGray = all[p + 2]
        val qGray = all[q + 2]
        val rGray = all[r + 2]
        val pSolid = all[p + 3]
        val qSolid = all[q + 3]
        val rSolid = all[r + 3]
        val pIn = all[p + 4]
        val qIn = all[q + 4]
        val rIn = all[r + 4]
        val pAlso = all[p + 5]
        val qAlso = all[q + 5]
        val rAlso = all[r + 5]

        val minInside = min(min(min(pIn, qIn), min(rIn, pAlso)), min(qAlso, rAlso))
        val isFlat = pSolid == 1f && minInside > 99f && pGray == qGray && pGray == rGray

        for (y in top until end) {
            val yc = y + 0.5
            // First roughly where the row begins and ends in here, and then exactly.
            var left = from
            var right = to

            if (qrDy < 0.0) {
                val x = qxD + (qrDx * (yc - qyD)) / qrDy - 0.5
                left = max(left, min(to.toDouble(), floor(x) - 1.0).toInt())
            } else if (qrDy > 0.0) {
                val x = qxD + (qrDx * (yc - qyD)) / qrDy - 0.5
                right = min(right, max(from.toDouble(), ceil(x) + 2.0).toInt())
            }
            if (rpDy < 0.0) {
                val x = rxD + (rpDx * (yc - ryD)) / rpDy - 0.5
                left = max(left, min(to.toDouble(), floor(x) - 1.0).toInt())
            } else if (rpDy > 0.0) {
                val x = rxD + (rpDx * (yc - ryD)) / rpDy - 0.5
                right = min(right, max(from.toDouble(), ceil(x) + 2.0).toInt())
            }
            if (pqDy < 0.0) {
                val x = pxD + (pqDx * (yc - pyD)) / pqDy - 0.5
                left = max(left, min(to.toDouble(), floor(x) - 1.0).toInt())
            } else if (pqDy > 0.0) {
                val x = pxD + (pqDx * (yc - pyD)) / pqDy - 0.5
                right = min(right, max(from.toDouble(), ceil(x) + 2.0).toInt())
            }

            while (left < right) {
                val xc = left + 0.5
                if (
                    qrDx * (yc - qyD) - qrDy * (xc - qxD) >= qrLeast &&
                    rpDx * (yc - ryD) - rpDy * (xc - rxD) >= rpLeast &&
                    pqDx * (yc - pyD) - pqDy * (xc - pxD) >= pqLeast
                ) {
                    break
                }
                left++
            }
            while (right > left) {
                val xc = right - 0.5
                if (
                    qrDx * (yc - qyD) - qrDy * (xc - qxD) >= qrLeast &&
                    rpDx * (yc - ryD) - rpDy * (xc - rxD) >= rpLeast &&
                    pqDx * (yc - pyD) - pqDy * (xc - pxD) >= pqLeast
                ) {
                    break
                }
                right--
            }
            if (left >= right) continue
            val rowOffset = y * wide
            if (isFlat) {
                gray.fill(pGray, rowOffset + left, rowOffset + right)
                continue
            }
            for (x in left until right) {
                val xc = x + 0.5
                val u = (qrDx * (yc - qyD) - qrDy * (xc - qxD)) * part
                val v = (rpDx * (yc - ryD) - rpDy * (xc - rxD)) * part
                val t = (pqDx * (yc - pyD) - pqDy * (xc - pxD)) * part
                val g = pGray * u + qGray * v + rGray * t
                val sVal = pSolid * u + qSolid * v + rSolid * t
                val inVal = pIn * u + qIn * v + rIn * t
                val alsoVal = pAlso * u + qAlso * v + rAlso * t
                val solid = sVal * clamp(min(inVal, alsoVal) * dpr + 0.5)
                val idx = rowOffset + x
                gray[idx] = (gray[idx].toDouble() + (g - gray[idx].toDouble()) * solid).toFloat()
            }
        }
    }

    val pixels = IntArray(wide * high)
    val br = baseR * 255.0
    val bg = baseG * 255.0
    val bb = baseB * 255.0
    var i = 0
    for (y in 0 until high) {
        val yc = y + 0.5
        for (x in 0 until wide) {
            val more = gray[i].toDouble() * 255.0 + dot(x + 0.5, yc)
            val red = floor(br + more).toInt().coerceIn(0, 255)
            val green = floor(bg + more).toInt().coerceIn(0, 255)
            val blue = floor(bb + more).toInt().coerceIn(0, 255)
            pixels[i] = (0xff shl 24) or (red shl 16) or (green shl 8) or blue
            i++
        }
    }
    return pixels
}
