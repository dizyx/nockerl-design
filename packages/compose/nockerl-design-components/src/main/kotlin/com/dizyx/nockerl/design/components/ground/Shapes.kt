package com.dizyx.nockerl.design.components.ground

import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.hypot

/**
 * Shapes.kt: every ground is a list of triangles, made anew for each picture by plain arithmetic.
 * So the same numbers work in a browser, on Android and on a Mac, a test can read them, and the
 * graphics chip only has to fill them. Each corner says how bright it is, and how far it lies
 * inside of a smooth edge.
 */

internal const val TAU: Double = PI * 2.0

/**
 * A number from 0 to 1 that looks like chance and is always the same for the same place. So a
 * ground looks the same every time.
 */
internal fun chance(
    x: Int,
    y: Int,
): Double {
    var h = x * 374_761_393 + y * 668_265_263
    h = (h xor (h ushr 13)) * 1_274_126_177
    h = h xor (h ushr 16)
    return (h and 0xffffff) / 16_777_216.0
}

internal fun clamp(
    value: Double,
    low: Double = 0.0,
    high: Double = 1.0,
): Double =
    if (value < low) {
        low
    } else if (value > high) {
        high
    } else {
        value
    }

internal fun mix(
    a: Double,
    b: Double,
    t: Double,
): Double = a + (b - a) * t

/** Somebody has sent something: a ring that runs out from there. */
internal class Wave(
    var x: Double = 0.0,
    var y: Double = 0.0,
    /** In seconds. */
    var age: Double = 0.0,
    /** 1 for a message, and less for an answer. */
    var much: Double = 0.0,
)

internal val EMPTY_WAVES: Array<Wave> = emptyArray()

/** What a ground is drawn for. All lengths are in points, so they do not depend on the screen. */
internal class View(
    var w: Double = 0.0,
    var h: Double = 0.0,
    /** How many pixels of the screen one point has. */
    var dpr: Double = 1.0,
    /** In seconds. */
    var time: Double = 0.0,
    var waves: Array<Wave> = EMPTY_WAVES,
    var waveCount: Int = waves.size,
)

/** How far a ring runs in a second. */
internal const val FAST: Double = 760.0

/** After so many seconds nobody sees anything of a wave any more. */
internal const val WAVE_LASTS: Double = 4.5

internal fun strength(wave: Wave): Double = wave.much * exp(-wave.age * 0.95)

/** How much of one wave is at a place right now, from 0 to about 1. */
internal fun ringOf(
    wave: Wave,
    x: Double,
    y: Double,
    wide: Double = 17_000.0,
): Double {
    val off = hypot(x - wave.x, y - wave.y) - wave.age * FAST
    return strength(wave) * exp((-off * off) / wide)
}

/** The same, for all waves together. */
internal fun ring(
    view: View,
    x: Double,
    y: Double,
    wide: Double = 17_000.0,
): Double {
    var sum = 0.0
    val waves = view.waves
    for (i in 0 until view.waveCount) {
        sum += ringOf(waves[i], x, y, wide)
    }
    return sum
}

/** How many numbers one corner has. */
internal const val SIZE: Int = 6

/** For an edge that is not smooth, so everything lies far inside of it. */
private const val INSIDE: Double = 9999.0

/**
 * The list. Each corner has six numbers: where it is (2), how much brighter than the ground it is
 * (1), how solid (1), and how far it lies inside of two smooth edges (2). What comes later lies on
 * top. Between its corners everything goes evenly, and within one pixel around a smooth edge it
 * fades out.
 */
internal class Shapes {
    var all: FloatArray = FloatArray(SIZE * 3 * 2048)

    /** How many corners there are. */
    var many: Int = 0

    /** One pixel of the screen, in points. */
    var px: Double = 1.0

    fun begin(dpr: Double) {
        many = 0
        px = 1.0 / dpr
    }

    fun corner(
        x: Double,
        y: Double,
        gray: Double,
        solid: Double,
        inside: Double,
        also: Double = INSIDE,
    ) {
        val at = many++ * SIZE
        if (at + SIZE > all.size) {
            all = all.copyOf(all.size * 2)
        }
        val buf = all
        buf[at] = x.toFloat()
        buf[at + 1] = y.toFloat()
        buf[at + 2] = gray.toFloat()
        buf[at + 3] = solid.toFloat()
        buf[at + 4] = inside.toFloat()
        buf[at + 5] = also.toFloat()
    }

