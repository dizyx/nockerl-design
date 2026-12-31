package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.changedToUp
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.ViewConfiguration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Words that somebody can mark, to copy a piece of them, like a path. Holding begins it, and with a mouse he draws over
 * them.
 *
 * It belongs around words, and around nothing else: what lies below words that can be marked gets no tap any more. A
 * button among them stands in [DisableSelection], so that nobody copies what is written on it.
 *
 * @param reach so far a button right below reaches over the words, because a finger hits it on 48 dp. There, a tap is for
 *   the button, and holding still marks a word.
 * @param onTapBelow presses that button.
 */
@Composable
internal fun WordsToMark(
    reach: Dp = 0.dp,
    onTapBelow: () -> Unit = {},
    words: @Composable () -> Unit,
) {
    if (!LocalCanBeMarked.current) return words()
    val press by rememberUpdatedState(onTapBelow)
    var isTouched by remember { mutableStateOf(false) }
    var isMarked by remember { mutableStateOf(false) }
    CompositionLocalProvider(LocalCanBeMarked provides false) {
        SelectionContainer(
            modifier =
                Modifier
                    .pointerInput(reach) {
                        awaitEachGesture {
                            // A mouse marks from its first moment on, so the words have to know it before.
                            val down = awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                            isTouched = true
                            // All of this may stand in something that opens a menu when somebody holds it, like a
                            // message. Then only one of the two may happen.
                            awaitPointerEvent().changes.forEach { it.consume() }
                            do {
                                val event = awaitPointerEvent()
                                val finger = event.changes.first()
                                if (finger.isTapSince(down, viewConfiguration) &&
                                    size.height - down.position.y < reach.toPx()
                                ) {
                                    press()
                                }
                            } while (event.changes.any { it.pressed })
                            isTouched = false
                        }
                    }.onFocusChanged { isMarked = it.isFocused }
                    // A keyboard alone can't mark anything here, so it goes past.
                    .focusProperties { canFocus = isTouched || isMarked },
            content = words,
        )
    }
}

/** Whether a finger has come and gone, and nothing else: nobody has held something, or scrolled. */
private fun PointerInputChange.isTapSince(
    down: PointerInputChange,
    limits: ViewConfiguration,
): Boolean =
    changedToUp() &&
        type == PointerType.Touch &&
        uptimeMillis - down.uptimeMillis < limits.longPressTimeoutMillis &&
        (position - down.position).getDistance() < limits.touchSlop

/** Not inside others that can be marked, because nobody would get from one text to the next then. */
internal val LocalCanBeMarked = staticCompositionLocalOf { true }
