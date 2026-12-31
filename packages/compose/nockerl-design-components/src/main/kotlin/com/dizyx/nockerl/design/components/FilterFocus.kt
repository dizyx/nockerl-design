package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.isMetaPressed
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.key.utf16CodePoint
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalInputModeManager

/** The keyboard in the open filter. Each row is one stop for Tab, and the arrows go from one thing to the next in it. */
@Stable
internal class FilterFocus(
    private val state: FilterState,
    private val motion: FilterMotion,
) {
    /** From right to left, the first one stands at the right. */
    var isMirrored = false

    /** Everything that somebody can choose, in the order in which it stands there. */
    var order: List<FilterPick> = emptyList()

    /** The keyboard is somewhere in the filter, somewhere in its card, or in the search there. */
    var isHere = false
    var isInCard = false
    var isInFind = false

    /** The pill, which has the keyboard while the card is closed. */
    val pill = FocusRequester()

    /** Somebody wants to search, and the search does not have the keyboard yet. */
    var goesToFind by mutableStateOf(false)
        private set

    /** Where somebody was the last time, in each row. A new row begins at what is chosen. */
    private val reached = mutableStateMapOf<FilterWhat, FilterPick>()

    /** Begins a search, also with the first [letters] of it. More of them can come before it has the keyboard. */
    fun find(letters: String = "") {
        state.open(true)
        state.search(if (goesToFind) state.words.orEmpty() + letters else letters)
        goesToFind = true
    }

    fun hasFind(isInFind: Boolean) {
        this.isInFind = isInFind
        if (isInFind) goesToFind = false
    }

    private fun all(what: FilterWhat) = order.filter { it.what == what }

    private fun isStop(pick: FilterPick): Boolean {
        val all = all(pick.what)
        val chosen = listOfNotNull(state.value.pickOfWhose, state.value.pickOfKind)
        val stop = reached[pick.what]?.takeIf { it in all } ?: all.firstOrNull { it in chosen } ?: all.firstOrNull()
        return pick == stop
    }

    /** When it opens, the keyboard is at what is chosen. */
    fun begin() {
        val pick = state.chosenPicks().firstOrNull { it in order } ?: order.firstOrNull() ?: return
        goTo(pick)
    }

    /** When it closes, nobody was anywhere. */
    fun forget() {
        reached.clear()
        goesToFind = false
    }

    private fun goTo(pick: FilterPick) {
        reached[pick.what] = pick
        motion.itemOf(pick)?.focus?.requestFocus()
    }

    /** Lets a thing be reached with the keyboard. */
    fun reaches(item: FilterItem): Modifier =
        Modifier
            .onKeyEvent { hears(it, item.pick) }
            .onFocusChanged { if (it.isFocused) reached[item.pick.what] = item.pick }
            .focusRequester(item.focus)
            .focusProperties { canFocus = isStop(item.pick) }

    private fun hears(
        event: KeyEvent,
        pick: FilterPick,
    ): Boolean {
        val isDown = event.type == KeyEventType.KeyDown
        if (event.isEnter) {
            // Whoever holds it down has not chosen again.
            val isNew = isDown && event.nativeKeyEvent.repeatCount == 0
            if (isNew) state.choose(pick, adds = event.isShiftPressed || event.hasModifier)
            return true
        }
        if (event.key !in ARROWS || event.hasModifier || event.isAltPressed || event.isShiftPressed) return false
        if (!isDown) return true
        val all = all(pick.what)
        val inside = motion.inCard ?: return true
        val places = all.map { motion.itemOf(it)?.boundsIn(inside) ?: Rect.Zero }
        places.nextStop(all.indexOf(pick), event.key, isMirrored)?.let { goTo(all[it]) }
        return true
    }

    private companion object {
        val ARROWS =
            setOf(
                Key.DirectionLeft,
                Key.DirectionRight,
                Key.DirectionUp,
                Key.DirectionDown,
                Key.MoveHome,
                Key.MoveEnd,
            )
    }
}

/**
 * Takes the keyboard along when the filter opens or closes, and when its search ends. Whoever uses his fingers does not need
 * that. For him the keyboard of the phone only goes away.
 */
@Composable
internal fun FollowsFocus(
    state: FilterState,
    focus: FilterFocus,
) {
    val (modes, manager) = LocalInputModeManager.current to LocalFocusManager.current
    val (isOpen, isSearching) = state.isOpen to state.isSearching
    var was by remember { mutableStateOf(isOpen to isSearching) }
    LaunchedEffect(isOpen, isSearching) {
        val (wasOpen, wasSearching) = was
        was = isOpen to isSearching
        // By then everything is there.
        if (isOpen) withFrameNanos {}
        val byKeys = modes.inputMode == InputMode.Keyboard
        // On a phone the search is gone, and the keyboard with it.
        val hasLost = wasSearching && (focus.isInFind || !focus.isHere)
        when {
            isSearching -> Unit
            isOpen ->
                if (byKeys && (!wasOpen || hasLost)) {
                    focus.begin()
                } else if (hasLost) {
                    manager.clearFocus()
                }
            wasOpen -> {
                focus.forget()
                if (focus.isInCard || hasLost) {
                    if (byKeys) {
                        focus.pill.requestFocus()
                    } else {
                        manager.clearFocus()
                    }
                }
            }
        }
    }
}

private val KeyEvent.hasModifier: Boolean get() = isCtrlPressed || isMetaPressed

/** Enter, and everything that means the same. */
internal val KeyEvent.isEnter: Boolean
    get() = key == Key.Enter || key == Key.NumPadEnter || key == Key.DirectionCenter || key == Key.Spacebar

/** A letter or a number, so that it is the beginning of a name. */
internal val KeyEvent.typed: String?
    get() =
        utf16CodePoint
            .takeIf { type == KeyEventType.KeyDown && !hasModifier && !isAltPressed && Character.isLetterOrDigit(it) }
            ?.let { String(Character.toChars(it)) }
