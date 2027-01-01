package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.layout
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.flow.first

/**
 * What a card knows about its place on a page with widgets.
 *
 * @property isLarge whether somebody has made it larger. Nothing, where nobody can do that.
 * @property changes makes it larger, or small again.
 */
@Stable
internal class WidgetPlace(
    private val card: GridCard,
    private val motion: WidgetGridMotion,
    val isLarge: Boolean?,
    val changes: () -> Unit,
) {
    /** As soon as nothing moves on the page any more. */
    suspend fun isAtRest() {
        snapshotFlow { motion.isMoving }.first { !it }
    }

    /** For the card itself. While it grows, it has another size than its place. */
    val ofFrame: Modifier =
        Modifier.layout { measurable, constraints ->
            if (card.isAbove) motion.frame
            val size =
                if (card.size ==
                    IntSize.Zero
                ) {
                    constraints
                } else {
                    card.sizeNow().run { Constraints.fixed(width, height) }
                }
            val its = measurable.measure(size)
            layout(constraints.maxWidth, constraints.maxHeight) { its.placeRelative(0, 0) }
        }

    /**
     * For what is in the card. That has its new size from the first moment on, and only the frame is on its way there. So no
     * word breaks into another line meanwhile.
     */
    val ofContent: Modifier =
        Modifier.layout { measurable, constraints ->
            val target = card.size.takeIf { card.isAbove && it != IntSize.Zero }
            val its = measurable.measure(target?.run { Constraints.fixed(width, height) } ?: constraints)
            val width = if (target != null) constraints.maxWidth else its.width
            val height = if (target != null) constraints.maxHeight else its.height
            layout(width, height) { its.placeRelative(0, 0) }
        }
}

/** The place of a card on a page with widgets. Anywhere else, it has none. */
internal val LocalWidgetPlace = compositionLocalOf<WidgetPlace?> { null }
