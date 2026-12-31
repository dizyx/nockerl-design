package com.dizyx.nockerl.design.components

import androidx.compose.foundation.focusGroup
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type

/**
 * The keyboard on the line. Tab comes to it only once, to the sign of the open page, and the next Tab leads into the page.
 * From there the arrows go along the line. The one that points at the page pulls it out, and the other one pushes it back.
 * Alt with up and down puts a project one place on.
 */
@Stable
internal class NavLineKeys(
    private val model: NavLineModel,
) {
    /** Where the keyboard is, as long as it is on the line. */
    private var reached by mutableStateOf<String?>(null)

    private val signs: List<NavSignState>
        get() =
            model.signs.filter {
                it.isSeen && it.isThere && it.sign.stop.enabled && it.sign.kind != NavSignKind.LOGO
            }

    /** When that sign goes, the keyboard is at the open one. */
    fun isReached(id: String): Boolean = id == (reached?.takeIf { at -> signs.any { it.sign.id == at } } ?: model.shown)

    /** Whoever closes a list with the keyboard is at the line again, and not at the beginning of the app. */
    fun comeBack() {
        signs.firstOrNull { isReached(it.sign.id) }?.focus?.requestFocus()
    }

    private fun go(to: (List<NavSignState>, Int) -> NavSignState?) {
        val all = signs.sortedBy { it.along.at }
        val next = to(all, all.indexOfFirst { isReached(it.sign.id) }) ?: return
        reached = next.sign.id
        next.focus.requestFocus()
    }

    /** What a key does here, or nothing, and then it belongs to somebody else. */
    private fun does(
        key: Key,
        isSide: Boolean,
        isMirrored: Boolean,
    ): (() -> Unit)? {
        val (right, left) = Key.DirectionRight to Key.DirectionLeft
        val (forward, backward) = if (isMirrored) left to right else right to left
        val (next, before) = if (isSide) Key.DirectionDown to Key.DirectionUp else forward to backward
        val (toPage, away) = if (isSide) forward to backward else Key.DirectionDown to Key.DirectionUp
        val isOut = model.isOut || model.isAll
        return when (key) {
            next -> ({ go { all, now -> all.getOrNull(now + 1) } })
            before -> ({ go { all, now -> all.getOrNull(now - 1) } })
            Key.MoveHome -> ({ go { all, _ -> all.firstOrNull() } })
            Key.MoveEnd -> ({ go { all, _ -> all.lastOrNull() } })
            toPage -> ({ if (!isOut) model.goOut(true) })
            away -> ({ if (isOut) model.pushBack() })
            else -> null
        }
    }

    /** Lets a sign be reached with the keyboard. */
    fun reaches(
        state: NavSignState,
        isSide: Boolean,
        isMirrored: Boolean,
    ): Modifier =
        moves(state.sign.id) { model.hold.seen }
            .onKeyEvent { event ->
                val does = does(event.key, isSide, isMirrored) ?: return@onKeyEvent false
                if (event.type == KeyEventType.KeyDown) does()
                true
            }.focusRequester(state.focus)
            .focusProperties { canFocus = isReached(state.sign.id) }

    /** Alt with up and down changes the place of a project with the next one [among] the others. */
    fun moves(
        id: String,
        among: () -> List<String>,
    ): Modifier =
        Modifier.onPreviewKeyEvent { event ->
            val by = STEPS[event.key].takeIf { event.isAltPressed } ?: return@onPreviewKeyEvent false
            val (all, isDown) = among() to (event.type == KeyEventType.KeyDown)
            if (isDown) model.hold.movesOn(id, by, all) else model.canMove && id in all
        }

    /** Forgets where it was when the keyboard leaves the line, so that it comes to the open sign again. */
    fun leaves(): Modifier = Modifier.focusProperties { onExit = { reached = null } }.focusGroup()

    private companion object {
        val STEPS = mapOf(Key.DirectionUp to -1, Key.DirectionDown to 1)
    }
}
