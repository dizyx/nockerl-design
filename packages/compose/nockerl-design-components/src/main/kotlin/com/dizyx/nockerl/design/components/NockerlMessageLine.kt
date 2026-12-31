package com.dizyx.nockerl.design.components

import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.softInk

/**
 * The line below a [NockerlMessage]: copy, how the message is doing, what else there is to say
 * about it, and what can be done. It is 20dp high and takes no more room for a finger. What a
 * finger can hit is 48dp by 48dp all the same, and lies over the empty edge of the bubble and
 * over the space below.
 */
@Composable
internal fun NockerlMessageLine(
    side: Alignment.Horizontal,
    status: NockerlMessageStatus?,
    isNews: Boolean,
    statusText: String?,
    waits: NockerlWaits?,
    waitsReason: String?,
    onWaitsChange: ((NockerlWaits) -> Unit)?,
    focus: MessageFocus,
    meta: List<String>,
    onCopy: (() -> Unit)?,
    actions: List<NockerlMessageAction>,
    modifier: Modifier,
) {
    Row(
        // A group, because what a finger can hit reaches over the bubble. Without it, a screen reader
        // would read the actions before the message.
        modifier = modifier.padding(horizontal = Space.space2).semantics { isTraversalGroup = true },
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (onCopy != null) {
            NockerlCopyButton(
                onCopy = onCopy,
                modifier = Modifier.size(width = SIGN.grown(), height = LINE.grown() + LINE_ROOM * 2),
                size = 28.dp,
                copyContentDescription = "Copy message",
                iconSize = SIGN.grown(),
            )
        }
        val hasWord = waits != null || status != null
        if (hasWord || meta.isNotEmpty() || actions.isNotEmpty()) {
            val rows = remember(side) { LineRows(side) }
            InRows(rows.things) {
                if (hasWord || meta.isNotEmpty()) {
                    // One stop for a screen reader: "Sent, 10:25 AM".
                    InRows(rows.words, Modifier.semantics(mergeDescendants = true) {}) {
                        when {
                            waits != null -> WaitsWord(waits, waitsReason, text = statusText)
                            status != null -> StatusWord(status, isNews, text = statusText ?: status.label)
                        }
                        if (meta.isNotEmpty()) MetaText(meta.joinToString(" · "))
                    }
                }
                if (waits != null && onWaitsChange != null) OtherWays(waits, onWaitsChange, rows.things, focus)
                for (action in actions) ActionWord(action)
            }
        }
    }
}

/** How what stands in the line breaks into rows, on the side of the one who wrote the message. */
private class LineRows(
    side: Alignment.Horizontal,
) {
    /** What belongs together, like a word with a time, or one button. */
    val things = RowsLayout(gap = Space.space4, betweenRows = BETWEEN_LINES, side, fills = false)

    /** A word, and what else there is to say. */
    val words = RowsLayout(gap = 6.dp, betweenRows = 0.dp, side, fills = false)
}

/** The sign and the word for [status]. Both are half its tone and half the ink of the page. */
@Composable
private fun StatusWord(
    status: NockerlMessageStatus,
    isNews: Boolean,
    text: String,
) {
    val colors = LocalNockerlColors.current
    val tone = status.tone(colors)
    // It has arrived, so it is as quiet as the time beside it.
    val ink = if (status == NockerlMessageStatus.SENT) tone else colors.softInk(tone, on = colors.onCanvas)
    Row(
        modifier = Modifier.padding(vertical = LINE_ROOM),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        // As high as one line, so that the sign stays beside the first one when the words break.
        Box(modifier = Modifier.height(LINE.grown()), contentAlignment = Alignment.Center) {
            val sign = status.sign
            if (status == NockerlMessageStatus.WORKING) {
                RunningSign(SIGN.grown())
            } else if (sign == null) {
                // It pulses until the message has arrived.
                NockerlStatusDot(tone, contentDescription = null, size = STATUS_DOT.grown(), pulse = true)
            } else {
                // The hand is what somebody has to find, so it has all of its yellow.
                LineSign(sign, if (status == NockerlMessageStatus.NEEDS_ANSWER) tone else ink)
            }
        }
        Text(
            text = text,
            modifier = Modifier.semantics { if (isNews) liveRegion = LiveRegionMode.Polite },
            style = LineStyle,
            fontWeight = NockerlLabelWeight,
            color = ink,
        )
    }
}

@Composable
private fun MetaText(text: String) {
    Text(
        text = text,
        modifier = Modifier.padding(vertical = LINE_ROOM),
        style = LineStyle,
        color = LocalNockerlColors.current.onCanvasMuted,
    )
}

/**
 * One thing that can be done. It takes only the room of its sign and its word.
 *
 * @param said what a screen reader says for it.
 */
