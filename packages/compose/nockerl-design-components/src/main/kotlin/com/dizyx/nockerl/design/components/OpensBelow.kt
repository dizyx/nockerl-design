package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onSizeChanged
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import kotlin.math.roundToInt

/**
 * What a button opens below it, as fast as its arrow turns. It only exists while it is open, so many closed
 * ones cost nothing. The button stays below the finger, in every kind of list.
 *
 * @param place the one of the button and what it opens, together.
 * @param closed stands in its place while it is closed, like the first line of a text.
 */
@Composable
internal fun OpensBelow(
    isOpen: Boolean,
    place: KeepsItsPlace,
    closed: (@Composable () -> Unit)? = null,
    content: @Composable () -> Unit,
) {
    val opening = remember { Opening(if (isOpen) ALL else 0) }
    LaunchedEffect(isOpen) { if (isOpen) opening.open(place) else opening.close(place) }
    val isClosed by remember { derivedStateOf { opening.shown == 0 } }
    if (!isOpen && isClosed) {
        if (closed != null) Box(modifier = Modifier.onSizeChanged { opening.least = it.height }) { closed() }
        return
    }
    Box(
        modifier =
            Modifier
                .drawWithContent {
                    if (opening.shown < ALL) clipRect { this@drawWithContent.drawContent() } else drawContent()
                }.layout { measurable, space ->
                    val inside = measurable.measure(space)
                    opening.whole = inside.height
                    val height = minOf(inside.height, maxOf(opening.shown, opening.least))
                    layout(inside.width, height) { inside.place(0, 0) }
                },
    ) { content() }
}

/** How much of something is open, in pixels. */
private class Opening(
    shown: Int,
) {
    /** So high it is, or [ALL], so that it can also get higher. */
    var shown by mutableIntStateOf(shown)
        private set

    /** How high all of it is. */
    var whole = 0

    /** How high what stands there while it is closed. */
    var least = 0

    suspend fun open(place: KeepsItsPlace) {
        if (shown == ALL) return
        shown = maxOf(shown, least)
        val from = shown
        animate(0f, 1f, animationSpec = OPENING) { part, _ -> goTo(from + ((whole - from) * part).roundToInt(), place) }
        // The rest of something very high. It is below the end of the screen.
        while (shown < whole) withFrameNanos { goTo(whole, place) }
        shown = ALL
    }

    suspend fun close(place: KeepsItsPlace) {
        if (shown == 0) return
        val from = minOf(shown, whole)
        shown = from
        animate(1f, 0f, animationSpec = OPENING) { part, _ ->
            goTo(least + ((from - least) * part).roundToInt(), place)
        }
        while (shown > least) withFrameNanos { goTo(least, place) }
        shown = 0
    }

    private fun goTo(
        height: Int,
        place: KeepsItsPlace,
    ) {
        if (height != shown) place.growBelow(height - shown) { shown += it }
    }
}

private const val ALL = Int.MAX_VALUE

/** How long something takes to open or to close. */
internal val OPENING = tween<Float>(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard)
