package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * One card of a page with widgets. The page puts it where it belongs, and from there it is only pushed: back to where it was
 * a moment ago, or to where somebody holds it. One that has another shape now grows to that, or shrinks.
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
    var shape: NockerlWidgetShape? = null
        private set

    /** What it is called, for TalkBack and for moving with the keyboard. */
    var name = ""
        private set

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
    private val sizeMoves = listOf(wider, higher)
    private val all = listOf(x, y, wider, higher)

    /** It has another shape now, and its frame glides between the two sizes. */
    var isGrowing by mutableStateOf(false)
        private set

    /** It lies above the others: while growing, while held, or while sinking back into place. */
    var isAbove by mutableStateOf(false)
        private set

    /** So many thousandths of a second it waits until it comes. */
    private var waits = if (isThere) 0 else WAITS_FOR

    /** How much of it is there, and how far it is lifted, both from 0 to 1. */
    var seen = if (isThere) 1.0 else 0.0
        private set
    var up = 0.0
        private set

    /** Smooth lift progress from 0 to 1, matching the web's curve. */
    val lifted: Double get() = softly(up, 0.0, 1.0)

    /** It is on its way out, and has no place any more. */
    var isGone = false
        private set

    /** It really exists. That is only so near the window. */
    var isMade = false

    /** Focus handles: the card's own head button (for [NockerlWidget]) and its cell container (for any custom card). */
    val headFocus = FocusRequester()
    val cellFocus = FocusRequester()
    var headClaimsFocus = false
    var headClaimsActions = false

    /** For a large card with a scrolling body, where its head ends in pixels. Null means the whole card can be held. */
    var headBottom: Int? = null

    /** While it comes and goes it is a little smaller; while held it is 1.03 as large. */
    val large: Double get() = (1 - SMALLER_BY * (1 - seen) * (1 - seen)) * (1 + LARGER_BY * lifted)

    /** Where its upper-start corner is right now, in logical grid pixels. */
    fun cornerNow(): Offset = Offset((box.left + x.at).toFloat(), (box.top + y.at).toFloat())

    fun markAbove() {
        isAbove = true
    }

    fun requestFocus() {
        runCatching {
            if (headClaimsFocus) headFocus.requestFocus() else cellFocus.requestFocus()
        }
    }

    /** Whoever [glides] begins where he is, and as large as he is. */
    fun belongsTo(
        box: IntRect,
        rows: IntRange,
        number: Int,
        its: GridCell,
        glides: Boolean,
        isPinned: Boolean = false,
    ) {
        if (glides && shape != null) {
            if (!isPinned) {
                x.at += this.box.left - box.left
                y.at += this.box.top - box.top
            }
            if (shape != its.takes.shape) {
                wider.at += this.box.width - box.width
                higher.at += this.box.height - box.height
                isGrowing = true
                isAbove = true
            }
        }
        this.box = box
        this.rows = rows
        this.number = number
        shape = its.takes.shape
        name = its.name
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
        isGrowing = false
        isAbove = false
        for (one in all) one.speed = 0.0
    }

    /** It is wanted. One that was on its way out turns around at once. */
    fun stays() {
        if (isGone) waits = 0
        isGone = false
    }

    fun step(
        isHeld: Boolean = false,
        isPinned: Boolean = false,
    ) {
        val targetUp = if (isHeld) 1.0 else 0.0
        up = (up + (if (isHeld) 1.0 else -1.0) / LIFTS_FOR).coerceIn(0.0, 1.0)
        if (isGone) {
            seen = max(0.0, seen - 1.0 / GOES_FOR)
            return
        }
        for (one in sizeMoves) one.step(0.0, NAV_RUNS_ALONG)
        if (!isPinned) {
            x.step(0.0, NAV_RUNS_ALONG)
            y.step(0.0, NAV_RUNS_ALONG)
        }
        if (waits > 0) waits-- else seen = min(1.0, seen + 1.0 / COMES_FOR)
        if (up == targetUp && !isHeld && isGrowing && sizeMoves.all { it.isStill(0.0, UNSEEN) }) {
            isGrowing = false
        }
    }

    fun isStill(
        isHeld: Boolean = false,
        isPinned: Boolean = false,
    ): Boolean {
        if (isGone) return seen == 0.0
        val targetUp = if (isHeld) 1.0 else 0.0
        if (seen != 1.0 || up != targetUp) return false
        if (!sizeMoves.all { it.isStill(0.0, UNSEEN) }) return false
        return isPinned || (x.isStill(0.0, UNSEEN) && y.isStill(0.0, UNSEEN))
    }

    fun rest(isHeld: Boolean = false) {
        for (one in sizeMoves) one.rest(0.0)
        if (!isHeld) {
            x.rest(0.0)
            y.rest(0.0)
        }
        isGrowing = false
        isAbove = isHeld
        waits = 0
        seen = 1.0
        up = if (isHeld) 1.0 else 0.0
    }
}

/** So many milliseconds a card needs to go. What comes waits nearly as long, so nobody has to read two at once. */
private const val GOES_FOR = 110
private const val WAITS_FOR = 90
private const val COMES_FOR = 180

/** So long a card needs until it is up or down again, and how much larger it is up there. */
private const val LIFTS_FOR = 180
private const val LARGER_BY = 0.03

/** So much smaller it is at its beginning and at its end. */
private const val SMALLER_BY = 0.06

/** Nobody sees a movement of less than that, in pixels. */
internal const val UNSEEN = 0.25
