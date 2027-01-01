package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * One card of a page with widgets. The page puts it where it belongs, and from there it is only pushed: back to where it was
 * a moment ago. One that has another shape now grows to that, or shrinks.
 *
 * @param isThere it does not have to come. At first, all of them simply are there.
 */
@Stable
internal class GridCard(
    val id: String,
    isThere: Boolean,
) {
    /** Where it belongs, in pixels, and in which rows that is. */
    var box = IntRect.Zero
        private set
    private var rows = IntRange.EMPTY

    /** How much of the page it takes, as soon as it has a place. */
    private var shape: NockerlWidgetShape? = null

    /** How large it is there. */
    var size by mutableStateOf(IntSize.Zero)
        private set

    /** Its number in the order that one sees. */
    var number = 0
        private set

    /** Whether somebody has made it larger. Nothing, where nobody can do that. */
    var isLarge: Boolean? = null
        private set

    /** How far it still is away from its place. */
    val x = Moving(0.0)
    val y = Moving(0.0)

    /** How much wider and higher it still is than there. Below 0 it is smaller. */
    private val wider = Moving(0.0)
    private val higher = Moving(0.0)
    private val all = listOf(x, y, wider, higher)

    /** It has another shape now, and lies above the others until it is as large as that. */
    var isAbove by mutableStateOf(false)
        private set

    /** So many thousandths of a second it waits until it comes. */
    private var waits = if (isThere) 0 else WAITS_FOR

    /** How much of it is there, from 0 to 1. */
    var seen = if (isThere) 1.0 else 0.0
        private set

    /** It is on its way out, and has no place any more. */
    var isGone = false
        private set

    /** It really exists. That is only so near the window. */
    var isMade = false

    /** While it comes and goes, it is a little smaller. */
    val large: Double get() = 1 - SMALLER_BY * (1 - seen) * (1 - seen)

    /** Whoever [glides] begins where he is, and as large as he is. */
    fun belongsTo(
        box: IntRect,
        rows: IntRange,
        number: Int,
        its: GridCell,
        glides: Boolean,
    ) {
        if (glides && shape != null) {
            x.at += this.box.left - box.left
            y.at += this.box.top - box.top
            if (shape != its.takes.shape) {
                wider.at += this.box.width - box.width
                higher.at += this.box.height - box.height
                isAbove = true
            }
        }
        this.box = box
        this.rows = rows
        this.number = number
        shape = its.takes.shape
        isLarge = its.isLarge
        size = box.size
    }

    /** How large it is right now, for whoever has read the picture before. */
    fun sizeNow(): IntSize =
        IntSize(max(0, (size.width + wider.at).roundToInt()), max(0, (size.height + higher.at).roundToInt()))

    fun isIn(rows: IntRange): Boolean = this.rows.first <= rows.last && this.rows.last >= rows.first

    /** It goes away, and stands still while it does. */
    fun goes() {
        isGone = true
        isAbove = false
        for (one in all) one.speed = 0.0
    }

    /** It is wanted. One that was on its way out turns around at once. */
    fun stays() {
        if (isGone) waits = 0
        isGone = false
    }

    fun step() {
        if (isGone) {
            seen = max(0.0, seen - 1.0 / GOES_FOR)
            return
        }
        for (one in all) one.step(0.0, NAV_RUNS_ALONG)
        if (waits > 0) waits-- else seen = min(1.0, seen + 1.0 / COMES_FOR)
    }

    fun isStill(): Boolean = if (isGone) seen == 0.0 else seen == 1.0 && all.all { it.isStill(0.0, UNSEEN) }

    fun rest() {
        for (one in all) one.rest(0.0)
        isAbove = false
        waits = 0
        seen = 1.0
    }
}

/** So many milliseconds a card needs to go. What comes waits nearly as long, so nobody has to read two at once. */
private const val GOES_FOR = 110
private const val WAITS_FOR = 90
private const val COMES_FOR = 180

/** So much smaller it is at its beginning and at its end. */
private const val SMALLER_BY = 0.06

/** Nobody sees a movement of less than that, in pixels. */
internal const val UNSEEN = 0.25
