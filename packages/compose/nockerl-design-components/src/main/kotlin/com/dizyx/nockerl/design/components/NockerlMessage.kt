package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.shape.CornerSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.ColorMatrix
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlSize
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface

/** Who wrote a [NockerlMessage]: its side, its color and where its small corners are. */
enum class NockerlMessageFrom(
    /** What a screen reader says before the message, because side and color are no words. */
    val label: String,
) {
    /** On the right, in cyan, and only as wide as the words. */
    USER("You"),

    /** On the left, in gray, and always equally wide. */
    AGENT("Reply"),
}

/** Where a [NockerlMessage] stands in a run, which is several in a row from the same side. */
enum class NockerlMessagePosition {
    /** Not in a run. */
    ALONE,

    /** The next message is from the same side. */
    FIRST,

    /** The one before and the next one are from the same side. */
    MIDDLE,

    /** The one before is from the same side. */
    LAST,
    ;

    /** What a message leaves free above it: 8dp to the one before it in the run, and 16dp to anything else. */
    internal val spaceAbove: Dp
        get() = if (this == MIDDLE || this == LAST) Space.space2 else Space.space4
}

/** How a [NockerlMessage] is doing. The first four are for the user, the last four for the agent. */
enum class NockerlMessageStatus(
    /** The word for it, below the message. */
    val label: String,
) {
    /** On its way. The bubble is a little paler until it has arrived. */
    SENDING("Sending"),

    /** Arrived. */
    SENT("Sent"),

    /** Nobody knows whether it arrived. */
    UNSURE("May not have sent"),

    /** Did not arrive. */
    NOT_SENT("Not sent"),

    /** The reply is still being written. */
    WORKING("Working"),

    /** The reply waits for somebody, and goes on after the answer. */
    NEEDS_ANSWER("Waits for you"),

    /** Somebody stopped the reply. */
    STOPPED("Stopped"),

    /** The reply broke off. */
    FAILED("Reply failed"),
}

/**
 * Something that can be done, like "Retry" about a [NockerlMessage], or "Refresh" about the steps of a
 * [NockerlSubagentCard]. It stands below that.
 */
data class NockerlMessageAction(
    /** The word for it. */
    val label: String,
    /** The sign in front of the word. */
    val icon: ImageVector? = null,
    /** Whether it can be used right now. When it can't, it is pale. */
    val enabled: Boolean = true,
    /** What a tap does. */
    val onClick: () -> Unit,
)

/**
 * One **message**, from the user or from the agent, and the line below it.
 *
 * What the user wrote ends at the right and is only as wide as its words. A reply begins at the left
 * and always has the same width, from its first word on, so nothing moves while it is being written.
 * Neither of them reaches the other side, however long it is, so one always sees where a message comes
 * from. It is `NockerlSize.chatBubbleMax` wide at most, and a chat needs `NockerlSize.chatColumnMax`
 * for that.
 *
 * **Until that word comes,** a reply with [NockerlMessageStatus.WORKING] has no empty box: a thin cyan line stands in
 * its place, and a small peak wanders along it. With [NockerlMessageStatus.NEEDS_ANSWER] the line stays, and the peak
 * stands still. With the first word, the line becomes the upper edge of the box, which opens down from it. The
 * message finds out by itself whether there is anything in it. So until then, nothing belongs into it, no placeholder
 * and no empty box. A reply that ends without a single word has no box either.
 *
 * Everything about a message stands **below the bubble and never in it:** whether it arrived, when,
 * by which model, and what can be done about it. So the words always stay. The line is one row, and
 * breaks where there is no room for that.
 *
 * **Every message brings its space along:** 16dp above it, or 8dp inside a run. Put it into a list
 * that leaves nothing free between its items.
 *
 * When [status] changes to [NockerlMessageStatus.UNSURE], [NockerlMessageStatus.NOT_SENT],
 * [NockerlMessageStatus.NEEDS_ANSWER], [NockerlMessageStatus.STOPPED] or [NockerlMessageStatus.FAILED], a screen reader
 * says so once.
 *
 * @param from who wrote it.
 * @param modifier outer modifier, for the whole row.
 * @param fromLabel what a screen reader says before the message, for example the name of the agent.
 * @param position where the message stands in a run. It decides the corners and the space above.
 * @param status how it is doing, as a sign and a word below the message. `null` shows nothing.
 * @param statusText other words for [status] or [waits], like "Not sent: no connection". For [waits], they can say why
 *   "Now" is not possible.
 * @param meta what else there is to say, ready to read: the time, the model, how long it took.
 * @param onCopy shows a copy button at the start of the line. The caller writes to the clipboard.
 * @param actions what can be done about the message, at the end of the line.
 * @param selected draws a thin cyan line around the bubble.
 * @param bubbleModifier for the bubble alone, like a long press that opens a menu.
 * @param media photos and the like, above the text.
 * @param waits for a message of the user that was sent while a reply is still being written: when it will be read. It
 *   stands in the place of [status], and the bubble is a little paler as long as that.
 * @param onWaitsChange shows the other two ways as buttons, and is called with the one that somebody taps on. A tap
 *   counts half a second after the last change, so a quick second one does not take a choice back.
 * @param content the message itself. Its parts stand below each other, with 10dp between them.
 */
