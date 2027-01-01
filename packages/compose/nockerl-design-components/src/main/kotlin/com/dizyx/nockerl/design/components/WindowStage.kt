package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.focusTarget
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.dismiss
import androidx.compose.ui.semantics.paneTitle
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import kotlinx.coroutines.flow.first

/**
 * All of the screen that a [NockerlWindow] lies in. It says where the window stands, how it comes, and what closes it.
 *
 * @param isBelow whether it stands at the lower edge. Nothing else changes when somebody unfolds his phone.
 * @param pull how far a finger has pulled it down. Only from the lower edge.
 * @param wide how wide it is in the middle, when there is so much room.
 * @param onEnter what Enter does in a field. Without it, nothing.
 * @param foot its buttons, when it has some.
 */
@Composable
internal fun WindowStage(
    title: String,
    isBelow: Boolean,
    pull: WindowPull,
    wide: Dp,
    onDismiss: () -> Unit,
    onEnter: (() -> Unit)?,
    modifier: Modifier,
    actions: (@Composable RowScope.() -> Unit)?,
    foot: (@Composable RowScope.() -> Unit)?,
    content: @Composable ColumnScope.() -> Unit,
) {
    val dismiss by rememberUpdatedState(onDismiss)
    val comes by rememberComes(isBelow)
    val isLow = isLow()
    val free = if (isLow) 0.dp else FREE
    val edges = WindowInsets.safeDrawing
    val moves =
        Modifier.graphicsLayer {
            if (isBelow) {
                translationY = (1 - comes) * size.height + pull.down
            } else {
                alpha = comes
                scaleX = SMALLER + (1 - SMALLER) * comes
                scaleY = scaleX
            }
        }
    val place =
        if (isBelow) {
            // So much of the page behind it is always there for a tap.
            Modifier
                .windowInsetsPadding(edges.only(WindowInsetsSides.Top))
                .padding(top = free * 2)
                .fillMaxWidth()
                .pointerInput(pull) { pullsDown(pull) { dismiss() } }
                .then(moves)
        } else {
            // The room around it belongs to what fades, or its shadow would only come at the end.
            moves
                .windowInsetsPadding(edges)
                .padding(horizontal = FREE, vertical = free)
                .widthIn(max = wide)
                .fillMaxWidth()
        }

    val (itself, first) = remember { FocusRequester() to FocusRequester() }
    BeginsAt(if (isBelow) null else first, itself)
    Box(Modifier.fillMaxSize(), contentAlignment = if (isBelow) Alignment.BottomCenter else Alignment.Center) {
        Spacer(Modifier.matchParentSize().pointerInput(Unit) { detectTapGestures { dismiss() } })
        WindowPanel(
            title = title,
            isBelow = isBelow,
            isLow = isLow,
            onDismiss = onDismiss,
            onHead = { pull.headEnds = it },
            onEnter = onEnter,
            first = first,
            modifier =
                place
                    .then(modifier)
                    // What somebody touches here doesn't go to the page behind it.
                    .pointerInput(Unit) {}
                    // The first Escape in a field would only leave that.
                    .onKeyEvent {
                        val closes = it.key == Key.Escape
                        if (closes && it.type == KeyEventType.KeyDown) dismiss()
                        closes
                    }.semantics {
                        paneTitle = title
                        dismiss {
                            dismiss()
                            true
                        }
                    }.focusRequester(itself)
                    .focusTarget(),
            actions = actions,
            foot = foot,
            content = content,
        )
    }
}

/** From 0 to 1, once. After a phone was turned or unfolded, the window stands there at once. */
@Composable
private fun rememberComes(isBelow: Boolean): State<Float> {
    var wasThere by rememberSaveable { mutableStateOf(false) }
    val comes = remember { Animatable(if (wasThere) 1f else 0f) }
    LaunchedEffect(comes) {
        wasThere = true
        comes.animateTo(1f, tween(if (isBelow) COMES_UP else GROWS, easing = NockerlMotionEasing.standard))
    }
    return comes.asState()
}

/** Above the keyboard of a phone that lies on its side, there is no room for a head and buttons that stay. */
@Composable
private fun isLow(): Boolean {
    val (window, density) = LocalWindowInfo.current to LocalDensity.current
    val edges = WindowInsets.safeDrawing
    val isLow by remember(window, density, edges) {
        derivedStateOf {
            val taken = edges.getTop(density) + edges.getBottom(density)
            window.containerSize.height - taken < with(density) { HIGH_FROM.toPx() }
        }
    }
    return isLow
}

/**
 * Where the keyboard begins: in the [first] field, or at the window [itself] when it has none. On a phone that is always
 * the window, because a keyboard that jumps up at once hides half of the form.
 */
@Composable
private fun BeginsAt(
    first: FocusRequester?,
    itself: FocusRequester,
) {
    val window = LocalWindowInfo.current
    LaunchedEffect(Unit) {
        // Before that, no keyboard would come.
        snapshotFlow { window.isWindowFocused }.first { it }
        if (first?.requestFocus() != true) itself.requestFocus()
    }
}

/** What stays free on every side of a window in the middle, and twice as much above one that comes from below. */
private val FREE = 24.dp

/** Below this height, all of it scrolls. */
private val HIGH_FROM = 240.dp

/** In the middle it is a little smaller at first. */
private const val SMALLER = 0.94f
private const val GROWS = 220
private const val COMES_UP = 300
