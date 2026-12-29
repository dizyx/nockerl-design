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
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.layout.layout
import kotlin.math.roundToInt

/**
 * For "Show all" at the end of something long: the rest of it unfolds above the button, as fast as everything else opens,
 * and folds up again. All of it exists from the tap that opens it until it is closed again. While it closes, the button
 * stays below the finger.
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

    suspend fun goTo(isOpen: Boolean) {
        val goal = if (isOpen) 1f else 0f
        if (part == goal) return
        if (isOpen) place.willChange() else place.willCloseAbove()
        animate(part, goal, animationSpec = OPENING) { next, _ ->
            if (!isOpen) place.closesAbove(less = hidden(part = next) - hidden())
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
