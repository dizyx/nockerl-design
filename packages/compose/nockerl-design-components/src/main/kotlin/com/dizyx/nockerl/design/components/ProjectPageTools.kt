package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.union
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Dp
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/** The tool that is open, or the last one that was. */
internal class LastTool {
    private var last: String? = null

    fun of(now: String?): String? {
        if (now != null) last = now
        return last
    }
}

/**
 * The same as in the pane, from below, in a window without room for that. It is as high as what is in it, and at most as
 * high as 80 percent of the window.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun ToolSheet(
    isThere: Boolean,
    onDismiss: () -> Unit,
    tools: List<NockerlTool>,
    open: String,
    onOpen: (String) -> Unit,
    back: String?,
    onBack: (() -> Unit)?,
    actions: (@Composable RowScope.() -> Unit)?,
    page: @Composable (id: String, end: Dp) -> Unit,
) {
    val state = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var isDrawn by remember { mutableStateOf(isThere) }
    if (isThere) isDrawn = true
    if (!isDrawn) return
    SheetShell(onDismiss, state) {
        // It goes on behind the bar at the lower edge, and only its last row is free of that, and of the keyboard.
        val bars =
            WindowInsets.navigationBars
                .union(WindowInsets.ime)
                .asPaddingValues()
                .calculateBottomPadding()
        OnSolid {
            Box(Modifier.atMost(MOST)) {
                PaneInside(
                    head = { PaneHead(tools, open, onOpen, back, onBack, actions) },
                    open = open,
                    isBack = back != null,
                    end = Space.space6 + bars,
                    page = page,
                )
                NockerlSheetGrip()
            }
        }
    }
    var goes by remember { mutableStateOf(false) }
    LaunchedEffect(isThere) {
        if (isThere) {
            // He has changed his mind while it went.
            if (goes) state.show()
            goes = false
        } else {
            goes = true
            state.hide()
            isDrawn = false
        }
    }
}

/** Never higher than this [part] of the room. */
private fun Modifier.atMost(part: Float): Modifier =
    layout { measurable, space ->
        val most = if (space.hasBoundedHeight) (space.maxHeight * part).roundToInt() else space.maxHeight
        val it = measurable.measure(space.copy(minHeight = 0, maxHeight = most))
        layout(it.width, it.height) { it.placeRelative(0, 0) }
    }

private const val MOST = 0.8f

/** It is on its way out, and nobody can do anything with it any more. */
internal fun Modifier.isGone(): Modifier =
    clearAndSetSemantics {}.pointerInput(Unit) {
        awaitPointerEventScope {
            while (true) awaitPointerEvent(PointerEventPass.Initial).changes.forEach { it.consume() }
        }
    }

/**
 * A tool goes from the pill into the pane, and back. The keyboard goes with it, but only when somebody has done that with
 * his keys.
 */
@Stable
internal class KeysOfPane(
    private val inputs: InputModeManager,
) {
    val tools = ToolKeys()
    private val inPane = FocusRequester()
    val pane: Modifier = Modifier.focusRequester(inPane)
    private var isHisDoing = false

    fun willMove() {
        isHisDoing = inputs.inputMode == InputMode.Keyboard
    }

    fun moves(
        isInPane: Boolean,
        last: String?,
        about: String?,
        frame: NavFrame?,
    ) {
        if (!isHisDoing) return
        isHisDoing = false
        when {
            isInPane -> inPane.requestFocus()
            last == null -> Unit
            // The tool that says what the project is has no sign in the pill. Its sign is the name of the project.
            last == about -> if (frame?.hasNames == true) frame.focusOpen() else tools.title.requestFocus()
            else -> tools.of(last).requestFocus()
        }
    }
}

@Composable
internal fun rememberKeysOfPane(
    isInPane: Boolean,
    tool: String?,
    about: String?,
    frame: NavFrame?,
): KeysOfPane {
    val inputs = LocalInputModeManager.current
    val keys = remember(inputs) { KeysOfPane(inputs) }
    val last = remember { LastTool() }.of(tool)
    LaunchedEffect(keys, isInPane) { keys.moves(isInPane, last, about, frame) }
    return keys
}
