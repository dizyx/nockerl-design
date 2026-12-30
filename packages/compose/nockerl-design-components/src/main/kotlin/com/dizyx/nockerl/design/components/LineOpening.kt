package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.animation.core.spring
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.layout.layout
import kotlinx.coroutines.launch
import kotlin.math.roundToInt

/**
 * How far the box below a [NockerlSystemLine] is. One spring moves all of it, with the numbers of the web. It can turn
 * around at any moment, and goes on from there with the speed that it has.
 */
@Stable
internal class LineOpening(
    isOpen: Boolean,
) {
    private val spring = Animatable(if (isOpen) 1f else 0f, visibilityThreshold = STILL)

    /** So much of what is inside can be seen, in pixels, or [ALL], so that it can also get higher. */
    private var shown by mutableIntStateOf(if (isOpen) ALL else 0)

    /** How high all of it is. */
    private var whole = 0

    /** 0 is the line, and 1 the open box. */
    val part: Float get() = spring.value.coerceAtLeast(0f)

    /** Whether there is nothing to see of what is inside. */
    val isClosed: Boolean get() = shown == 0 && spring.value <= 0f && !spring.isRunning

    /**
     * @param atOnce when nobody has tapped on it. Then nothing moves.
     * @param half so much of the box lies beside the words, because the line is in the middle of their row.
     */
    suspend fun turn(
        isOpen: Boolean,
        atOnce: Boolean,
        half: Int,
        place: KeepsItsPlace,
    ) {
        val end = if (isOpen) 1f else 0f
        if (spring.targetValue == end && (spring.isRunning || spring.value == end)) return
        if (atOnce) {
            spring.snapTo(end)
            shown = if (isOpen) ALL else 0
            return
        }
        if (shown == ALL) shown = whole
        spring.animateTo(end, if (isOpen) OPENS else CLOSES) {
            goTo(((whole + half) * value).roundToInt() - half, place)
        }
        // A list may only let it grow a little at first.
        while (shown != if (isOpen) whole else 0) withFrameNanos { goTo(if (isOpen) whole else 0, place) }
        if (isOpen) shown = ALL
    }

    private fun goTo(
        height: Int,
        place: KeepsItsPlace,
    ) {
        // The spring goes a little too far, but what is inside gets no higher than it is.
        val next = height.coerceIn(0, whole)
        if (next != shown) place.growBelow(next - shown) { shown += it }
    }

    /**
     * How far the box reaches below the line right now.
     *
     * @param inside how high what is inside of it is on the screen.
     */
    fun below(
        inside: Float,
        half: Float,
    ): Float = if (inside > 0f) half + inside else minOf((whole + half) * part, half)

    /** For what is inside: as much of it as can be seen, from its top. */
    val opened: Modifier =
        Modifier
            .drawWithContent {
                if (shown < ALL) clipRect { this@drawWithContent.drawContent() } else drawContent()
            }.layout { measurable, space ->
                val inside = measurable.measure(space)
                whole = inside.height
                layout(inside.width, minOf(inside.height, shown)) { inside.place(0, 0) }
            }
}

/**
 * @param canOpen whether there is something to open right now. When that changes, for example because the row has got
 *   wide enough for all of its words, the box comes or goes without a movement.
 * @param half see [LineOpening.turn]. It is only asked when the box begins to move.
 */
@Composable
internal fun rememberLineOpening(
    isOpen: Boolean,
    canOpen: Boolean,
    place: KeepsItsPlace,
    half: () -> Int,
): LineOpening {
    val opening = remember { LineOpening(isOpen) }
    val now by rememberUpdatedState(isOpen to canOpen)
    LaunchedEffect(opening, place) {
        var before = now
        snapshotFlow { now }.collect { next ->
            val couldOpen = before.second
            before = next
            // The last movement goes on until the next one takes over, so it can hand over its speed.
            launch { opening.turn(next.first, atOnce = !next.second || !couldOpen, half(), place) }
        }
    }
    return opening
}

private const val ALL = Int.MAX_VALUE

/** Nobody can see it move any more. Of a box that is 900 pixels high, that is half of one. */
private const val STILL = 0.0005f

private val OPENS: AnimationSpec<Float> = spring(dampingRatio = 0.9f, stiffness = 300f, visibilityThreshold = STILL)
private val CLOSES: AnimationSpec<Float> = spring(dampingRatio = 0.96f, stiffness = 460f, visibilityThreshold = STILL)
