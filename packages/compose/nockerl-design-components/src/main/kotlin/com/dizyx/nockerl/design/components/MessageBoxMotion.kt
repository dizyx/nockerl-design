package com.dizyx.nockerl.design.components

import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.sqrt

/*
 * The movement of the message box when it opens, without a single pixel of drawing. The web moves with the same lines
 * and the same numbers. Everything is a Double, as in a browser, so that both come to the same heights.
 */

/** How hard something is pulled. With a [damping] of 1 it comes to rest without going too far. */
internal class Pull(
    val stiffness: Double,
    val damping: Double,
)

/** Where something is, and how fast it moves, for each second. It can turn around at any moment. */
internal class Moving(
    var at: Double,
    var speed: Double = 0.0,
) {
    /** Pulls it toward [to], for a thousandth of a second. */
    fun step(
        to: Double,
        pull: Pull,
    ) {
        speed += (pull.stiffness * (to - at) - 2 * pull.damping * sqrt(pull.stiffness) * speed) * STEP
        at += speed * STEP
    }

    fun rest(to: Double) {
        at = to
        speed = 0.0
    }

    /** Nobody can see it move any more. */
    fun isStill(
        to: Double,
        close: Double = 0.0015,
    ): Boolean = abs(at - to) < close && abs(speed) < close * 14
}

/**
 * The three heights of the upper edge, from 0 (the message row alone) to 1 (the open box): the tag, the left shoulder,
 * and the right one. Only the first of them is pulled to where it has to go, and it pulls the others along. So nothing
 * has a delay, and one sees what pulls what.
 */
internal class EdgeHeights(
    isOpen: Boolean,
) {
    val tag = Moving(if (isOpen) 1.0 else 0.0)
    val left = Moving(tag.at)
    val right = Moving(tag.at)

    val lowest: Double get() = min(tag.at, min(left.at, right.at))

    /** One thousandth of a second further. */
    fun step(isOpen: Boolean) {
        if (isOpen) {
            tag.step(1.0, TAG_UP)
            left.step(tag.at, LEFT_UP)
            right.step(tag.at, RIGHT_UP)
        } else {
            // On the way back the shoulders fall first, so one sees the peak again.
            right.step(0.0, DOWN)
            left.step(0.0, DOWN)
            tag.step(min(left.at, right.at), DOWN)
        }
    }

    fun isStill(isOpen: Boolean): Boolean = all.all { it.isStill(if (isOpen) 1.0 else 0.0) }

    fun rest(isOpen: Boolean) = all.forEach { it.rest(if (isOpen) 1.0 else 0.0) }

    private val all get() = listOf(tag, left, right)
}

/** 0 up to [from], 1 from [to] on, and a soft way up in between. */
internal fun softly(
    value: Double,
    from: Double,
    to: Double,
): Double = max(0.0, min(1.0, (value - from) / (to - from))).let { it * it * (3 - 2 * it) }

/** A row or the tag comes, or goes. */
internal val COMES = Pull(300.0, 0.92)
internal val GOES = Pull(420.0, 1.0)

private val TAG_UP = Pull(260.0, 0.86)
private val LEFT_UP = Pull(700.0, 0.95)
private val RIGHT_UP = Pull(330.0, 0.95)
private val DOWN = Pull(420.0, 0.95)

/** One step is a thousandth of a second. */
private const val STEP = 0.001
