package com.dizyx.nockerl.design.components

import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.runtime.Stable
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.LayoutCoordinates

/*
 * What the movement of the filter is made of: what goes to where it belongs, the rows of its card, and what somebody can
 * choose there.
 */

/**
 * A row in the card of the filter.
 *
 * @property turn the later it is, the later the row comes.
 * @property isAlong the upper row goes along with the edge of the card when that gets higher or lower.
 * @property apart so much closer together its things stand at first than at rest, each one than the next.
 */
@Stable
internal class FilterRow(
    val turn: Double,
    val isAlong: Boolean = false,
    val apart: Double = 0.0,
) {
    /** Where it stands without any movement, and what is in it. */
    var outside: LayoutCoordinates? = null
    var inside: LayoutCoordinates? = null

    /** How far its lower edge is below the upper one of the card. */
    var bottom = 0.0
}

/**
 * Something in the card that somebody can choose.
 *
 * @property canHave whether one of the two outlines can go around it. Whatever can be pushed to the side brings its own.
 */
@Stable
internal class FilterItem(
    val pick: FilterPick,
    val row: FilterRow,
    val canHave: () -> Boolean = { true },
) {
    /** Where a finger is on it, and what the outline goes around when that is smaller. */
    var touch: LayoutCoordinates? = null
    var place: LayoutCoordinates? = null

    /** The keyboard comes to it. */
    val focus = FocusRequester()
    val keys = MutableInteractionSource()
    var box = FilterBox(0.0, 0.0, 0.0, 0.0)

    /** The kinds stand closer together while they come. */
    var shift = 0.0

    /** Where a finger is on it, or nothing when somebody has pushed it out of view. */
    fun boundsIn(other: LayoutCoordinates): Rect? =
        touch?.takeIf { it.isAttached && other.isAttached }?.let { other.localBoundingBoxOf(it) }
}

/** An outline around what is chosen. It goes from one thing to another, and each of both is where it is right now. */
internal class FilterOutline {
    var pick: FilterPick? = null

    /** Where it goes. While it fades away it still goes there, although nothing has it any more. */
    var to: FilterPick? = null

    /** What it comes from, or the place where it was when somebody has changed his mind. */
    var from: FilterPick? = null
    var fromAt: FilterBox? = null
    var at: FilterBox? = null

    /** How far it is on its way, and how much of it is there. */
    val way = Goes(1.0, pixels = 200.0)
    val there = Goes(pixels = 100.0)
}

/**
 * Something that goes to where it belongs, and can stand still for a moment first.
 *
 * @param pixels how far it is from 0 to 1.
 */
internal class Goes(
    at: Double = 0.0,
    pixels: Double = 1.0,
) {
    private val one = Moving(at)
    private val close = 0.25 / pixels
    private var pull = STANDS
    private var waits = 0
    var to = at
        private set

    val at: Double get() = one.at

    /** For each second. */
    val speed: Double get() = one.speed

    /** Nobody can see it move any more. */
    val isThere: Boolean get() = waits == 0 && one.isStill(to, close)

    /** @param wait so many thousandths of a second. Only what stands still waits. Whoever turns around does it at once. */
    fun go(
        to: Double,
        pull: Pull,
        wait: Int = 0,
    ) {
        if (to != this.to) waits = if (one.isStill(this.to, close)) wait else 0
        this.to = to
        this.pull = pull
    }

    fun jump(at: Double) {
        to = at
        rest()
    }

    fun rest() {
        one.rest(to)
        waits = 0
    }

    fun step() = if (waits > 0) waits-- else one.step(to, pull)
}

/** It goes nowhere yet. */
private val STANDS = Pull(1.0, 1.0)
