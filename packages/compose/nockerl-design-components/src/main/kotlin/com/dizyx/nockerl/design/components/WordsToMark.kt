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
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput

/**
 * Words that somebody can mark, to copy a piece of them, like a path. Holding begins it, and with a mouse he draws over
 * them.
 *
 * It belongs around words, and around nothing else: what lies below words that can be marked gets no tap any more. A button
 * among them stands in [DisableSelection], so that nobody copies what is written on it.
 */
@Composable
internal fun WordsToMark(words: @Composable () -> Unit) {
    // Somebody can only go from one text to the next in the same one of these.
    if (LocalCanBeMarked.current) return words()
    var isTouched by remember { mutableStateOf(false) }
    var isMarked by remember { mutableStateOf(false) }
    CompositionLocalProvider(LocalCanBeMarked provides true) {
        SelectionContainer(
            modifier =
                Modifier
                    .pointerInput(Unit) {
                        awaitEachGesture {
                            // A mouse marks from its first moment on, so the words have to know it before.
                            awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial)
                            isTouched = true
                            // All of this may stand in something that opens a menu when somebody holds it, like a
                            // message. Then only one of the two may happen.
                            awaitPointerEvent().changes.forEach { it.consume() }
                            do {
                                val event = awaitPointerEvent()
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

private val LocalCanBeMarked = staticCompositionLocalOf { false }
