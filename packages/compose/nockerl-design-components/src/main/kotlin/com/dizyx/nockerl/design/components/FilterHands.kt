package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEvent
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.isCtrlPressed
import androidx.compose.ui.input.pointer.isMetaPressed
import androidx.compose.ui.input.pointer.isShiftPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.unit.dp
import kotlin.math.abs

/**
 * A finger or a mouse on the filter of a page. Whoever stays on something sees it on the page, and sliding goes from one to
 * the next. Letting go keeps it, and beside everything it leaves all as it was. Holding a project takes it as well as the
 * others. Whoever begins on nothing pulls the card down, and that closes it.
 */
@Stable
internal class FilterHands(
    private val holds: FilterHolds,
) {
    private val state = holds.state
    private val motion = holds.motion

    /** What a finger feels. */
    var feels: (HapticFeedbackType) -> Unit = {}

    private var card: LayoutCoordinates? = null

    /** Hears whoever touches the open card. */
    fun onCard(): Modifier =
        Modifier.onPlaced { card = it }.pointerInput(this) {
            awaitEachGesture {
                val down = awaitFirstDown(requireUnconsumed = false)
                val own = card?.takeIf { it.isAttached } ?: return@awaitEachGesture
                // The search hears a finger by itself.
                val field = holds.field?.takeIf { it.isAttached }?.let { own.localBoundingBoxOf(it) }
                if (!state.isOpen || field?.contains(down.position) == true) return@awaitEachGesture
                follow(Press(down, motion.pickAt(down.position, own)))
            }
        }

    /** Hears whoever touches the pill. A tap opens it or closes it, and one can pull the open card down there, too. */
    fun onPill(): Modifier =
        Modifier.pointerInput(this) {
            awaitEachGesture {
                val down = awaitFirstDown()
                val press = Press(down, null)
                if (!state.isOpen) motion.press(true)
                follow(press)
                motion.press(false)
                if (press.isTap) toggle(((press.from.x - size.width / 2f) / density).toDouble())
            }
        }

    /** @param x so far beside the middle of the pill. The mountain begins there. */
    fun toggle(x: Double = 0.0) {
        motion.tapAt(x)
        state.open(!state.isOpen)
    }

    private suspend fun AwaitPointerEventScope.follow(press: Press) {
        val pick = press.pick
        if (pick != null) {
            press.feels(HapticFeedbackType.SegmentFrequentTick)
            if (!state.isOnlySwitch(pick)) state.rests = pick
        }
        while (true) {
            val event = awaitNext(press) ?: continue
            val change = event.changes.firstOrNull { it.id == press.id }
            // Something else needs the finger, like scrolling, or the phone has taken it away.
            if (change == null || change.isConsumed) return cancel(press)
            if (!change.pressed) return ends(press, change, event)
            if (!press.isDone) moves(press, change)
        }
    }

    /** The next thing that the finger does. Whoever holds a project for long enough takes it as well as the others. */
    private suspend fun AwaitPointerEventScope.awaitNext(press: Press): PointerEvent? {
        val pick = press.pick?.takeIf { it.what == FilterWhat.PROJECT && !press.hasMoved && !press.isDone }
        if (pick == null) return awaitPointerEvent()
        val left =
            viewConfiguration.longPressTimeoutMillis - (currentEvent.changes.maxOf { it.uptimeMillis } - press.since)
        withTimeoutOrNull(left.coerceAtLeast(1)) { awaitPointerEvent() }?.let { return it }
        press.isDone = true
        press.feels(HapticFeedbackType.LongPress)
        state.rests = null
        state.choose(pick, adds = true)
        return null
    }

    private fun AwaitPointerEventScope.moves(
        press: Press,
        change: PointerInputChange,
    ) {
        val by = change.position - press.from
        if (!press.hasMoved) {
            if (by.getDistance() <= viewConfiguration.touchSlop) return
            press.hasMoved = true
            motion.press(false)
            // From the upper row, down is a pull and sideways is a choice.
            if (press.isOnTop && by.y > abs(by.x)) {
                press.pick = null
                state.rests = null
            }
        }
        change.consume()
        val pick = press.pick
        if (pick == null) {
            press.runs(change)
            if (state.isOpen) motion.pullTo((by.y / density).toDouble())
            return
        }
        val now = under(press, change.position)
        if (now == press.now) return
        press.now = now
        if (state.isOnlySwitch(pick)) return
        if (now != null) press.feels(HapticFeedbackType.SegmentFrequentTick)
        state.rests = now
    }

    /** What is at his finger now. It has to be of the same sort as what he has pressed: a kind, or whose it is. */
    private fun AwaitPointerEventScope.under(
        press: Press,
        at: Offset,
    ): FilterPick? {
        val own = card?.takeIf { it.isAttached } ?: return null
        val next = motion.pickAt(at, own)?.pick
        val isKind = press.pick?.what == FilterWhat.KIND
        if (next != null && (next.what == FilterWhat.KIND) == isKind) return next
        // Between two things, the last one still counts.
        val last = motion.itemOf(press.now)?.boundsIn(own) ?: return null
        return press.now.takeIf { at in last.inflate(NEAR.toPx()) }
    }

    private fun AwaitPointerEventScope.ends(
        press: Press,
        change: PointerInputChange,
        event: PointerEvent,
    ) {
        val pick = press.pick
        if (pick == null) {
            if (!press.hasMoved || !state.isOpen) return
            change.consume()
            val isFar = change.position.y - press.from.y > FAR.toPx()
            if (isFar || press.isThrown(change, density)) state.open(false) else motion.letGo()
            return
        }
        change.consume()
        state.rests = null
        val now = press.now
        if (press.isDone || now == null || (state.isOnlySwitch(pick) && now != pick)) return
        press.feels(HapticFeedbackType.Confirm)
        val keys = event.keyboardModifiers
        state.choose(now, adds = keys.isShiftPressed || keys.isMetaPressed || keys.isCtrlPressed)
    }

    private fun cancel(press: Press) {
        press.isLost = true
        state.rests = null
        motion.letGo()
    }

    /** What happens between a finger that comes and one that goes. */
    private inner class Press(
        down: PointerInputChange,
        item: FilterItem?,
    ) {
        val id = down.id
        val from = down.position
        val since = down.uptimeMillis
        private val isMouse = down.type == PointerType.Mouse

        /** What he has pressed, and what he is on now. Without one, he pulls. */
        var pick = item?.pick
        var now = pick
        val isOnTop = item?.pick?.what == FilterWhat.GROUP
        var hasMoved = false

        /** He has held it, and it is taken. */
        var isDone = false

        /** Nobody has let go: the finger was taken away from here. */
        var isLost = false
        val isTap: Boolean get() = pick == null && !hasMoved && !isLost

        /** Where he was a moment ago, and how fast he is, in pixels for each thousandth of a second. */
        private var y = from.y
        private var then = since
        private var speed = 0f

        fun runs(change: PointerInputChange) {
            if (change.uptimeMillis > then) speed = (change.position.y - y) / (change.uptimeMillis - then)
            y = change.position.y
            then = change.uptimeMillis
        }

        /** Whoever has stopped before he lets go has not thrown it. */
        fun isThrown(
            change: PointerInputChange,
            density: Float,
        ) = speed > FAST * density && change.uptimeMillis - then < RESTS

        fun feels(type: HapticFeedbackType) {
            if (!isMouse) this@FilterHands.feels(type)
        }
    }

    private companion object {
        /** The card closes after so much down, or when somebody pulls that fast. */
        val FAR = 80.dp
        const val FAST = 0.5f
        const val RESTS = 80L

        /** Between two things, the last one still counts for so much. */
        val NEAR = 20.dp
    }
}

/** With several projects, a finger on one of them only adds it or takes it away. */
private fun FilterState.isOnlySwitch(pick: FilterPick): Boolean = pick.what == FilterWhat.PROJECT && value.hasSeveral

@Composable
internal fun rememberFilterHands(holds: FilterHolds): FilterHands {
    val haptic = LocalHapticFeedback.current
    return remember(holds) { FilterHands(holds) }.also { it.feels = haptic::performHapticFeedback }
}
