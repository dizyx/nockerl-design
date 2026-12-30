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

    /** So much of [rest] is not there yet, or not any more. */
    fun hidden(
        rest: Int = this.rest,
        part: Float = this.part,
    ): Int = (rest * (1 - part)).roundToInt()

    suspend fun goTo(isOpen: Boolean) = if (isOpen) open() else close()

    private suspend fun open() {
        if (part == 1f) return
        place.willChange()
        animate(part, 1f, animationSpec = OPENING) { next, _ -> showsMore(next) }
        // With the animations of the system off, there was only one picture, and it has not shown more than one pixel.
        while (part < 1f) withFrameNanos { showsMore(1f) }
    }

    /** All that is new comes below the lines that are there already, so for a list it opens below them. */
    private fun showsMore(next: Float) {
        val more = hidden() - hidden(part = next)
        if (more <= 0) {
            part = next
        } else {
            place.growBelow(more) { part = if (it == more) next else part + it / rest.toFloat() }
        }
    }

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
                val all = measurable.measure(space)
                layout(all.width, maxOf(0, all.height - hidden())) { all.place(0, 0) }
            }.then(clip(free))
}

@Composable
internal fun rememberUnfolding(
    isOpen: Boolean,
    place: KeepsItsPlace,
): Unfolding {
    val unfolding = remember(place) { Unfolding(isOpen, place) }
    LaunchedEffect(unfolding, isOpen) { unfolding.goTo(isOpen) }
    return unfolding
}