@Composable
fun NockerlMessage(
    from: NockerlMessageFrom,
    modifier: Modifier = Modifier,
    fromLabel: String = from.label,
    position: NockerlMessagePosition = NockerlMessagePosition.ALONE,
    status: NockerlMessageStatus? = null,
    statusText: String? = null,
    meta: List<String> = emptyList(),
    onCopy: (() -> Unit)? = null,
    actions: List<NockerlMessageAction> = emptyList(),
    selected: Boolean = false,
    bubbleModifier: Modifier = Modifier,
    media: (@Composable ColumnScope.() -> Unit)? = null,
    waits: NockerlWaits? = null,
    onWaitsChange: ((NockerlWaits) -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    val fromUser = from == NockerlMessageFrom.USER
    val waitsNow = waits.takeIf { fromUser }
    val isOnItsWay = waitsNow != null || status == NockerlMessageStatus.SENDING
    val asks = status == NockerlMessageStatus.NEEDS_ANSWER
    val isWorking = asks || status == NockerlMessageStatus.WORKING
    val focus = remember { MessageFocus() }
    if (fromUser) focus.StaysHere(waitsNow != null && waitsNow != NockerlWaits.NOW && onWaitsChange != null)
    val side = if (fromUser) Alignment.End else Alignment.Start
    val shape = bubbleShape(from, position)
    val isNews = isNews(status, status.isWorthHearing)
    val first = remember { FirstWord() }
    SideEffect { first.asks = asks }
    val most = Modifier.atMostWide(NockerlSize.chatBubbleMax, share = WIDEST)
    // A short reply is as wide as a long one, so the width never changes from one to the next.
    val width = if (fromUser) most else most.fillMaxWidth().notWithoutHeight()

    Column(
        modifier =
            modifier
                .fillMaxWidth()
                .padding(top = position.spaceAbove)
                .wrapContentWidth(side)
                // What stands below the bubble may reach the other side, so that it needs only one row on a phone, too.
                .atMostWide(NockerlSize.chatColumnMax),
        horizontalAlignment = side,
        verticalArrangement = Arrangement.spacedBy(Space.space1),
    ) {
        val bubble = @Composable {
            OnGround(
                first = first.takeUnless { fromUser },
                modifier =
                    width
                        .then(ring(selected, isReached = focus.isAtMessage, shape))
                        .then(if (fromUser) Modifier.palerWhile(isOnItsWay) else Modifier)
                        .nockerlHardShadow(elevation = NockerlElevation.Level2, shape = shape)
                        .cutTo(shape)
                        .then(bubbleModifier)
                        .background(brush = bubbleFill(from, colors), shape = shape)
                        .border(width = 1.dp, color = bubbleEdge(from, colors), shape = shape)
                        .nockerlLitSurface(shape = RectangleShape)
                        .then(if (first.isThere) Modifier.curtain(first, colors.cardAlt) else Modifier),
                // Behind the message and as large as the bubble, so that a screen reader stops here
                // first and says who wrote it.
                ground = {
                    Box(
                        modifier =
                            (if (fromUser) focus.atMessage else Modifier).semantics {
                                contentDescription = fromLabel
                                if (selected) this.selected = true
                            },
                    )
                },
            ) {
                val words = MaterialTheme.typography.bodyMedium.withFullLines()
                CompositionLocalProvider(
                    LocalContentColor provides if (fromUser) colors.onUserCard else colors.onCardAlt,
                    LocalTextStyle provides words,
                    LocalInMessage provides true,
                ) {
                    Column(
                        // The smallest one is as high as one with a single line of text.
                        modifier =
                            Modifier
                                .padding(Space.space3)
                                .heightIn(min = words.lineInDp())
                                .then(if (fromUser) Modifier else Modifier.looksFor(first, isWorking)),
                        verticalArrangement = Arrangement.spacedBy(PARTS_GAP),
                    ) {
                        media?.invoke(this)
                        content()
                    }
                }
            }
        }
        if (fromUser) bubble() else WithFirstLine(first, position.spaceAbove, bubble)
        val hasWord = waitsNow != null || status != null
        if (hasWord || meta.isNotEmpty() || onCopy != null || actions.isNotEmpty()) {
            NockerlMessageLine(
                side = side,
                status = status,
                isNews = isNews,
                statusText = statusText,
                waits = waitsNow,
                onWaitsChange = onWaitsChange,
                focus = focus,
                meta = meta,
                onCopy = onCopy,
                actions = actions,
                modifier = if (first.isThere) Modifier.graphicsLayer { alpha = first.words.toFloat() } else Modifier,
            )
        }
    }
}

/**
 * What is behind the [content] is as large as it. `matchParentSize` would do the same, but Compose can't
 * hand on a height of more than 262,142 pixels. An app with 5,000 lines of code in a message would crash.
 */
@Composable
private fun OnGround(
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
private fun bubbleShape(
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
    }
}

private fun bubbleFill(
    from: NockerlMessageFrom,
    colors: NockerlColors,
): Brush =
    when (from) {
        NockerlMessageFrom.USER -> Brush.verticalGradient(listOf(colors.userCard2, colors.userCard))
        NockerlMessageFrom.AGENT -> SolidColor(colors.cardAlt)
    }

private fun bubbleEdge(
    from: NockerlMessageFrom,
    colors: NockerlColors,
): Color =
    when (from) {
        // A little darker than the lower end of the fill. The two are mixed in sRGB, as on the web.
        NockerlMessageFrom.USER -> colors.userCard.copy(alpha = USER_EDGE_MIX).compositeOver(colors.shadowTint)
        NockerlMessageFrom.AGENT -> colors.altHairline
    }

/** The thin cyan line around a chosen message, or a stronger one around a message that the keyboard has reached. */
@Composable
private fun ring(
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
 */
@Composable
private fun Modifier.palerWhile(sending: Boolean): Modifier {
    val pale by animateFloatAsState(
        targetValue = if (sending) 1f else 0f,
        animationSpec = tween(NockerlMotionDuration.fastMs),
        label = "nockerlMessagePaler",
    )
    return layout { measurable, constraints ->
        val bubble = measurable.measure(constraints)
        layout(bubble.width, bubble.height - SHADOW_ROOM.roundToPx()) {
            bubble.placeWithLayer(0, 0) {
                alpha = 1f - (1f - SENDING_ALPHA) * pale
                colorFilter = if (pale > 0f) darker(1f - (1f - SENDING_BRIGHTNESS) * pale) else null
            }
        }
    }.padding(bottom = SHADOW_ROOM)
}

private fun darker(brightness: Float): ColorFilter =
    ColorFilter.colorMatrix(ColorMatrix().apply { setToScale(brightness, brightness, brightness, 1f) })

/** Between two parts of a message, like a text and a tool card. */
private val PARTS_GAP = 10.dp

/** So much of the chat a message takes at most. The rest is free at the side of the other one. */
private const val WIDEST = 0.92f

/** As around every control that the keyboard has reached. */
private val KEYS_RING = 2.dp

/** Holds the hard shadow of a bubble, which falls 1.5dp. */
private val SHADOW_ROOM = 2.dp

/** How much of the lower end of its fill is in the edge of a user's bubble. The rest is shadow. */
private const val USER_EDGE_MIX = 0.72f

private const val SENDING_ALPHA = 0.82f
private const val SENDING_BRIGHTNESS = 0.92f
