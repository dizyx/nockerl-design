package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationSpec
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Constraints
import kotlin.math.roundToInt

/**
 * What is in it unfolds and folds up again, and what stands below it moves along. It exists only as long as one sees
 * something of it. For a list that holds its rows in their places by itself. Anywhere else, [OpensBelow] does that.
 */
@Composable
internal fun Unfolds(
    isOpen: Boolean,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    val part = animateFloatAsState(if (isOpen) 1f else 0f, UNFOLDS, label = "nockerlUnfolds")
    val isSeen by remember { derivedStateOf { part.value > 0f } }
    if (isOpen || isSeen) Box(modifier = modifier.unfolded { part.value }) { content() }
}

/** It has so much of its height as [part] says, and what is below that is cut off. */
internal fun Modifier.unfolded(part: () -> Float): Modifier =
    drawWithContent {
        if (part() < 1f) clipRect { this@drawWithContent.drawContent() } else drawContent()
    }.layout { measurable, space ->
        val all = measurable.measure(space.copy(minHeight = 0, maxHeight = Constraints.Infinity))
        layout(all.width, (all.height * part()).roundToInt()) { all.place(0, 0) }
    }

/** It is there after a quarter of a second, and never goes too far. */
internal val UNFOLDS = spring(Spring.DampingRatioNoBouncy, stiffness = 600f, visibilityThreshold = 0.001f)

/** An entry of a list that comes or goes. It has as much of its height as it is there. */
internal fun Modifier.comesDown(entry: RowEntry<*>): Modifier {
    if (entry.isWhole) return this
    return this
        .then(if (entry.isWanted) Modifier else Modifier.clearAndSetSemantics {})
        .graphicsLayer { alpha = entry.part }
        .unfolded { entry.part }
}

/**
 * What stands in it can become something else, like gray lines that become the words. It begins as high as what stood there
 * before, and goes to the height of its own.
 *
 * @param what with another one, there is something else in it.
 * @param spec how it goes there.
 */
@Composable
internal fun Becomes(
    what: Any,
    modifier: Modifier = Modifier,
    spec: AnimationSpec<Float> = UNFOLDS,
    content: @Composable () -> Unit,
) {
    val last = remember { intArrayOf(NOTHING) }
    val move = remember(what) { Becoming(from = last[0]) }
    LaunchedEffect(move) { move.part.animateTo(1f, spec) }
    Box(
        modifier =
            modifier
                .drawWithContent {
                    if (move.part.value < 1f) clipRect { this@drawWithContent.drawContent() } else drawContent()
                }.layout { measurable, space ->
                    val all = measurable.measure(space.copy(minHeight = 0, maxHeight = Constraints.Infinity))
                    val from = if (move.from == NOTHING) all.height else move.from
                    val high = from + ((all.height - from) * move.part.value).roundToInt()
                    layout(all.width, high) {
                        last[0] = high
                        all.place(0, 0)
                    }
                },
    ) { content() }
}

private class Becoming(
    val from: Int,
) {
    val part = Animatable(if (from == NOTHING) 1f else 0f)
}

private const val NOTHING = -1
