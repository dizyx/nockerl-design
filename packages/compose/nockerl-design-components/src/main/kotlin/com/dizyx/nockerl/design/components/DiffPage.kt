package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha

/**
 * A whole diff as a page: no bar and no edge, larger letters, and as large as its place. It scrolls down and to the
 * side by itself, and long lines break with [wrap]. Used both by [NockerlDiff] with [NockerlCodeBlockSize.PAGE] and
 * inside [NockerlFileViewer] for a file that has changed.
 *
 * @param copyText what the button at its upper right copies. Without it there is no button.
 * @param keys asks for the keyboard, so that its keys work at once.
 * @param below free at its end, for the bar of the system that lies above it.
 */
@Composable
internal fun DiffPage(
    text: DiffText,
    path: String?,
    wantsHalves: Boolean,
    context: Int,
    hasNumbers: Boolean,
    wrap: Boolean,
    copyText: (() -> String)?,
    keys: FocusRequester?,
    modifier: Modifier = Modifier,
    below: Dp = 0.dp,
) {
    val head = remember(path) { CodeHead(path, language = null, NockerlCodeBlockSize.PAGE, hasFacts = true) }
    var opened by rememberSaveable { mutableStateOf(listOf<Int>()) }
    val options = DiffOptions(wantsHalves, context, hasNumbers, wrap, most = Int.MAX_VALUE, opened = opened.toSet())
    val size = rememberDiffSize(head, text, options)
    val place = rememberKeepsItsPlace()
    val unfolding = rememberUnfolding(isOpen = true, place)
    val down = rememberScrollState()
    val side = rememberScrollState()
    val colors = LocalNockerlColors.current
    val shade = colors.shadowTint.copy(alpha = NockerlShadowTintAlpha.sheet)
    val label = if (!path.isNullOrEmpty()) "Changes in ${path.nameOfFile()}" else "Changes"
    BoxWithConstraints(modifier.fillMaxSize().background(colors.canvasAlt).then(AnswersEarly(size, unfolding))) {
        val layout = size.layout(constraints.maxWidth)
        val isWrapped = layout.grid.room != null
        val scrollsDown = if (constraints.hasBoundedHeight) Modifier.verticalScroll(down) else Modifier
        Box(
            Modifier
                .fillMaxSize()
                .drawWithContent {
                    drawContent()
                    // The head lies above it, and its shadow falls on the lines that run below that.
                    drawRect(shade, size = Size(this.size.width, 1.dp.toPx()))
                }.then(if (keys != null) Modifier.focusRequester(keys) else Modifier)
                .scrolledByKeys(down, side.takeUnless { isWrapped }, label)
                .then(scrollsDown)
                .padding(bottom = below),
        ) {
            OnSolid {
                DiffArea(
                    size = size,
                    layout = layout,
                    blocks = layout.all,
                    head = head,
                    place = place,
                    label = label,
                    shape = RectangleShape,
                    scroll = side,
                    hasKeys = false,
                ) { opened = opened + it }
            }
        }
        if (copyText != null) {
            Corner(head, copyText, Modifier.align(Alignment.TopEnd), hasGround = !isWrapped)
        }
    }
}