    /** A triangle in one gray, with hard edges. */
    fun tri(
        x0: Double,
        y0: Double,
        x1: Double,
        y1: Double,
        x2: Double,
        y2: Double,
        gray: Double,
        solid: Double = 1.0,
    ) {
        corner(x0, y0, gray, solid, INSIDE)
        corner(x1, y1, gray, solid, INSIDE)
        corner(x2, y2, gray, solid, INSIDE)
    }

    /** The same with four corners, one after the other. */
    fun quad(
        x0: Double,
        y0: Double,
        x1: Double,
        y1: Double,
        x2: Double,
        y2: Double,
        x3: Double,
        y3: Double,
        gray: Double,
        solid: Double = 1.0,
    ) {
        tri(x0, y0, x1, y1, x2, y2, gray, solid)
        tri(x0, y0, x2, y2, x3, y3, gray, solid)
    }

    /** All of the page. */
    fun ground(
        view: View,
        gray: Double,
    ) {
        quad(0.0, 0.0, view.w, 0.0, view.w, view.h, 0.0, view.h, gray)
    }

    /**
     * Where two flat parts meet: one pixel wide, from the gray of the one to the gray of the other.
     * `up` is the gray above a line that goes from left to right.
     */
    fun seam(
        x0: Double,
        y0: Double,
        x1: Double,
        y1: Double,
        up: Double,
        down: Double,
    ) {
        val long = hypot(x1 - x0, y1 - y0)
        if (long < 1e-6) return
        val nx = ((y1 - y0) / long) * px * 0.5
        val ny = (-(x1 - x0) / long) * px * 0.5
        corner(x0 + nx, y0 + ny, up, 1.0, INSIDE)
        corner(x1 + nx, y1 + ny, up, 1.0, INSIDE)
        corner(x1 - nx, y1 - ny, down, 1.0, INSIDE)
        corner(x0 + nx, y0 + ny, up, 1.0, INSIDE)
        corner(x1 - nx, y1 - ny, down, 1.0, INSIDE)
        corner(x0 - nx, y0 - ny, down, 1.0, INSIDE)
    }

    /** A thin line with two smooth sides, one point wide. */
    fun line(
        x0: Double,
        y0: Double,
        x1: Double,
        y1: Double,
        gray0: Double,
        gray1: Double = gray0,
        solid: Double = 1.0,
    ) {
        val long = hypot(x1 - x0, y1 - y0)
        if (long < 1e-6) return
        val out = 0.5 + px
        val nx = ((y1 - y0) / long) * out
        val ny = (-(x1 - x0) / long) * out
        val near = 0.5 - out
        val far = 0.5 + out
        corner(x0 + nx, y0 + ny, gray0, solid, near, far)
        corner(x1 + nx, y1 + ny, gray1, solid, near, far)
        corner(x1 - nx, y1 - ny, gray1, solid, far, near)
        corner(x0 + nx, y0 + ny, gray0, solid, near, far)
        corner(x1 - nx, y1 - ny, gray1, solid, far, near)
        corner(x0 - nx, y0 - ny, gray0, solid, far, near)
    }

    /**
     * What falls down from a side, as far as (fallX, fallY): a hard shadow. The side itself is
     * hidden by what throws it, so only the lower edge is smooth. Nothing falls from a side that
     * looks up.
     */
    fun shadow(
        x0: Double,
        y0: Double,
        x1: Double,
        y1: Double,
        fallX: Double,
        fallY: Double,
        gray: Double,
        solid: Double = 1.0,
    ) {
        val dist = hypot(x1 - x0, y1 - y0)
        val deep = ((x1 - x0) * fallY - (y1 - y0) * fallX) / (if (dist == 0.0) 1.0 else dist)
        if (deep <= 0.0) return
        val more = 1.0 + px / deep
        val dx = fallX * more
        val dy = fallY * more
        corner(x0, y0, gray, solid, deep)
        corner(x1, y1, gray, solid, deep)
        corner(x1 + dx, y1 + dy, gray, solid, -px)
        corner(x0, y0, gray, solid, deep)
        corner(x1 + dx, y1 + dy, gray, solid, -px)
        corner(x0 + dx, y0 + dy, gray, solid, -px)
    }

