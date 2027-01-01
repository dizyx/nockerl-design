package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.flow.first

/**
 * What a card knows about its place on a page with widgets.
 *
 * @property isLarge whether somebody has made it larger. Nothing, where nobody can do that.
 * @property changes makes it larger, or small again.
 * @property actions TalkBack custom actions for this card (evaluated lazily during semantics, never during composition).
 */
@Stable
internal class WidgetPlace(
    private val card: GridCard,
    private val motion: WidgetGridMotion,
    val isLarge: Boolean?,
    val changes: () -> Unit,
    val actions: () -> List<CustomAccessibilityAction> = { emptyList() },
) {
    /** Focus requester for the card's head button, shared with the grid for focus restoration and keyboard moves. */
    val headFocus: FocusRequester get() = card.headFocus

    fun claimHeadFocus() {
        card.headClaimsFocus = true
    }

    fun claimHeadActions() {
        card.headClaimsActions = true
    }

    /** Records where the scrolling body begins in a large card (or `null` when the whole card can be held). */
    fun setHeadBottom(px: Int?) {
        card.headBottom = px
    }

    /** Smooth lift progress from 0 to 1 for rising the card shadow from level 1 to level 3 without recomposition. */
    fun liftedNow(): Float {
        if (!card.isAbove) return 0f
        motion.frame
        return card.lifted.toFloat()
    }

    /** Whether this card is currently held (read inside graphicsLayer so holding never recomposes the card). */
    fun isHeldNow(): Boolean {
        if (!card.isAbove) return false
        motion.frame
        return motion.heldId == card.id
    }

    /** As soon as nothing moves on the page any more. */
    suspend fun isAtRest() {
        snapshotFlow { motion.isMoving }.first { !it }
    }

    /** For the card itself. While it grows, it has another size than its place. */
    val ofFrame: Modifier =
        Modifier.layout { measurable, constraints ->
            if (card.isGrowing) motion.frame
            val size =
                if (card.size == IntSize.Zero) {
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
            val target = card.size.takeIf { card.isGrowing && it != IntSize.Zero }
            val its = measurable.measure(target?.run { Constraints.fixed(width, height) } ?: constraints)
            val width = if (target != null) constraints.maxWidth else its.width
            val height = if (target != null) constraints.maxHeight else its.height
            layout(width, height) { its.placeRelative(0, 0) }
        }
}

/** The place of a card on a page with widgets. Anywhere else, it has none. */
internal val LocalWidgetPlace = compositionLocalOf<WidgetPlace?> { null }
