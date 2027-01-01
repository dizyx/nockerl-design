package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.input.pointer.PointerInputScope
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.max

/** How far somebody has pulled a window down. As soon as nobody holds it, it springs back to its place. */
@Stable
internal class WindowPull(
    private val scope: CoroutineScope,
) {
    /** In pixels. */
    var down by mutableFloatStateOf(0f)
        private set
    val isDown by derivedStateOf { down > 0f }

    /** Where the head of the window ends, in pixels. Below that, a finger scrolls. */
    var headEnds = 0
    private var way: Job? = null

    /** Takes it wherever it is, also on its way back. */
    fun take(): Float {
        way?.cancel()
        return down
    }

    /** It never goes up. */
    fun pullTo(down: Float) {
        this.down = max(0f, down)
    }

    fun goesBack() {
        if (down == 0f) return
        way = scope.launch { animate(down, 0f, animationSpec = spring(0.9f, 380f)) { now, _ -> pullTo(now) } }
    }
}

@Composable
internal fun rememberWindowPull(): WindowPull {
    val scope = rememberCoroutineScope()
    return remember(scope) { WindowPull(scope) }
}

/**
 * Whoever takes a window at its head pulls it down, and that closes it when it was far enough, or thrown. Otherwise it goes
 * back. This belongs on something that stands still, because the window moves away with the finger.
 */
internal suspend fun PointerInputScope.pullsDown(
    pull: WindowPull,
    onDismiss: () -> Unit,
) = awaitEachGesture {
    val first = awaitFirstDown(requireUnconsumed = false)
    if (first.position.y - pull.down > pull.headEnds) return@awaitEachGesture
    val (from, at) = first.position to pull.take()
    val finger = PullingFinger(from.y, first.uptimeMillis)
    var pulls = false
    while (true) {
        val change = awaitPointerEvent().changes.firstOrNull { it.id == first.id }
        // Something else needs the finger, like a button.
        if (change == null || change.isConsumed) break
        val by = change.position - from
        if (!change.pressed) {
            if (pulls && finger.closes(at + by.y, change.uptimeMillis, density)) onDismiss()
            break
        }
        finger.moves(change.position.y, change.uptimeMillis)
        // Sideways he may want something else there.
        if (!pulls && by.y <= max(viewConfiguration.touchSlop, abs(by.x))) continue
        pulls = true
        pull.pullTo(at + by.y - viewConfiguration.touchSlop)
        change.consume()
    }
    // When the app closes it now, that is done before the next picture.
    pull.goesBack()
}
