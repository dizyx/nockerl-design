package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.type
import androidx.compose.ui.semantics.CustomAccessibilityAction

/** Menu item identifiers for a card in [NockerlWidgetGrid]. */
internal const val WIDGET_MENU_MOVE = "move"
internal const val WIDGET_MENU_SIZE = "size"
internal const val WIDGET_MENU_REMOVE = "take"

/** Builds the menu entries for [cell]. "Move" appears first only when opened from the keyboard. */
internal fun widgetMenuItems(
    cell: GridCell,
    byKey: Boolean,
    canOrder: Boolean,
    canRemove: Boolean,
): List<NockerlMenuItem> =
    buildList {
        if (byKey && canOrder) add(NockerlMenuItem(WIDGET_MENU_MOVE, "Move", MoveSign))
        if (cell.canGrow) {
            val isLarge = cell.isLarge == true
            add(
                NockerlMenuItem(
                    id = WIDGET_MENU_SIZE,
                    label = if (isLarge) "Make small" else "Make larger",
                    icon = if (isLarge) ShrinkSign else GrowSign,
                ),
            )
        }
        if (canRemove) add(NockerlMenuItem(WIDGET_MENU_REMOVE, "Take away", MinusSign))
    }

/**
 * Keyboard moving mode, menu focus management, and TalkBack custom actions for [NockerlWidgetGrid].
 *
 * - Menu key / Shift+F10 opens the card menu with "Move" first.
 * - Choosing "Move" lifts the card; arrows/Home/End move it place by place with live announcements ("3 of 9");
 *   Enter/Space keeps it; Escape puts it back ("Back to 3 of 9"); Tab keeps it; tapping another card puts it there.
 * - TalkBack actions on each card: "Move before <name>", "Move after <name>", "Make larger"/"Make small", "Take away".
 */
