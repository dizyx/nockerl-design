package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.Interaction
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ripple
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.innerShadow
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.addOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.shadow.Shadow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.DpOffset
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.filter

/**
 * The empty track of a switch, or the empty circle of a radio button: sunken, with a thin edge. The shadow follows the
 * whole edge, as on the web. `nockerlRecessedSurface` has one along the top only, which is enough for a box.
 */
@Composable
internal fun Modifier.sunkenWell(
    shape: Shape = NockerlPillShape,
    edge: Color = LocalNockerlColors.current.divider,
): Modifier {
    val colors = LocalNockerlColors.current
    return background(colors.cardSurface3, shape)
        .border(EDGE, edge, shape)
        .padding(EDGE)
        .sunkenShade(shape)
}

/** The shadow in something sunken, without its ground and its edge. */
@Composable
internal fun Modifier.sunkenShade(
    shape: Shape = NockerlPillShape,
    strength: Float = SHADE,
): Modifier {
    val tint = LocalNockerlColors.current.shadowTint
    return innerShadow(shape, Shadow(radius = BLUR, color = tint.copy(alpha = strength), offset = DpOffset(0.dp, 1.dp)))
}

/**
 * The light along the upper edge of something round. It gets thinner toward the sides, as on the web.
 * `nockerlLitSurface` has a straight one, which is right for a card.
 */
@Composable
internal fun Modifier.litFromAbove(
    shape: Shape = NockerlPillShape,
    strength: Float = 1f,
): Modifier {
    val light = LocalNockerlColors.current.surfaceHighlight.let { it.copy(alpha = it.alpha * strength) }
    return drawWithCache {
        val whole = Path().apply { addOutline(shape.createOutline(size, layoutDirection, this@drawWithCache)) }
        val lower = Path().apply { addPath(whole, Offset(0f, 1.dp.toPx())) }
        val edge = Path.combine(PathOperation.Difference, whole, lower)
        onDrawBehind { drawPath(edge, light) }
    }
}

/**
 * The ring around a control that the keyboard has reached: 2dp thick, and 2dp away from it. A finger never sees it.
 *
 * @param corner the radius of the control itself.
 */
@Composable
internal fun Modifier.ringForKeys(
    source: InteractionSource,
    corner: Dp,
): Modifier {
    val isReached by source.collectIsFocusedAsState()
    val cyan = LocalNockerlColors.current.accentPrimary
    if (!isReached) return this
    return drawBehind {
        val out = (RING_GAP + RING / 2).toPx()
        drawRoundRect(
            color = cyan,
            topLeft = Offset(-out, -out),
            size = Size(size.width + 2 * out, size.height + 2 * out),
            cornerRadius = CornerRadius(corner.toPx() + out),
            style = Stroke(RING.toPx()),
        )
    }
}

/**
 * The light of Android under a finger, as a circle around something small, like the thumb of a switch, or [within] the
 * shape of something larger. For the keyboard there is [ringForKeys], and Android would draw its light there, too.
 */
@Composable
internal fun Modifier.lightUnderFinger(
    source: InteractionSource,
    within: Shape? = null,
): Modifier {
    val presses = remember(source) { OnlyPresses(source) }
    if (within != null) return clip(within).indication(presses, ripple())
    return indication(presses, ripple(bounded = false, radius = FINGER))
}

private class OnlyPresses(
    source: InteractionSource,
) : InteractionSource {
    override val interactions: Flow<Interaction> = source.interactions.filter { it is PressInteraction }
}

private val RING = 2.dp
private val RING_GAP = 2.dp

/** As at the controls of Android itself. */
private val FINGER = 20.dp

/** How strong the shadow is. */
private const val SHADE = 0.45f

/** What a blur of 2 pixels is on the web. */
private val BLUR = 1.4.dp
