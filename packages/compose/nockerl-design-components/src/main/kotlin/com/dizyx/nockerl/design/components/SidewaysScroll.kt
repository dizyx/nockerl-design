package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlinx.coroutines.launch

/**
 * Lets something that is wider than its place scroll sideways: with a finger, and with the arrow keys
 * when the keyboard has reached it. Where all of it fits, the keyboard passes it by.
 *
 * @param state how far it is scrolled.
 * @param label its name for a screen reader, when the keyboard stops at it.
 * @param shape the line that shows where the keyboard is follows this shape.
 * @param edge so much room does the frame around it need.
 * @param place tells what scrolls how wide its place is, when somebody asks beforehand how high it will be.
 */
@Composable
internal fun Modifier.scrollsSideways(
    state: ScrollState,
    label: String,
    shape: Shape,
    edge: Dp,
    place: PlaceToScroll,
): Modifier = reachedByKeys(state, label, shape).padding(edge).then(place.modifier).horizontalScroll(state)

/** The part of it for the keyboard, when only something inside of this scrolls. */
@Composable
internal fun Modifier.reachedByKeys(
    state: ScrollState,
    label: String,
    shape: Shape,
): Modifier {
    // The state says how much is hidden only after it was measured. Until then it has the largest number there is.
    val scrolls by remember(state) { derivedStateOf { state.maxValue in 1..<Int.MAX_VALUE } }
    val source = remember { MutableInteractionSource() }
    val isReached by source.collectIsFocusedAsState()
    val scope = rememberCoroutineScope()
    val forward = if (LocalLayoutDirection.current == LayoutDirection.Ltr) Key.DirectionRight else Key.DirectionLeft
    val back = if (forward == Key.DirectionRight) Key.DirectionLeft else Key.DirectionRight
    val ring = if (isReached) Modifier.border(2.dp, LocalNockerlColors.current.accentPrimary, shape) else Modifier
    return this
        .then(ring)
        .then(if (scrolls) Modifier.semantics { contentDescription = label } else Modifier)
        .onKeyEvent { event ->
            val by =
                when {
                    event.type != KeyEventType.KeyDown -> 0f
                    event.key == forward && state.canScrollForward -> KEY_STEP
                    event.key == back && state.canScrollBackward -> -KEY_STEP
                    else -> 0f
                }
            // At its end the key goes on to whatever comes next.
            if (by != 0f) scope.launch { state.animateScrollBy(by * state.viewportSize) }
            by != 0f
        }.focusable(enabled = scrolls, interactionSource = source)
}

/** How far a key goes, as a part of what can be seen. */
private const val KEY_STEP = 0.5f