@Stable
internal class WidgetGridKeys(
    private val motion: WidgetGridMotion,
    private val hold: WidgetGridHold,
) {
    var onToggleSize: (id: String) -> Unit = {}
    var onRemove: ((id: String) -> Unit)? = null

    /** The card currently moved with the keyboard, or `null`. */
    var taken by mutableStateOf<String?>(null)
        private set

    val moveFocus = FocusRequester()
    private var from = 0
    private var to = 0
    private var hadMoveFocus = false

    /** Card removed via menu or TalkBack, and its reading-order index, so focus moves to the next card. */
    private var removedAt: Pair<String, Int>? = null

    fun isMoving(): Boolean = taken != null

    /** Starts keyboard move mode for [id]. */
    fun start(id: String) {
        val shown = motion.shownCells()
        val index = shown.indexOfFirst { it.id == id }
        if (index < 0) return
        from = index
        to = index
        hadMoveFocus = false
        taken = id
        motion.keyMovedId = id
        motion.hold(id, motion.onPage(id, from), corner = null)
    }

    /** Updates keyboard move state when the app changes the widgets meanwhile. */
    fun again() {
        val id = taken ?: return
        val shown = motion.shownCells()
        val index = shown.indexOfFirst { it.id == id }
        if (index < 0) {
            taken = null
            motion.keyMovedId = null
            return
        }
        from = index
        to = to.coerceAtMost(shown.lastIndex)
        motion.hold(id, motion.onPage(id, to), corner = null)
    }

    /** Records that [id] is being removed so focus moves to the next card once it disappears. */
    fun noteRemoving(id: String) {
        val seenIds = motion.seenCards().map(GridCard::id)
        val index = seenIds.indexOf(id)
        if (index >= 0) removedAt = id to index
    }

    /** Moves focus to the next card in reading order (or the plus button) once a removed card is gone. */
    fun focusAfterRemove() {
        val (id, wasAt) = removedAt ?: return
        if (motion.shownCells().any { it.id == id }) return
        removedAt = null
        val remaining = motion.seenCards()
        val target = remaining.getOrNull(wasAt.coerceAtMost(remaining.lastIndex)) ?: motion.cardById(PLUS)
        target?.requestFocus()
    }

    fun onMoveFocusChanged(hasFocus: Boolean) {
        if (hasFocus) {
            hadMoveFocus = true
        } else if (hadMoveFocus && taken != null) {
            // Tabbed away: commit the current place without stealing focus back.
            end(isKept = true, givesBack = false)
        }
    }

    fun handleMoveKey(
        event: KeyEvent,
        isMirrored: Boolean,
    ): Boolean {
        val id = taken ?: return false
        if (event.isAltPressed || event.isCtrlPressed || event.isMetaPressed) return false
        if (event.key == Key.Escape) {
            if (event.type == KeyEventType.KeyDown) end(isKept = false)
            return true
        }
        if (event.key == Key.Enter || event.key == Key.NumPadEnter || event.key == Key.Spacebar) {
            if (event.type == KeyEventType.KeyDown) end(isKept = true)
            return true
        }
        val step = stepFor(event.key, isMirrored) ?: return false
        if (event.type == KeyEventType.KeyDown) {
            goTo(id, stepAmong(motion.placesOf(id), to, step))
        }
        return true
    }

    /** Commits the keyboard move to the card tapped at [targetId] (or keeps current place if tapped elsewhere). */
    fun clickToPlace(targetId: String?) {
        val id = taken ?: return
        if (targetId != null && targetId != id) {
            val shown = motion.shownCells()
            val order = motion.onPage(id, to)
            val byId = shown.associateBy(GridCell::id)
            val takes = order.map { byId.getValue(it).takes }
            val places = placesIn(takes, motion.size.many)
            val targetIdx = order.indexOf(targetId)
            if (targetIdx >= 0) {
                val place = places[targetIdx]
                val nextTo = closestAmong(motion.placesOf(id), place.across.toDouble(), place.down.toDouble(), to)
                goTo(id, nextTo)
            }
        }
        end(isKept = true)
    }

    /** Card to focus once [taken] clears (on the next frame after [WidgetMoveTarget] leaves). */
    var focusAfterEnd by mutableStateOf<String?>(null)
        private set

    fun consumeFocusAfterEnd() {
        val id = focusAfterEnd ?: return
        focusAfterEnd = null
        motion.cardById(id)?.requestFocus()
    }

    /** Ends keyboard move mode, either keeping the card at [to] or putting it back to [from]. */
    fun end(
        isKept: Boolean,
        givesBack: Boolean = true,
    ) {
        val id = taken ?: return
        taken = null
        motion.keyMovedId = null
        hadMoveFocus = false
        if (!isKept && to != from) {
            motion.announce("Back to ${motion.positionText(id, from)}")
        }
        hold.putDown(id, if (isKept) to else from)
        if (givesBack) {
            motion.cardById(id)?.requestFocus()
            focusAfterEnd = id
        }
    }

    /** Builds TalkBack custom actions for card [id]: Move before/after, Make larger/small, Take away. */
    fun talkBackActionsFor(id: String): List<CustomAccessibilityAction> {
        // Subscribe the semantics pass to list/column changes without triggering recomposition.
        motion.changes
        val shown = motion.shownCells()
        val fromIndex = shown.indexOfFirst { it.id == id }
        if (fromIndex < 0) return emptyList()
        val cell = shown[fromIndex]
        val canOrder = hold.onOrder != null
        val canRemove = onRemove != null
        return buildList {
            if (canOrder && shown.size > 1) {
                talkBackMoveAction(shown, fromIndex, GridStep.BACK)?.let(::add)
                talkBackMoveAction(shown, fromIndex, GridStep.ON)?.let(::add)
            }
            if (cell.canGrow) {
                val label = if (cell.isLarge == true) "Make small" else "Make larger"
                add(
                    CustomAccessibilityAction(label) {
                        onToggleSize(id)
                        true
                    },
                )
            }
            if (canRemove) {
                add(
                    CustomAccessibilityAction("Take away") {
                        noteRemoving(id)
                        onRemove?.invoke(id)
                        true
                    },
                )
            }
        }
    }

    private fun talkBackMoveAction(
        shown: List<GridCell>,
        fromIndex: Int,
        step: GridStep,
    ): CustomAccessibilityAction? {
        val id = shown[fromIndex].id
        val many = motion.size.many
        val targetTo = fastStep(shown, fromIndex, step, many) ?: return null
        val label = neighborLabel(shown, id, targetTo, step, many) ?: return null
        return CustomAccessibilityAction(label) {
            val currentShown = motion.shownCells()
            val curFrom = currentShown.indexOfFirst { it.id == id }
            if (curFrom < 0) return@CustomAccessibilityAction false
            val curTo = stepAmong(motion.placesOf(id), curFrom, step)
            if (curTo == curFrom) return@CustomAccessibilityAction false
            motion.expectTalkBackMove(id, curFrom)
            hold.putDown(id, curTo)
            true
        }
    }

    /**
     * Finds the index after one [step] without building the full O(n^2) table for every card in a 58-card grid.
     * When all shapes are 1 column wide, reading order equals list order so a single step is simply +/- 1.
     */
    private fun fastStep(
        shown: List<GridCell>,
        fromIndex: Int,
        step: GridStep,
        many: Int,
    ): Int? {
        val isSimple = many == 1 || shown.none { it.takes.small != null || spanOf(it.takes.shape, many).across > 1 }
        if (isSimple) {
            val to = if (step == GridStep.BACK) fromIndex - 1 else fromIndex + 1
            return to.takeIf { it in shown.indices }
        }
        val to = stepAmong(motion.placesOf(shown[fromIndex].id), fromIndex, step)
        return to.takeIf { it != fromIndex }
    }

    private fun neighborLabel(
        shown: List<GridCell>,
        id: String,
        to: Int,
        step: GridStep,
        many: Int,
    ): String? {
        val isSimple = many == 1 || shown.none { it.takes.small != null || spanOf(it.takes.shape, many).across > 1 }
        if (isSimple) {
            val neighbor = shown.getOrNull(to) ?: return null
            return if (step == GridStep.BACK) "Move before ${neighbor.name}" else "Move after ${neighbor.name}"
        }
        val order = motion.onPage(id, to)
        val byId = shown.associateBy(GridCell::id)
        val takes = order.map { byId.getValue(it).takes }
        val seen = seenOrder(placesIn(takes, many))
        val visualPos = seen.indexOf(order.indexOf(id))
        val neighborVisual = if (step == GridStep.BACK) visualPos + 1 else visualPos - 1
        val neighborOrderIdx = seen.getOrNull(neighborVisual) ?: return null
        val neighbor = byId.getValue(order[neighborOrderIdx])
        return if (step == GridStep.BACK) "Move before ${neighbor.name}" else "Move after ${neighbor.name}"
    }

    private fun goTo(
        id: String,
        nextTo: Int,
    ) {
        if (nextTo == to) return
        to = nextTo
        motion.hold(id, motion.onPage(id, to), corner = null)
        motion.reveal(id)
        motion.announce(motion.positionText(id, to))
    }

    private fun stepFor(
        key: Key,
        isMirrored: Boolean,
    ): GridStep? =
        when (key) {
            Key.DirectionLeft -> if (isMirrored) GridStep.ON else GridStep.BACK
            Key.DirectionRight -> if (isMirrored) GridStep.BACK else GridStep.ON
            Key.DirectionUp -> GridStep.UP
            Key.DirectionDown -> GridStep.DOWN
            Key.MoveHome -> GridStep.FIRST
            Key.MoveEnd -> GridStep.LAST
            else -> null
        }
}
