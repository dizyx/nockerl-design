package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.isSpecified
import androidx.compose.ui.graphics.takeOrElse
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/**
 * Some words with an arrow, above or below what they open: "Show the whole result". What shows a touch reaches a little
 * further than the words. A finger that comes close to them is enough, as for everything small on Android, unless it is
 * on something else, like a link in the line above. None of it takes any room, apart from [AROUND] above them.
 *
 * @param said what a screen reader says instead of the [words].
 * @param isOpen `null` for words that lead somewhere else. They have no arrow.
 * @param button for what feels the touch, for example to bring the keyboard there.
 * @param ink a color of its own, for the words and the arrow. The words are a little stronger then.
 * @param isLarge for one below a text of 16: its words are 14, and as gray as its arrow.
 */
@Composable
internal fun MoreButton(
    words: String,
    said: String,
    isOpen: Boolean?,
    button: Modifier = Modifier,
    ink: Color = Color.Unspecified,
    isLarge: Boolean = false,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val style =
        if (isLarge) {
            inboxSmall()
        } else {
            MaterialTheme.typography.bodySmall
                .copy(lineHeight = MORE_LINE)
                .withFullLines()
        }
    val arrow = if (isLarge) Modifier.size(16.dp.grownWith(14.sp)) else Modifier.size(14.dp.grownWith(12.sp))
    val touches = remember { MutableInteractionSource() }
    val turn by animateFloatAsState(
        targetValue = if (isOpen == true) 180f else 0f,
        animationSpec = tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
        label = "nockerlMoreArrow",
    )
    Box(modifier = Modifier.padding(top = AROUND)) {
        Row(
            modifier = Modifier.clearAndSetSemantics {},
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = words,
                style = style,
                fontWeight = if (ink.isSpecified) FontWeight.Normal else null,
                color = ink.takeOrElse { if (isLarge) colors.onCardMuted else colors.onCard },
            )
            if (isOpen != null) {
                Icon(
                    imageVector = if (isLarge) ThinChevronSign else ChevronSign,
                    contentDescription = null,
                    modifier = arrow.rotate(turn),
                    tint = ink.takeOrElse { colors.onCardMuted },
                )
            }
        }
        Box(
            modifier =
                Modifier
                    .matchParentSize()
                    .beyond(AROUND)
                    .clip(RoundedCornerShape(Radius.small))
                    .indication(touches, LocalIndication.current),
        )
        Box(
            modifier =
                button
                    .matchParentSize()
                    .semantics {
                        contentDescription = said
                        if (isOpen != null) stateDescription = if (isOpen) "Expanded" else "Collapsed"
                    }.clickable(interactionSource = touches, indication = null, role = Role.Button, onClick = onClick),
        )
    }
}

/**
 * Makes words a button: it lies over them, and what shows a touch reaches a little further than they do. That takes no
 * room.
 *
 * @param said the words. A screen reader does not know what is below a button, so it hears them from this one.
 * @param does what a tap does, for a screen reader.
 */
@Composable
internal fun WordsButton(
    said: String,
    isOpen: Boolean,
    modifier: Modifier = Modifier,
    does: String? = null,
    onClick: () -> Unit,
) {
    val touches = remember { MutableInteractionSource() }
    Box(
        modifier =
            modifier
                .semantics {
                    contentDescription = said
                    stateDescription = if (isOpen) "Expanded" else "Collapsed"
                }.clickable(touches, indication = null, onClickLabel = does, role = Role.Button, onClick = onClick)
                .beyond(Space.space1, aboveAndBelow = 0.dp)
                .clip(RoundedCornerShape(Space.space1))
                .indication(touches, LocalIndication.current),
    )
}

/** Free above the words, and so much further reaches what shows a touch. */
internal val AROUND = 4.dp

private val MORE_LINE = 18.sp

/** So far a finger that hits it on 48 dp reaches over the words above. */
@Composable
internal fun moreButtonReach(): Dp = 24.dp - AROUND - with(LocalDensity.current) { MORE_LINE.toDp() } / 2
