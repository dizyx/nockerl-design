package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Stable
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerId
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.isPrimaryPressed
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.unit.dp
import kotlin.math.max

/**
 * Handles touch and mouse holding, dragging, edge scrolling, and context menus for a [NockerlWidgetGrid].
 *
 * - **Touch:** after [WIDGET_HOLDS_AFTER] ms the card lifts, vibrates, follows the finger, and makes the others move out of
 *   the way. Moving before that lets the enclosing page scroll. Releasing without moving opens its menu at the finger.
 * - **Mouse:** pulling from [PULLS_DP] on lifts immediately; clicking stays a tap; right-clicking opens the menu.
 * - **Without `onOrder`:** holding opens the menu immediately after [WIDGET_HOLDS_AFTER] ms.
 */
@Stable
internal class WidgetGridHold(
    private val motion: WidgetGridMotion,
) {
    var allIds: List<String> = emptyList()
    var onOrder: ((List<String>) -> Unit)? = null
    var onOpenMenu: (id: String, at: Offset, byKey: Boolean) -> Unit = { _, _, _ -> }
    var hasMenu: (id: String, byKey: Boolean) -> Boolean = { _, _ -> false }
    var isKeyMoving: () -> Boolean = { false }
    var onKeyClick: (id: String?) -> Unit = {}
    var onFeel: (HapticFeedbackType) -> Unit = {}
    var windowHeight: Int = 0

    private var active: ActiveHold? = null
    private var isMirrored = false

    val isHolding: Boolean get() = active != null

    init {
        motion.scroll.onEdgeScrolled = {
            if (active != null) {
                motion.see(above = -motion.scroll.gridTop, screen = windowHeight)
                follow()
            }
        }
        motion.onHoldDropped = {
            active = null
        }
    }

    /** Recomputes placement after the app changes the widgets or grid size while a card is held. */
    fun again() {
        val press = active ?: return
        if (motion.shownCells().none { it.id == press.id }) {
            cancel()
        } else {
            follow()
        }
    }

    /** Puts the held card back to where it came from without calling [onOrder]. */
    fun cancel() {
        if (active == null) return
        active = null
        motion.letGo(null)
    }

    fun putDown(
        id: String,
        to: Int,
    ) {
        val shownIds = motion.shownCells().map(GridCell::id)
        val next = orderAfter(allIds, shownIds, id, to)
        val changed = next !== allIds
        motion.letGo(if (changed) motion.onPage(id, to) else null)
        if (changed) onOrder?.invoke(next)
    }

    suspend fun PointerInputScope.listen(mirrored: Boolean) {
        isMirrored = mirrored
        val pullsPx = PULLS_DP.toPx()
        try {
            awaitEachGesture {
                val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                if (isKeyMoving()) {
                    handleKeyMoveTap(down)
                    return@awaitEachGesture
                }
                if (currentEvent.buttons.isSecondaryPressed) {
                    handleSecondaryPress(down)
                    return@awaitEachGesture
                }
                val isMouse = down.type == PointerType.Mouse
                if (isMouse && !currentEvent.buttons.isPrimaryPressed) return@awaitEachGesture

                val card = motion.cardAt(down.position, isMirrored, headOnly = true) ?: return@awaitEachGesture
                val canOrder = onOrder != null
                if (!canOrder && !hasMenu(card.id, false)) return@awaitEachGesture

                var lastPos = down.position
                var lastWindowY = windowYOf(down.position.y)
                val slop = viewConfiguration.touchSlop
                val outcome =
                    withTimeoutOrNull(WIDGET_HOLDS_AFTER) {
                        waitBeforeLift(down, isMouse, canOrder, pullsPx, slop) { pos ->
                            lastPos = pos
                            lastWindowY = windowYOf(pos.y)
                        }
                    }
                when (outcome) {
                    WaitOutcome.RELEASED, WaitOutcome.SCROLLED -> return@awaitEachGesture
                    WaitOutcome.PULLED -> {
                        dragCard(card.id, down, lastPos, lastWindowY, isMouse = true, startedMoved = true, pullsPx)
                    }
                    null -> {
                        // 400 ms elapsed without moving past slop.
                        if (!isMouse) onFeel(HOLD_LIFTS_FEEL)
                        if (!canOrder) {
                            if (hasMenu(card.id, false)) onOpenMenu(card.id, lastPos, false)
                            drainUntilUp(down.id)
                        } else {
                            dragCard(card.id, down, lastPos, lastWindowY, isMouse, startedMoved = false, pullsPx)
                        }
                    }
                }
            }
        } finally {
            cancel()
        }
    }

    private suspend fun AwaitPointerEventScope.handleKeyMoveTap(down: PointerInputChange) {
        down.consume()
        val card = motion.cardAt(down.position, isMirrored, headOnly = false)
        onKeyClick(card?.id)
        drainUntilUp(down.id)
    }

    private suspend fun AwaitPointerEventScope.handleSecondaryPress(down: PointerInputChange) {
        val card = motion.cardAt(down.position, isMirrored, headOnly = false) ?: return
        if (!hasMenu(card.id, false)) return
        down.consume()
        onOpenMenu(card.id, down.position, false)
        drainUntilUp(down.id)
    }

    private suspend fun AwaitPointerEventScope.waitBeforeLift(
        down: PointerInputChange,
        isMouse: Boolean,
        canOrder: Boolean,
        pullsPx: Float,
        slop: Float,
        onPos: (Offset) -> Unit,
    ): WaitOutcome {
        while (true) {
            val event = awaitPointerEvent(PointerEventPass.Initial)
            val now = event.changes.firstOrNull { it.id == down.id }
            if (now == null || !now.pressed || (isMouse && !event.buttons.isPrimaryPressed)) {
                return WaitOutcome.RELEASED
            }
            onPos(now.position)
            val dist = (now.position - down.position).getDistance()
            if (isMouse && canOrder) {
                if (dist >= pullsPx) {
                    now.consume()
                    return WaitOutcome.PULLED
                }
            } else if (dist > slop) {
                return WaitOutcome.SCROLLED
            }
        }
    }

    private suspend fun AwaitPointerEventScope.dragCard(
        id: String,
        down: PointerInputChange,
        startPos: Offset,
        startWindowY: Float,
        isMouse: Boolean,
        startedMoved: Boolean,
        pullsPx: Float,
    ) {
        val shown = motion.shownCells()
        val from = shown.indexOfFirst { it.id == id }
        if (from < 0) return
        val downLogical = Offset(logicalX(down.position.x), down.position.y)
        val grab = downLogical - motion.cornerOf(id)
        val press =
            ActiveHold(
                id = id,
                isMouse = isMouse,
                grab = grab,
                liftPos = startPos,
                lastX = startPos.x,
                lastPos = startPos,
                lastWindowY = startWindowY,
                isMoved = startedMoved,
                to = from,
            )
        active = press
        follow()
        if (press.isMoved) motion.edgeAt(press.lastWindowY)

        while (true) {
            val own = awaitOnly(down.id)
            val current = active
            if (current == null) {
                // Cancelled by Escape, Back, or the card disappearing from the app.
                own?.consume()
                if (own != null && own.pressed) drainUntilUp(down.id)
                return
            }
            val isCancelled = own == null || own.isConsumed
            val mouseReleased = !isCancelled && isMouse && !currentEvent.buttons.isPrimaryPressed
            if (isCancelled || !own.pressed || mouseReleased) {
                own?.consume()
                active = null
                if (isCancelled) {
                    motion.letGo(null)
                } else if (current.isMoved) {
                    putDown(current.id, current.to)
                } else {
                    motion.letGo(null)
                    if (hasMenu(current.id, false)) onOpenMenu(current.id, current.lastPos, false)
                }
                return
            }
            own.consume()
            current.lastPos = own.position
            current.lastX = own.position.x
            current.lastWindowY = windowYOf(own.position.y)
            if (!current.isMoved && (own.position - current.liftPos).getDistance() >= pullsPx) {
                current.isMoved = true
            }
            follow()
            if (current.isMoved) motion.edgeAt(current.lastWindowY)
        }
    }

    private suspend fun AwaitPointerEventScope.drainUntilUp(finger: PointerId) {
        while (true) {
            val event = awaitPointerEvent(PointerEventPass.Initial)
            event.changes.forEach { it.consume() }
            val own = event.changes.firstOrNull { it.id == finger }
            if (own == null || !own.pressed) return
        }
    }

    private fun follow() {
        val press = active ?: return
        val shown = motion.shownCells()
        val its = shown.find { it.id == press.id }
        if (its == null) {
            cancel()
            return
        }
        val size = motion.size
        val many = size.many
        val gap = size.gap
        val span = spanOf(its.takes.shape, many)
        val places = motion.placesOf(press.id)
        val others = shown.filter { it.id != press.id }.map(GridCell::takes)
        val rows = rowsFor(others + its.takes, many)
        val lowest = max(rows - span.down, places.maxOfOrNull { it.down } ?: 0)
        val maxX = (many - span.across) * size.across
        val maxY = lowest * size.down
        val x = (logicalX(press.lastX) - press.grab.x).coerceIn(-gap / 2f, maxX + gap / 2f)
        val y = (press.lastWindowY - motion.scroll.gridTop - press.grab.y).coerceIn(-gap / 2f, maxY + gap / 2f)
        val nextTo = closestAmong(places, (x / size.across).toDouble(), (y / size.down).toDouble(), press.to)
        if (nextTo != press.to && !press.isMouse) {
            onFeel(HOLD_MOVES_FEEL)
        }
        press.to = nextTo
        motion.hold(press.id, motion.onPage(press.id, nextTo), Offset(x, y))
    }

    private fun logicalX(physicalX: Float): Float = if (isMirrored) motion.size.wide - physicalX else physicalX

    private fun windowYOf(localY: Float): Float = motion.scroll.toWindowY(localY) ?: (motion.scroll.gridTop + localY)

    private enum class WaitOutcome { RELEASED, SCROLLED, PULLED }

    private class ActiveHold(
        val id: String,
        val isMouse: Boolean,
        val grab: Offset,
        val liftPos: Offset,
        var lastX: Float,
        var lastPos: Offset,
        var lastWindowY: Float,
        var isMoved: Boolean,
        var to: Int,
    )
}

/** So long a finger stays on a card until it lifts, in milliseconds. */
internal const val WIDGET_HOLDS_AFTER = 400L

/** So far a mouse pulls until the card lifts, or a held finger moves before letting go stops opening the menu. */
private val PULLS_DP = 6.dp