    /**
     * A shape with four corners whose first side, from (x0, y0) to (x1, y1), goes to the right and
     * is smooth. The two others lie below it, first the one below (x1, y1).
     */
    fun under(
        x0: Double,
        y0: Double,
        x1: Double,
        y1: Double,
        x2: Double,
        y2: Double,
        x3: Double,
        y3: Double,
        gray: Double,
    ) {
        val long = hypot(x1 - x0, y1 - y0)
        if (long < 1e-6) return
        val dx = x1 - x0
        val dy = y1 - y0
        val right = (dx * (y2 - y0) - dy * (x2 - x0)) / long
        val left = (dx * (y3 - y0) - dy * (x3 - x0)) / long
        if (left <= 0.0 && right <= 0.0) return
        // It goes one pixel over that side, along its two other sides. So two shapes beside each other still meet.
        val a = if (left > px) px / left else 0.0
        val b = if (right > px) px / right else 0.0
        val ax = x0 + (x0 - x3) * a
        val ay = y0 + (y0 - y3) * a
        val bx = x1 + (x1 - x2) * b
        val by = y1 + (y1 - y2) * b
        val belowA = (dx * (ay - y0) - dy * (ax - x0)) / long
        val belowB = (dx * (by - y0) - dy * (bx - x0)) / long
        corner(ax, ay, gray, 1.0, belowA)
        corner(bx, by, gray, 1.0, belowB)
        corner(x2, y2, gray, 1.0, right)
        corner(ax, ay, gray, 1.0, belowA)
        corner(x2, y2, gray, 1.0, right)
        corner(x3, y3, gray, 1.0, left)
    }
}

/**
 * Keeps what was made for the last few sizes. A page has a large ground, and its settings show
 * small ones beside it.
 */
internal class Kept<T : Any>(
    private val make: (Double, Double) -> T,
) {
    private val ws = DoubleArray(CAPACITY)
    private val hs = DoubleArray(CAPACITY)
    private val items = arrayOfNulls<Any>(CAPACITY)
    private var count = 0

    @Suppress("UNCHECKED_CAST")
    operator fun invoke(
        w: Double,
        h: Double,
    ): T {
        for (i in 0 until count) {
            if (ws[i] == w && hs[i] == h) {
                val hit = items[i] as T
                if (i != 0) {
                    for (j in i downTo 1) {
                        ws[j] = ws[j - 1]
                        hs[j] = hs[j - 1]
                        items[j] = items[j - 1]
                    }
                    ws[0] = w
                    hs[0] = h
                    items[0] = hit
                }
                return hit
            }
        }
        val made = make(w, h)
        val end = if (count < CAPACITY) count++ else CAPACITY - 1
        for (j in end downTo 1) {
            ws[j] = ws[j - 1]
            hs[j] = hs[j - 1]
            items[j] = items[j - 1]
        }
        ws[0] = w
        hs[0] = h
        items[0] = made
        return made
    }

    private companion object {
        const val CAPACITY = 6
    }
}

internal fun <T : Any> kept(make: (Double, Double) -> T): Kept<T> = Kept(make)

/**
 * Peaks with straight sides that stand in one row, sorted from left to right. One that lies behind
 * another one is taken out. `list` has two numbers for each, its place and its height, and the
 * answer says how many are left.
 */
internal fun seen(
    list: DoubleArray,
    many: Int,
    side: Double,
): Int {
    for (i in 1 until many) {
        val x = list[i * 2]
        val h = list[i * 2 + 1]
        var at = i
        while (at > 0 && list[(at - 1) * 2] > x) {
            list[at * 2] = list[at * 2 - 2]
            list[at * 2 + 1] = list[at * 2 - 1]
            at--
        }
        list[at * 2] = x
        list[at * 2 + 1] = h
    }
    var left = 0
    for (i in 0 until many) {
        val x = list[i * 2]
        val h = list[i * 2 + 1]
        if (left > 0 && list[left * 2 - 1] - side * (x - list[left * 2 - 2]) >= h) continue
        while (left > 0 && h - side * (x - list[left * 2 - 2]) >= list[left * 2 - 1]) left--
        list[left * 2] = x
        list[left * 2 + 1] = h
        left++
    }
    return left
}