@Composable
internal fun ActionWord(
    action: NockerlMessageAction,
    said: String = action.label,
) {
    val colors = LocalNockerlColors.current
    val ink = if (action.enabled) colors.onCanvas else colors.onCanvas.copy(alpha = DISABLED_ALPHA)
    val touches = remember { MutableInteractionSource() }
    var isBelowOthers by remember { mutableStateOf(false) }
    Box(modifier = Modifier.onPlaced { isBelowOthers = it.positionInParent().y > 0f }) {
        Row(
            modifier = Modifier.padding(vertical = LINE_ROOM).clearAndSetSemantics {},
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            if (action.icon != null) {
                Box(modifier = Modifier.height(LINE.grown()), contentAlignment = Alignment.Center) {
                    LineSign(action.icon, ink)
                }
            }
            Text(text = action.label, style = LineStyle, fontWeight = FontWeight.Normal, color = ink)
        }
        // What shows a touch is a little larger than the words, and what feels it is larger still.
        Box(
            modifier =
                Modifier
                    .matchParentSize()
                    .beyond(Space.space2)
                    .clip(NockerlControlShape)
                    .indication(touches, LocalIndication.current),
        )
        Box(
            modifier =
                Modifier
                    .matchParentSize()
                    .forAFinger(isBelowOthers)
                    .semantics { text = AnnotatedString(said) }
                    .clickable(
                        interactionSource = touches,
                        indication = null,
                        enabled = action.enabled,
                        role = Role.Button,
                        onClick = action.onClick,
                    ),
        )
    }
}

internal val LineStyle: TextStyle
    @Composable get() = MaterialTheme.typography.bodySmall.withFullLines()

@Composable
private fun LineSign(
    sign: ImageVector,
    color: Color,
) {
    // The word beside it says the same.
    Icon(imageVector = sign, contentDescription = null, modifier = Modifier.size(SIGN.grown()), tint = color)
}

/**
 * As large as a finger needs it, around the middle of the place it was given. When the line breaks into rows, there are
 * other words above. Then it begins half way to them, so that a finger on one of them never hits what is below it.
 */
private fun Modifier.forAFinger(isBelowOthers: Boolean): Modifier =
    layout { measurable, place ->
        val beside = maxOf(0, FINGER.roundToPx() - place.maxWidth) / 2
        val below = maxOf(0, FINGER.roundToPx() - place.maxHeight) / 2
        val above = if (isBelowOthers) minOf(below, BETWEEN_LINES.roundToPx() / 2) else below
        // When somebody only asks how large it would be, there is no end to the place.
        val larger = measurable.measure(place.offset(2 * beside, above + below))
        layout(larger.width.without(2 * beside), larger.height.without(above + below)) { larger.place(-beside, -above) }
    }

/** Reaches [by] further in every direction than the place it was given. What is around it does not notice. */
internal fun Modifier.beyond(
    by: Dp,
    aboveAndBelow: Dp = by,
): Modifier =
    layout { measurable, place ->
        val (wide, high) = by.roundToPx() to aboveAndBelow.roundToPx()
        // When somebody only asks how large it would be, there is no end to the place.
        val larger = measurable.measure(place.offset(2 * wide, 2 * high))
        layout(larger.width.without(2 * wide), larger.height.without(2 * high)) { larger.place(-wide, -high) }
    }

/**
 * Whether somebody who can't see it should hear about [status] at once: only when it changed to one that
 * [isWorthHearing] while it was on the screen. What was like this already, for example something from
 * yesterday, says it when it is its turn.
 *
 * @param said the words that are read out. When only they change after that, it is no news any more.
 */
@Composable
internal fun isNews(
    status: Any?,
    isWorthHearing: Boolean,
    said: String = "",
): Boolean {
    val wasShown = remember { booleanArrayOf(false) }
    val news = remember(status) { if (wasShown[0] && isWorthHearing) said else null }
    SideEffect { wasShown[0] = true }
    return news == said
}

internal val NockerlMessageStatus?.isWorthHearing: Boolean
    get() =
        when (this) {
            NockerlMessageStatus.UNSURE,
            NockerlMessageStatus.NOT_SENT,
            NockerlMessageStatus.NEEDS_ANSWER,
            NockerlMessageStatus.STOPPED,
            NockerlMessageStatus.FAILED,
            -> true

            else -> false
        }

internal fun NockerlMessageStatus.tone(colors: NockerlColors): Color =
    when (this) {
        NockerlMessageStatus.SENDING, NockerlMessageStatus.SENT, NockerlMessageStatus.STOPPED -> colors.onCanvasMuted
        NockerlMessageStatus.UNSURE, NockerlMessageStatus.NEEDS_ANSWER -> colors.statusWarning
        NockerlMessageStatus.NOT_SENT, NockerlMessageStatus.FAILED -> colors.statusError
        NockerlMessageStatus.WORKING -> colors.accentPrimary
    }

/** The sign for a status, or `null` for the one that is on its way and has a dot, and for the one with the ring. */
internal val NockerlMessageStatus.sign: ImageVector?
    get() =
        when (this) {
            NockerlMessageStatus.SENDING, NockerlMessageStatus.WORKING -> null
            NockerlMessageStatus.SENT -> CheckSign
            NockerlMessageStatus.UNSURE -> TriangleSign
            NockerlMessageStatus.NEEDS_ANSWER -> HandSign
            NockerlMessageStatus.NOT_SENT, NockerlMessageStatus.FAILED -> CrossSign
            NockerlMessageStatus.STOPPED -> SquareSign
        }

@Composable
internal fun Dp.grown(): Dp = grownWith(LETTERS)

private val LETTERS = 12.sp

/** One line of them. */
internal val LINE = 16.dp

/** Free above and below it, so that the whole line is 20dp high. */
internal val LINE_ROOM = 2.dp

private val SIGN = 13.dp

internal val STATUS_DOT = 7.dp

private val BETWEEN_LINES = Space.space2

/** What a finger needs, in both directions. */
private val FINGER = 48.dp
