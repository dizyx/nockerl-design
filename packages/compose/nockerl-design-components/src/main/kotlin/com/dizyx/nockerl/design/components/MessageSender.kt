package com.dizyx.nockerl.design.components

import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Space

/** Who has written a [NockerlMessage] that comes neither from the user nor from the agent of this chat. */
data class NockerlMessageSender(
    /** The name of the other chat, like "PM". When nobody knows it, say what it is: "A script". */
    val name: String,
    /** The project that it belongs to, when that is another one. */
    val of: String? = null,
    /** A sign in front of the name, 16dp large, such as the one of its project. */
    val icon: (@Composable () -> Unit)? = null,
    /** Opens its chat. */
    val onOpen: (() -> Unit)? = null,
) {
    /** What a screen reader hears for it: "PM, Nockerl Design". */
    internal val said: String get() = if (of == null) name else "$name, $of"
}

/**
 * The [tag] lies in the middle of the upper edge of what is [below] it, and takes no room of its own. A screen reader comes
 * by it at the end, because the message says already who has written it.
 */
@Composable
internal fun UnderTag(
    modifier: Modifier,
    tag: @Composable () -> Unit,
    below: @Composable () -> Unit,
) = Layout(
    contents = listOf(below, tag),
    modifier = modifier.semantics { isTraversalGroup = true },
) { (boxes, tags), space ->
    val box = boxes.single().measure(space)
    // As wide as the words below it, so a long name never reaches the corners.
    val name = tags.single().measure(Constraints(maxWidth = box.width.without(2 * Space.space3.roundToPx())))
    layout(box.width, box.height) {
        box.placeRelative(0, 0)
        name.placeRelative((box.width - name.width) / 2, -name.height / 2)
    }
}

/**
 * Says who has written a message that comes from somewhere else: a sign, a name, and the project that it belongs to. A
 * tap opens the chat of whoever wrote it.
 */
@Composable
internal fun SenderTag(sender: NockerlMessageSender) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val isReached by touches.collectIsFocusedAsState()
    val small =
        MaterialTheme.typography.bodySmall
            .copy(lineHeight = 18.sp)
            .withFullLines()
    Box(modifier = if (isReached) Modifier.ringAround(colors.accentPrimary) else Modifier) {
        Row(
            modifier =
                Modifier
                    // The message says the same, and so does the button.
                    .clearAndSetSemantics {}
                    .clip(CircleShape)
                    .background(colors.chromeSurface)
                    .indication(touches, LocalIndication.current)
                    .border(1.dp, colors.accentWarm.copy(alpha = WARM), CircleShape)
                    .heightIn(min = tagHeight())
                    .padding(start = if (sender.icon == null) Space.space3 else 9.dp, end = Space.space3),
            horizontalArrangement = Arrangement.spacedBy(7.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            sender.icon?.invoke()
            Text(
                text = sender.name,
                style = small,
                fontWeight = FontWeight.Normal,
                color = colors.onOtherCard,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (sender.of != null) {
                Text(
                    text = sender.of,
                    // It gives way before the name does.
                    modifier = Modifier.weight(1f, fill = false),
                    style = small,
                    fontWeight = FontWeight.Light,
                    color = colors.warmWords(),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        val onOpen = sender.onOpen
        if (onOpen != null) {
            Box(
                modifier =
                    Modifier
                        .matchParentSize()
                        .forAFinger()
                        .semantics {
                            contentDescription = "Open the chat of ${sender.said}"
                            traversalIndex = 1f
                        }.clickable(
                            interactionSource = touches,
                            indication = null,
                            role = Role.Button,
                            onClick = onOpen,
                        ),
            )
        }
    }
}

/** A tag is 24dp high, and grows with its letters. */
@Composable
internal fun tagHeight(): Dp = Space.space6.grownWith(12.sp)

/** What says little in a warm message: the project, and "Show all". */
internal fun NockerlColors.warmWords(): Color = accentWarm.copy(alpha = WARM).compositeOver(onOtherCard)

/**
 * It takes 48dp. Below the tag the words of the message begin, so it reaches further up. It never makes the tag larger, also
 * when somebody asks beforehand how high it will be.
 */
private fun Modifier.forAFinger(): Modifier =
    layout { measurable, tag ->
        if (!tag.hasBoundedWidth || !tag.hasBoundedHeight) return@layout layout(tag.minWidth, tag.minHeight) {}
        val (beside, above, below) = listOf(Space.space2, Space.space4, Space.space2).map { it.roundToPx() }
        val area = measurable.measure(Constraints.fixed(tag.maxWidth + 2 * beside, tag.maxHeight + above + below))
        layout(tag.maxWidth, tag.maxHeight) { area.place(-beside, -above) }
    }

/** As around every control that the keyboard has reached. */
private fun Modifier.ringAround(color: Color): Modifier =
    drawBehind {
        val thick = 2.dp.toPx()
        val around = Rect(Offset.Zero, size).inflate(2.dp.toPx() + thick / 2)
        drawRoundRect(color, around.topLeft, around.size, CornerRadius(around.height / 2), style = Stroke(thick))
    }

/** So much of the warm accent is in the edge of the tag, and in the words that say little. */
private const val WARM = 0.62f
