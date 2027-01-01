package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.updateTransition
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.layout.layout
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.tokens.Space

/** How somebody can look at a file. */
internal enum class FileView(
    val label: String,
) {
    CHANGE("Change"),
    PREVIEW("Preview"),
    CODE("Code"),
}

/**
 * The ways to see the same file. Whatever nobody sees right now has no place, and stays as it was. So everybody finds
 * the same lines when he comes back to it.
 *
 * Whoever moves with the keys in one of them goes on in the other one. Whoever has chosen it in the head stays there.
 *
 * @param content one of them. The keys begin where its [FocusRequester] is.
 */
@Composable
internal fun FileViews(
    view: FileView,
    content: @Composable (FileView, FocusRequester) -> Unit,
) {
    val keys = remember { FileView.entries.associateWith { FocusRequester() } }
    val seen = remember { mutableSetOf<FileView>() }
    seen += view
    var isInside by remember { mutableStateOf(false) }
    var isNew by remember { mutableStateOf(true) }
    LaunchedEffect(view) {
        val isAsked = isNew || isInside
        isNew = false
        if (!isAsked) return@LaunchedEffect
        // Code knows its lines only when it has its place, so it is there one picture later.
        withFrameNanos {}
        keys.getValue(view).requestFocus()
    }
    val turn = updateTransition(view, label = "nockerlFileView")
    Box(Modifier.fillMaxSize().onFocusChanged { isInside = it.hasFocus }) {
        for (one in FileView.entries) {
            // A long file costs nothing as long as nobody wants to see its code.
            if (one !in seen) continue
            key(one) {
                val comes = turn.animateFloat({ fades(comes = targetState == one) }) { if (it == one) 1f else 0f }
                Box(Modifier.zIndex(if (one == view) 1f else 0f).seen(comes)) { content(one, keys.getValue(one)) }
            }
        }
    }
}

/** As much as [part] says. Without anything to see, it has no place, and neither a finger nor a key finds it. */
private fun Modifier.seen(part: State<Float>): Modifier =
    layout { measurable, constraints ->
        val all = measurable.measure(constraints)
        layout(all.width, all.height) { if (part.value > 0f) all.placeWithLayer(0, 0) { alpha = part.value } }
    }

/**
 * A page to read, in the window for a file. It is as wide as somebody can read well, and always in the middle.
 *
 * @param below what the bar of the system takes at the lower edge.
 * @param onScrolled called when it has left its beginning, or is back there.
 */
@Composable
internal fun PageToRead(
    name: String,
    isWide: Boolean,
    below: Dp,
    motion: FileMotion,
    keys: FocusRequester,
    onScrolled: (Boolean) -> Unit,
    page: @Composable () -> Unit,
) {
    val down = rememberScrollState()
    LaunchedEffect(down) { snapshotFlow { down.value > 0 }.collect { onScrolled(it) } }
    Box(
        modifier =
            Modifier
                .fillMaxSize()
                .focusRequester(keys)
                .scrolledByKeys(down, side = null, name)
                .verticalScroll(down),
        contentAlignment = Alignment.TopCenter,
    ) {
        Box(Modifier.inTheMiddle(motion, isAcross = true).padding(aroundPage(isWide)).padding(bottom = below)) {
            Box(Modifier.widthIn(max = PAGE_WIDTH).fillMaxWidth()) { WordsToMark { page() } }
        }
    }
}

private fun aroundPage(isWide: Boolean) =
    if (isWide) {
        PaddingValues(start = Space.space6, top = Space.space6, end = Space.space6, bottom = 60.dp)
    } else {
        PaddingValues(start = Space.space5, top = Space.space6, end = Space.space5, bottom = Space.space10)
    }

/** A page is never wider than this, or its lines are too long to read. */
internal val PAGE_WIDTH = 720.dp
