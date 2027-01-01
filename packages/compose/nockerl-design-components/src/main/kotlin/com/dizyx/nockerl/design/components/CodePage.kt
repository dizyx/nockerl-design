package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import kotlinx.coroutines.launch

/**
 * A whole file. It has no bar and no edge, larger letters, and is as large as its place. It scrolls down and to the side
 * by itself. It begins at the first line that is [marked], a third of the way down.
 *
 * @param firstNumber the number of the first line.
 * @param copyText what the button at its upper right copies. Without it there is no button.
 * @param keys asks for the keyboard, so that its keys work at once.
 * @param below free at its end, for the bar of the system that lies above it.
 */
@Composable
internal fun CodePage(
    code: CodeLines,
    filename: String,
    firstNumber: Int,
    marked: Set<Int>,
    copyText: (() -> String)?,
    keys: FocusRequester?,
    modifier: Modifier = Modifier,
    below: Dp = 0.dp,
) {
    val head = remember(filename) { CodeHead(filename, language = null, NockerlCodeBlockSize.PAGE) }
    val size = rememberCodeSize(head, code, firstNumber, maxLines = Int.MAX_VALUE)
    val rows = remember(size) { size.rows(width = null) }
    val shade = LocalNockerlColors.current.run { shadowTint.copy(alpha = NockerlShadowTintAlpha.sheet) }
    BoxWithConstraints(modifier.fillMaxSize()) {
        val first = rows.partsOf(marked).firstOrNull()
        val above = with(LocalDensity.current) { head.aboveCode.roundToPx() }
        val begins = if (first == null) 0 else above + first * size.letters.height - constraints.maxHeight / 3
        // Another line of the same file begins there again.
        val down = key(first) { rememberScrollState(maxOf(0, begins)) }
        val side = rememberScrollState()
        val scrollsDown = if (constraints.hasBoundedHeight) Modifier.verticalScroll(down) else Modifier
        Box(
            Modifier
                .fillMaxSize()
                .drawWithContent {
                    drawContent()
                    // The head lies above it, and its shadow falls on the lines that run below that.
                    drawRect(shade, size = Size(this.size.width, 1.dp.toPx()))
                }.then(if (keys != null) Modifier.focusRequester(keys) else Modifier)
                .scrolledByKeys(down, side, head.label)
                .then(scrollsDown)
                .padding(bottom = below),
        ) {
            val lines = rows.partsOf(marked)
            val view = CodeView(code, rows, rows.size, size.letters, firstNumber, size.numbers, lines, wrap = false)
            OnSolid {
                CodeArea(
                    view = view,
                    label = head.label,
                    shape = RectangleShape,
                    top = head.aboveCode,
                    bottom = head.belowCode,
                    side = head.side,
                    end = head.end,
                    scroll = side,
                    hasKeys = false,
                )
            }
        }
        if (copyText != null) Corner(head, copyText, Modifier.align(Alignment.TopEnd))
    }
}

/**
 * The arrows, Space, and the keys for a whole page scroll it. It is one stop for the keyboard, and only that sees a line
 * around it.
 */
@Composable
internal fun Modifier.scrolledByKeys(
    down: ScrollState,
    side: ScrollState?,
    label: String,
): Modifier {
    val source = remember { MutableInteractionSource() }
    val isReached by source.collectIsFocusedAsState()
    val hasKeys = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    val scope = rememberCoroutineScope()
    val ring = if (isReached && hasKeys) Modifier.border(2.dp, LocalNockerlColors.current.accentPrimary) else Modifier
    val step = with(LocalDensity.current) { STEP.toPx() }
    return then(ring)
        .semantics { contentDescription = label }
        .onKeyEvent { event ->
            val page = down.viewportSize * PAGE
            val (state, way) =
                when (event.key) {
                    Key.DirectionDown -> down to step
                    Key.DirectionUp -> down to -step
                    Key.PageDown -> down to page
                    Key.PageUp -> down to -page
                    Key.Spacebar -> down to if (event.isShiftPressed) -page else page
                    Key.MoveEnd -> down to (down.maxValue - down.value).toFloat()
                    Key.MoveHome -> down to -down.value.toFloat()
                    Key.DirectionRight -> side to step
                    Key.DirectionLeft -> side to -step
                    else -> null to 0f
                }
            // At its end the key goes on to whatever comes next.
            val scrolls = state != null && if (way > 0) state.canScrollForward else state.canScrollBackward
            if (scrolls && event.type == KeyEventType.KeyDown) scope.launch { state.animateScrollBy(way) }
            scrolls
        }.focusable(interactionSource = source)
}

/** So far an arrow key goes, and so much of what one sees a whole page. */
private val STEP = 66.dp
private const val PAGE = 0.875f
