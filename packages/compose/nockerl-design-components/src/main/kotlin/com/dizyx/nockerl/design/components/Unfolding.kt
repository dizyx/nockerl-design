package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animate
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.layout.layout
import androidx.compose.ui.unit.Constraints
import kotlin.math.roundToInt

/**
 * For "Show all" at the end of something long: the rest of it unfolds above the button, as fast as everything else opens,
 * and folds up again. All of it exists from the tap that opens it until it is closed again.
 *
 * While it opens, what somebody has read stays where it is, and the rest comes below it, in every kind of list. While it
 * closes, the button stays below the finger.
 */
@Stable
internal class Unfolding(
    isOpen: Boolean,
    private val place: KeepsItsPlace,
) {
    /** How much of the rest is there: 0 is closed, and 1 is open. */
    var part by mutableFloatStateOf(if (isOpen) 1f else 0f)
        private set

    /** Whether anything of the rest can be seen. */
    val isSeen by derivedStateOf { part > 0f }

    /** How high the rest is, in pixels. Whatever it stands in knows that. */
    var rest = 0

    /** How much higher something else gets with it, in pixels: a button that is only there together with the rest. */
    var button = 0

    /** So much of [rest] is not there yet, or not any more. */
    fun hidden(
        rest: Int = this.rest,
        part: Float = this.part,
    ): Int = (rest * (1 - part)).roundToInt()

    suspend fun goTo(isOpen: Boolean) = if (isOpen) open() else close()

    private suspend fun open() {
        if (part == 1f) return
        place.willChange()
        var isFirst = true
        animate(part, 1f, animationSpec = OPENING) { next, _ ->
            // Nothing would be new in the first picture. One pixel in it already tells which end of a list stays.
            val pixel = 1f / maxOf(1, rest + button)
            showsMore(if (isFirst) maxOf(next, minOf(1f, part + pixel)) else next)
            isFirst = false
        }
        // With the animations of the system off that was the only picture, and it has not shown more than the pixel.
        while (part < 1f) withFrameNanos { showsMore(1f) }
    }

    /** All that is new comes below the lines that are there already, so for a list it opens below them. */
    private fun showsMore(next: Float) {
        val more = height(next) - height(part)
        if (more <= 0) {
            part = next
        } else {
            place.growBelow(more) { part = if (it == more) next else part + it / (rest + button).toFloat() }
        }
    }

    /** How high all that comes and goes is at that point. */
    private fun height(part: Float): Int = rest - hidden(part = part) + (button * part).roundToInt()

    private suspend fun close() {
        if (part == 0f) return
        place.willCloseAbove()
        animate(part, 0f, animationSpec = OPENING) { next, _ ->
            place.closesAbove(less = hidden(part = next) - hidden())
            part = next
        }
    }

    /** For all of it: shows only what is there already. In the beginning, [free] below the first lines stays empty. */
    fun clip(free: Int = 0): Modifier =
        Modifier.drawWithContent {
            val end = size.height - hidden() - free * (1 - part)
            if (part == 1f) drawContent() else clipRect(bottom = end) { this@drawWithContent.drawContent() }
        }

    /** The same, and it only takes the room of that. */
    fun fold(
        rest: Int,
        free: Int,
    ): Modifier =
        Modifier
            .layout { measurable, space ->
                this@Unfolding.rest = rest
                // In a row that is only as high as this is right now, all of it still needs its own height.
                val all = measurable.measure(if (part < 1f) space.copy(maxHeight = Constraints.Infinity) else space)
                layout(all.width, maxOf(0, all.height - hidden())) { all.place(0, 0) }
            }.then(clip(free))
}

/** For the rest of something, with the button for it below. */
internal fun Modifier.unfoldsAboveItsButton(unfolding: Unfolding): Modifier =
    layout { measurable, space ->
        val all = measurable.measure(space.copy(minHeight = 0, maxHeight = Constraints.Infinity))
        unfolding.rest = all.height
        layout(all.width, all.height - unfolding.hidden()) { all.place(0, 0) }
    }.then(unfolding.clip())

@Composable
internal fun rememberUnfolding(
    isOpen: Boolean,
    place: KeepsItsPlace,
): Unfolding {
    val unfolding = remember(place) { Unfolding(isOpen, place) }
    LaunchedEffect(unfolding, isOpen) { unfolding.goTo(isOpen) }
    return unfolding
}
