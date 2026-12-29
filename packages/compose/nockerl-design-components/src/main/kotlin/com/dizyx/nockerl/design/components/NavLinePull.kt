package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.awaitVerticalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.drag
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.unit.Dp
import kotlin.math.max

/**
 * The finger that pulls the line, and the line after it has let go. The tip of the peak is where the finger is. Only in the
 * first moment it is somewhere else, and catches up with it.
 */
internal class NavLinePull {
    private var finger: NavLinePoint? = null
    private val behindAlong = Moving(0.0)
    private val behindAway = Moving(0.0)
    private var back: NavLineLetGo? = null

    val isHeld: Boolean get() = finger != null

    /** How far the finger is away from the line. */
    val away: Double get() = finger?.away ?: 0.0

    /** How far the tip is pulled from its place at rest. When the line swings back, it is a little less than nothing. */
    val pulled: Double get() = finger?.let { it.pulled + behindAway.at } ?: back?.pulled ?: 0.0

    /** Where the tip is, along the line. Without a finger, the peak stands at [peak]. */
    fun along(peak: Double): Double = finger?.let { it.along + behindAlong.at } ?: peak

    fun feet(shape: NavLineShape): Double = if (isHeld) shape.feetAt(pulled) else back?.feet ?: NAV_PEAK_HALF

    /** A finger takes the line at a place, while its peak is somewhere else. */
    fun begin(
        at: NavLinePoint,
        peak: Double,
    ) {
        behindAlong.rest(along(peak) - at.along)
        behindAway.rest(pulled - at.pulled)
        finger = at
        back = null
    }

    fun goOn(at: NavLinePoint) {
        finger = at
    }

    fun letGo(
        shape: NavLineShape,
        staysOut: Boolean,
    ) {
        back = NavLineLetGo(pulled, shape, staysOut)
        finger = null
    }

    fun step() {
        behindAlong.step(0.0, NAV_RUNS_ALONG)
        behindAway.step(0.0, NAV_RUNS_ALONG)
        back?.step()
    }

    fun isStill(): Boolean =
        if (isHeld) {
            behindAlong.isStill(0.0, close = 0.05) && behindAway.isStill(0.0, close = 0.05)
        } else {
            back?.isStill
                ?: true
        }

    /** Everything is where it has to be. A finger stays where it is. */
    fun rest() {
        behindAlong.rest(0.0)
        behindAway.rest(0.0)
        back = null
    }

    /** The peak never gets flatter than it is at rest, also when the finger is closer to the line than its tip. */
    private val NavLinePoint.pulled get() = max(0.0, away - NAV_PEAK_DEEP)
}

/**
 * A finger that goes away from the line pulls it. A tap stays a tap, and so does a finger that is not quite still. It can
 * begin anywhere on the strip that belongs to the line.
 *
 * When the line stays out, a finger pushes it back in the same way.
 *
 * @param isMirrored whether the line is at the right side, for a language that is read from there.
 * @param onSign called when the finger gets to another sign.
 */
internal suspend fun PointerInputScope.pullsLine(
    model: NavLineModel,
    isMirrored: Boolean,
    onSign: () -> Unit,
) = awaitEachGesture {
    val down = awaitFirstDown(requireUnconsumed = false)
    val room = model.room ?: return@awaitEachGesture
    val isOut = model.isOut || model.isAll

    /** Where the finger is, seen from the line. */
    fun PointerInputChange.onLine(): NavLinePoint {
        val x = Dp((if (isMirrored) size.width - position.x else position.x) / density).value.toDouble()
        val y = Dp(position.y / density).value.toDouble()
        return if (room.shape == NavLineShape.SIDE) NavLinePoint(y, x - room.base) else NavLinePoint(x, y - room.base)
    }

    val start =
        if (room.shape == NavLineShape.SIDE) {
            awaitHorizontalTouchSlopOrCancellation(down.id) { change, over ->
                if ((over > 0) != isMirrored != isOut) change.consume()
            }
        } else {
            awaitVerticalTouchSlopOrCancellation(down.id) { change, over -> if ((over > 0) != isOut) change.consume() }
        } ?: return@awaitEachGesture
    if (isOut) {
        var by = 0.0
        val hasPushed =
            drag(start.id) { change ->
                by = max(0.0, start.onLine().away - change.onLine().away)
                model.push(by)
                change.consume()
            }
        model.push(null)
        if (hasPushed && by >= NAV_LEAST_PULL) model.pushBack()
        return@awaitEachGesture
    }
    model.pullFrom(start.onLine())

    fun goesTo(change: PointerInputChange) {
        if (model.pullTo(change.onLine())) onSign()
        change.consume()
    }
    goesTo(start)
    val hasLetGo = drag(start.id, ::goesTo)
    model.letGo(isTakenBack = !hasLetGo)
}
