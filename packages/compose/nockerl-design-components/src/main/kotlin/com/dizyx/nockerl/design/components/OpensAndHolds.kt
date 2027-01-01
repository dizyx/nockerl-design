package com.dizyx.nockerl.design.components

import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.AwaitPointerEventScope
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.isSecondaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.onLongClick
import androidx.compose.ui.semantics.semantics

/**
 * What a finger, a mouse, a keyboard and a screen reader can do with something. A tap opens it, and holding it does something
 * else. With a mouse, the right button does the same as holding it, and with a keyboard the menu key.
 *
 * @param onOpen without it, a tap is for whatever all of this is in, like a card.
 * @param opens what a tap does, for a screen reader.
 * @param onHold without it, nothing happens to somebody who holds it.
 * @param holds what holding it does, for a screen reader.
 */
@Composable
internal fun Modifier.opensAndHolds(
    touches: MutableInteractionSource,
    onOpen: (() -> Unit)?,
    opens: String?,
    onHold: (() -> Unit)?,
    holds: String,
): Modifier {
    val held by rememberUpdatedState(onHold)
    val hold: () -> Unit = { held?.invoke() }
    val canHold = onHold != null
    if (onOpen == null) {
        if (!canHold) return this
        val haptics = LocalHapticFeedback.current
        return onSecondButton(hold)
            .semantics {
                onLongClick(holds) {
                    hold()
                    true
                }
            }.onHold {
                haptics.performHapticFeedback(HapticFeedbackType.LongPress)
                hold()
            }
    }
    return then(if (canHold) Modifier.onSecondButton(hold).onMenuKey(hold) else Modifier)
        .combinedClickable(
            interactionSource = touches,
            indication = null,
            onClickLabel = opens,
            role = Role.Button,
            onLongClickLabel = holds.takeIf { canHold },
            onLongClick = hold.takeIf { canHold },
            onClick = onOpen,
        )
}

/** Whether this key asks for the menu of what has the focus: the menu key, or Shift with F10. */
internal fun KeyEvent.isMenuKey(): Boolean = key == Key.Menu || (key == Key.F10 && isShiftPressed)

private fun Modifier.onMenuKey(act: () -> Unit): Modifier =
    onKeyEvent {
        val isMenu = it.isMenuKey()
        if (isMenu && it.type == KeyEventType.KeyDown && it.nativeKeyEvent.repeatCount == 0) act()
        isMenu
    }

/** The right button of a mouse asks for the same as holding. */
private fun Modifier.onSecondButton(act: () -> Unit): Modifier =
    pointerInput(Unit) {
        awaitPointerEventScope {
            while (true) {
                // Before whatever can be tapped hears it, because for that one every button is a tap.
                val event = awaitPointerEvent(PointerEventPass.Initial)
                if (event.type == PointerEventType.Press && event.buttons.isSecondaryPressed) {
                    event.changes.forEach { it.consume() }
                    act()
                }
            }
        }
    }

/** Only hears that somebody holds it. A tap still reaches the card that all of this is in. */
private fun Modifier.onHold(act: () -> Unit): Modifier =
    pointerInput(Unit) {
        awaitEachGesture {
            val finger = awaitFirstDown(requireUnconsumed = false)
            val goesOn =
                withTimeoutOrNull(viewConfiguration.longPressTimeoutMillis) {
                    awaitEnd(finger)
                    true
                }
            if (goesOn != null) return@awaitEachGesture
            act()
            // Whoever has held something and lets go has not tapped it.
            do {
                val event = awaitPointerEvent(PointerEventPass.Initial)
                event.changes.forEach { it.consume() }
            } while (event.changes.any { it.pressed })
        }
    }

/** Until the [finger] lets go, or goes away to scroll. */
private suspend fun AwaitPointerEventScope.awaitEnd(finger: PointerInputChange) {
    do {
        val now = awaitPointerEvent().changes.firstOrNull { it.id == finger.id }
        val isStill = now != null && (now.position - finger.position).getDistance() < viewConfiguration.touchSlop
    } while (now?.pressed == true && isStill)
}
