package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.awaitHorizontalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.awaitVerticalTouchSlopOrCancellation
import androidx.compose.foundation.gestures.drag
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerId
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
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

/** Where something on the strip of the line (or on its peak, shifted by [origin]) is, seen from the line. */
internal fun PointerInputScope.onLine(
    position: Offset,
    room: NavLineRoom,
    isMirrored: Boolean,
    origin: IntOffset = IntOffset.Zero,
): NavLinePoint {
    val fromStart = origin.x + if (isMirrored) size.width - position.x else position.x
    val x = Dp(fromStart / density).value.toDouble()
    val y = Dp((origin.y + position.y) / density).value.toDouble()
    return if (room.shape == NavLineShape.SIDE) NavLinePoint(y, x - room.base) else NavLinePoint(x, y - room.base)
}

/**
 * A finger on the line. The first movement decides what it does: away from the line **it pulls,** and along the line **it
 * slides.** Then the tip comes out by itself, so that a thumb can stay on the strip. A tap stays a tap, and so does a finger
 * that is not quite still. It can begin anywhere on the strip that belongs to the line, or on its peak.
 *
 * When the line stays out, a finger pushes it back.
 *
 * **A finger that stays on a project** has that in its hand, and does nothing else any more.
 *
 * @param isMirrored whether the line is at the right side, for a language that is read from there.
 * @param onFeel called with what a finger feels: it has got to another sign, or something happens to the one in its hand.
 * @param origin where this touch area begins in the frame's logical coordinates (from start and top).
 */
internal suspend fun PointerInputScope.pullsLine(
    model: NavLineModel,
    isMirrored: Boolean,
    onFeel: (HapticFeedbackType) -> Unit,
    origin: () -> IntOffset = { IntOffset.Zero },
) = awaitEachGesture {
    val down = awaitFirstDown(requireUnconsumed = false)
    val room = model.room ?: return@awaitEachGesture

    fun PointerInputChange.onLine() = onLine(position, room, isMirrored, origin())
    val project = model.hold.projectAt(down.onLine())
    val isOut = model.isOut || model.isAll
    val start =
        awaitOrHolds(
            down = down,
            canHold = project != null,
            move = { if (isOut) awaitPush(down, model, isMirrored) else awaitFirstMove(down) },
            holds = { project?.let { carries(it, down, model.hold, onFeel) { change -> change.onLine() } } },
        ) ?: return@awaitEachGesture
    if (isOut) return@awaitEachGesture pushesBack(start, model) { it.onLine().away }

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
        if (model.pullTo(next.tip())) onFeel(HapticFeedbackType.SegmentFrequentTick)
        next.consume()
        next = awaitOnly(down.id)
    }
    model.letGo(isTakenBack = next?.isConsumed != false, slides)
}

/**
 * Waits for the [move] that decides what a finger does. When it has stayed where it is for so long that a project comes up,
 * it [holds] that, and there is no move any more.
 */
private suspend fun AwaitPointerEventScope.awaitOrHolds(
    down: PointerInputChange,
    canHold: Boolean,
    move: suspend AwaitPointerEventScope.() -> PointerInputChange?,
    holds: suspend AwaitPointerEventScope.() -> Unit,
): PointerInputChange? {
    if (!canHold) return move()
    var isLate = true
    val start = withTimeoutOrNull(HOLDS_AFTER) { move().also { isLate = false } }
    if (!isLate) return start
    // It has gone along the names meanwhile, so it can still push them back.
    if ((last(down).position - down.position).getDistance() >= viewConfiguration.touchSlop) return move()
    holds()
    return null
}

/** Where this finger is right now. */
private fun AwaitPointerEventScope.last(down: PointerInputChange): PointerInputChange =
    currentEvent.changes.firstOrNull { it.id == down.id } ?: down

/** The [project] is where the finger is, until that lets go. Nobody else hears of this finger any more, so no sign hears a tap. */
private suspend fun AwaitPointerEventScope.carries(
    project: NavSignState,
    down: PointerInputChange,
    hold: NavLineHold,
    onFeel: (HapticFeedbackType) -> Unit,
    onLine: (PointerInputChange) -> NavLinePoint,
) {
    hold.take(project, onLine(down), onLine(last(down)))?.let(onFeel)
    var next = awaitOnly(down.id)
    while (next != null && next.pressed && !next.isConsumed) {
        hold.goTo(onLine(next))?.let(onFeel)
        next.consume()
        next = awaitOnly(down.id)
    }
    hold.letGo(isTakenBack = next?.isConsumed != false)
    next?.consume()
}

/** Another finger changes nothing meanwhile, wherever on the line it comes down. So no sign hears of that either. */
internal suspend fun AwaitPointerEventScope.awaitOnly(finger: PointerId): PointerInputChange? {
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

/** Waits until this finger goes toward the edge of the screen. The names are above it, and can be moved. */
private suspend fun AwaitPointerEventScope.awaitPush(
    down: PointerInputChange,
    model: NavLineModel,
    isMirrored: Boolean,
): PointerInputChange? =
    if (model.room?.shape == NavLineShape.SIDE) {
        awaitHorizontalTouchSlopOrCancellation(down.id) { change, over ->
            if ((over > 0) == isMirrored) change.consume()
        }
    } else {
        awaitVerticalTouchSlopOrCancellation(down.id) { change, over -> if (over < 0) change.consume() }
    }

/** From then on it pushes the line back. */
private suspend fun AwaitPointerEventScope.pushesBack(
    start: PointerInputChange,
    model: NavLineModel,
    away: (PointerInputChange) -> Double,
) {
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
