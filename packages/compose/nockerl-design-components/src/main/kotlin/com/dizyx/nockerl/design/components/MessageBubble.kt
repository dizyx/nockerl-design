package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CornerSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/**
 * What is behind the [content] is as large as it. `matchParentSize` would do the same, but Compose can't
 * hand on a height of more than 262,142 pixels. An app with 5,000 lines of code in a message would crash.
 */
@Composable
internal fun OnGround(
    first: FirstWord?,
    modifier: Modifier,
    ground: @Composable () -> Unit,
    content: @Composable () -> Unit,
) = Layout(contents = listOf(ground, content), modifier = modifier) { (behind, message), space ->
    val above = message.map { it.measure(space.copy(minWidth = 0, minHeight = 0)) }
    val width = maxOf(space.minWidth, above.maxOfOrNull { it.width } ?: 0)
    val whole = maxOf(space.minHeight, above.maxOfOrNull { it.height } ?: 0)
    // A reply opens with its first word.
    val height = first?.run { opened(whole) } ?: whole
    val below = behind.map { it.measure(Constraints.fitPrioritizingWidth(width, width, height, height)) }
    layout(width, height) { for (part in below + above) part.placeRelative(0, 0) }
}

/**
 * The small corner is on the side of the one who wrote it, at the top. In a run, the first message has
 * none, and one in the middle has another one at the bottom.
 */
internal fun bubbleShape(
    from: NockerlMessageFrom,
    position: NockerlMessagePosition,
): RoundedCornerShape {
    val top = if (position == NockerlMessagePosition.FIRST) Radius.bubble else Radius.bubbleTail
    val bottom = if (position == NockerlMessagePosition.MIDDLE) Radius.bubbleTail else Radius.bubble
    return when (from) {
        NockerlMessageFrom.USER ->
            RoundedCornerShape(
                topStart = Radius.bubble,
                topEnd = top,
                bottomEnd = bottom,
                bottomStart = Radius.bubble,
            )

        NockerlMessageFrom.AGENT ->
            RoundedCornerShape(
                topStart = top,
                topEnd = Radius.bubble,
                bottomEnd = Radius.bubble,
                bottomStart = bottom,
            )

        // No side is its own.
        NockerlMessageFrom.OTHER -> RoundedCornerShape(Radius.bubble)
    }
}

internal val NockerlMessageFrom.side: Alignment.Horizontal
    get() =
        when (this) {
            NockerlMessageFrom.USER -> Alignment.End
            NockerlMessageFrom.AGENT -> Alignment.Start
            NockerlMessageFrom.OTHER -> Alignment.CenterHorizontally
        }

internal fun NockerlMessageFrom.ink(colors: NockerlColors): Color =
    when (this) {
        NockerlMessageFrom.USER -> colors.onUserCard
        NockerlMessageFrom.AGENT -> colors.onCardAlt
        NockerlMessageFrom.OTHER -> colors.onOtherCard
    }

internal fun bubbleFill(
    from: NockerlMessageFrom,
    colors: NockerlColors,
): Brush =
    when (from) {
        NockerlMessageFrom.USER -> Brush.verticalGradient(listOf(colors.userCard2, colors.userCard))
        NockerlMessageFrom.AGENT -> SolidColor(colors.cardAlt)
        NockerlMessageFrom.OTHER -> Brush.verticalGradient(listOf(colors.otherCard2, colors.otherCard))
    }

internal fun bubbleEdge(
    from: NockerlMessageFrom,
    colors: NockerlColors,
): Color =
    when (from) {
        // A little darker than the lower end of the fill. The two are mixed in sRGB, as on the web.
        NockerlMessageFrom.USER -> colors.userCard.copy(alpha = EDGE_MIX).compositeOver(colors.shadowTint)
        NockerlMessageFrom.AGENT -> colors.altHairline
        NockerlMessageFrom.OTHER -> colors.otherCard.copy(alpha = EDGE_MIX).compositeOver(colors.shadowTint)
    }

/** The thin cyan line around a chosen message, or a stronger one around a message that the keyboard has reached. */
@Composable
internal fun bubbleRing(
    selected: Boolean,
    isReached: Boolean,
    shape: RoundedCornerShape,
): Modifier {
    val cyan = LocalNockerlColors.current.accentPrimary
    // A finger never sees the one for the keyboard.
    val hasKeys = LocalInputModeManager.current.inputMode == InputMode.Keyboard
    return when {
        isReached && hasKeys -> Modifier.ring(cyan, KEYS_RING, shape)
        selected -> Modifier.ring(cyan.copy(NockerlBorderOpacity.selection), NockerlBorder.widthSelection, shape)
        else -> Modifier
    }
}

/** It runs 2dp outside of the bubble and follows its corners. */
private fun Modifier.ring(
    color: Color,
    thick: Dp,
    shape: RoundedCornerShape,
): Modifier =
    drawBehind {
        val line = thick.toPx()
        val away = Space.space05.toPx() + line / 2

        fun around(corner: CornerSize) = CornerSize(corner.toPx(size, this) + away)
        val outline =
            RoundedCornerShape(
                topStart = around(shape.topStart),
                topEnd = around(shape.topEnd),
                bottomEnd = around(shape.bottomEnd),
                bottomStart = around(shape.bottomStart),
            ).createOutline(Size(size.width + 2 * away, size.height + 2 * away), layoutDirection, this)
        translate(left = -away, top = -away) {
            drawOutline(outline = outline, color = color, style = Stroke(line))
        }
    }

/**
 * A message on its way is a little paler and darker. A pale layer cuts off what is outside of it,
 * and the shadow is. So the layer is 2dp higher than the bubble, and nothing around it notices.
 *
 * @param above so much further something reaches that lies on its upper edge.
 */
@Composable
internal fun Modifier.palerWhile(
    sending: Boolean,
    above: Dp = 0.dp,
): Modifier {
    val pale by animateFloatAsState(
        targetValue = if (sending) 1f else 0f,
        animationSpec = tween(NockerlMotionDuration.fastMs),
        label = "nockerlMessagePaler",
    )
    // The ring for the keyboard goes around it.
    val roomAbove = if (above == 0.dp) above else above + Space.space1
    return layout { measurable, constraints ->
        val bubble = measurable.measure(constraints)
        val around = roomAbove.roundToPx() + SHADOW_ROOM.roundToPx()
        // At the end of a page that is full, it has no height at all.
        layout(bubble.width, maxOf(0, bubble.height - around)) {
            bubble.placeWithLayer(0, -roomAbove.roundToPx()) {
                alpha = 1f - (1f - SENDING_ALPHA) * pale
                colorFilter = if (pale > 0f) darker(1f - (1f - SENDING_BRIGHTNESS) * pale) else null
            }
        }
    }.padding(top = roomAbove, bottom = SHADOW_ROOM)
}

private fun darker(brightness: Float): ColorFilter =
    ColorFilter.colorMatrix(ColorMatrix().apply { setToScale(brightness, brightness, brightness, 1f) })

/** As around every control that the keyboard has reached. */
private val KEYS_RING = 2.dp

/** Holds the hard shadow of a bubble, which falls 1.5dp. */
private val SHADOW_ROOM = 2.dp

/** How much of the lower end of its fill is in the edge of a colored bubble. The rest is shadow. */
private const val EDGE_MIX = 0.72f

private const val SENDING_ALPHA = 0.82f
private const val SENDING_BRIGHTNESS = 0.92f
