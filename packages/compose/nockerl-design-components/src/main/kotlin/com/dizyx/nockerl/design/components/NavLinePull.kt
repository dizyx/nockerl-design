package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.awaitVerticalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.drag
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerId
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.unit.Dp
import kotlin.math.abs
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

    fun isStill(): Boolean {
        if (!isHeld) return back?.isStill != false
        return behindAlong.isStill(0.0, close = 0.05) && behindAway.isStill(0.0, close = 0.05)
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

/** Where something on the strip of the line is, seen from the line. */
internal fun PointerInputScope.onLine(
    position: Offset,
    room: NavLineRoom,
    isMirrored: Boolean,
): NavLinePoint {
    val x = Dp((if (isMirrored) size.width - position.x else position.x) / density).value.toDouble()
    val y = Dp(position.y / density).value.toDouble()
    return if (room.shape == NavLineShape.SIDE) NavLinePoint(y, x - room.base) else NavLinePoint(x, y - room.base)
}

/**
 * A finger on the line. The first movement decides what it does: away from the line **it pulls,** and along the line **it
 * slides.** Then the tip comes out by itself, so that a thumb can stay on the strip. A tap stays a tap, and so does a finger
 * that is not quite still. It can begin anywhere on the strip that belongs to the line.
 *
 * When the line stays out, a finger pushes it back.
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

    fun PointerInputChange.onLine() = onLine(position, room, isMirrored)
    if (model.isOut || model.isAll) return@awaitEachGesture pushesBack(down, model, isMirrored) { it.onLine().away }

    val start = awaitFirstMove(down) ?: return@awaitEachGesture
    val (from, to) = down.onLine() to start.onLine()
    val away = to.away - from.away
    var slides = away <= 0 || away < STEEP * abs(to.along - from.along)

    /** A finger that is further away than the tip has come out by itself pulls it from then on. */
    fun PointerInputChange.tip(): NavLinePoint {
        val at = onLine()
        slides = slides && at.away <= room.shape.comesOut
        return if (slides) at.copy(away = room.shape.comesOut) else at
    }
    model.pullFrom(start.tip())
    var next: PointerInputChange? = start
    while (next != null && next.pressed && !next.isConsumed) {
        if (model.pullTo(next.tip())) onSign()
        next.consume()
        next = awaitOnly(down.id)
    }
    model.letGo(isTakenBack = next?.isConsumed != false, slides)
}

/** Another finger changes nothing meanwhile, wherever on the line it comes down. So no sign hears of that either. */
private suspend fun AwaitPointerEventScope.awaitOnly(finger: PointerId): PointerInputChange? {
    val (own, others) = awaitPointerEvent(PointerEventPass.Initial).changes.partition { it.id == finger }
    others.forEach { it.consume() }
    return own.firstOrNull()
}

/** Waits until this finger has moved so far that it is no tap any more. Then nobody else gets it. */
private suspend fun AwaitPointerEventScope.awaitFirstMove(down: PointerInputChange): PointerInputChange? {
    while (true) {
        val next = awaitPointerEvent().changes.firstOrNull { it.id == down.id }
        if (next == null || !next.pressed || next.isConsumed) return null
        if ((next.position - down.position).getDistance() >= viewConfiguration.touchSlop) return next
    }
}

/** A finger that goes toward the edge of the screen pushes the line back. The names are above it then, and can be moved. */
private suspend fun AwaitPointerEventScope.pushesBack(
    down: PointerInputChange,
    model: NavLineModel,
    isMirrored: Boolean,
    away: (PointerInputChange) -> Double,
) {
    val start =
        if (model.room?.shape == NavLineShape.SIDE) {
            awaitHorizontalTouchSlopOrCancellation(down.id) { change, over ->
                if ((over > 0) == isMirrored) change.consume()
            }
        } else {
            awaitVerticalTouchSlopOrCancellation(down.id) { change, over -> if (over < 0) change.consume() }
        } ?: return
    var by = 0.0
    val hasPushed =
        drag(start.id) { change ->
            by = max(0.0, away(start) - away(change))
            model.push(by)
            change.consume()
        }
    model.push(null)
    if (hasPushed && by >= NAV_LEAST_PUSH) model.pushBack()
}

/** So far a finger has to go away from the line for each step along it. Otherwise it slides. */
private const val STEEP = 0.8
