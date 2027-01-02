package com.dizyx.nockerl.design.components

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
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlSize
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

    /** From somewhere else, such as another chat or a script. In the middle, in a warm color, and with the name of the sender. */
    OTHER("Message from somewhere else"),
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

    /** Whether there is none before it in the run. */
    internal val isFirst: Boolean get() = this == ALONE || this == FIRST

    /** What a message leaves free above it: 8dp to the one before it in the run, and 16dp to anything else. */
    internal val spaceAbove: Dp
        get() = if (isFirst) Space.space4 else Space.space2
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
 * One **message**, and the line below it.
 *
 * What the user wrote ends at the right and is only as wide as its words. A reply begins at the left
 * and always has the same width, from its first word on, so nothing moves while it is being written.
 * Neither of them reaches the other side, however long it is, so one always sees where a message comes
 * from. It is `NockerlSize.chatBubbleMax` wide at most, and a chat needs `NockerlSize.chatColumnMax`
 * for that.
 *
 * **Whatever comes from somewhere else,** such as another chat or a script, stands in the middle and reaches neither
 * side. Its [sender] stands in its upper edge, and a tap on that opens the chat of whoever it was. One sees three lines of
 * it, and a button that shows the rest. The third line ends with three dots when its text is a [NockerlProseText]. Any
 * other text fades out there.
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
 * @param fromLabel what a screen reader says before the message, for example the name of the agent. For
 *   [NockerlMessageFrom.OTHER] it is "Message from" and the name of the [sender].
 * @param position where the message stands in a run. It decides the corners and the space above.
 * @param status how it is doing, as a sign and a word below the message. `null` shows nothing.
 * @param statusText other words for [status] or [waits], like "Not sent: no connection". For [waits], they stand in the
 *   place of all of it, also of [waitsReason].
 * @param meta what else there is to say, ready to read: the time, the model, how long it took.
 * @param onCopy shows a copy button at the start of the line. The caller writes to the clipboard.
 * @param actions what can be done about the message, at the end of the line.
 * @param selected draws a thin cyan line around the bubble.
 * @param bubbleModifier for the bubble alone, like a long press that opens a menu.
 * @param media photos and the like, above the text.
 * @param waits for a message that was sent while a reply is still being written: when it will be read. It
 *   stands in the place of [status], and the bubble is a little paler as long as that. Not for a reply.
 * @param onWaitsChange shows the other two ways as buttons, and is called with the one that somebody taps on. A tap
 *   counts half a second after the last change, so a quick second one does not take a choice back.
 * @param sender only for [NockerlMessageFrom.OTHER]: who has written it. In a run, it stands above the first message.
 * @param waitsReason why it can't be read earlier, in a few words that begin small, like "subagents still work". They
 *   stand behind the word of [waits]: "Next step: subagents still work". With [NockerlWaits.NOW] they don't.
 * @param waitsUntil for one that waits for something else than a reply, together with [waits]: until when, ready to read,
 *   like "Sunday, 11 PM". The words are "Waits until Sunday, 11 PM" then, and the only other way is [NockerlWaits.NOW].
 * @param onTakeBack shows "Take back" behind the other ways, as long as nobody has read it. The app takes the message out
 *   of the chat then, and puts its words into the message box again.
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
    sender: NockerlMessageSender? = null,
    waitsReason: String? = null,
    waitsUntil: String? = null,
    onTakeBack: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    val isReply = from == NockerlMessageFrom.AGENT
    val fromOther = from == NockerlMessageFrom.OTHER
    val tag = sender?.takeIf { fromOther && position.isFirst }
    val said = if (fromOther && sender != null && fromLabel == from.label) "Message from ${sender.said}" else fromLabel
    val waiting = waits?.takeUnless { isReply }?.let { Waiting(it, waitsUntil, waitsReason, onWaitsChange, onTakeBack) }
    val isOnItsWay = waiting != null || status == NockerlMessageStatus.SENDING
    val asks = status == NockerlMessageStatus.NEEDS_ANSWER
    val isWorking = asks || status == NockerlMessageStatus.WORKING
    val focus = remember { MessageFocus() }
    if (!isReply) focus.StaysHere(waiting?.hasButtons == true)
    val shape = bubbleShape(from, position)
    val isNews = isNews(status, status.isWorthHearing)
    val first = remember { FirstWord() }
    SideEffect { first.asks = asks }
    val most = Modifier.atMostWide(NockerlSize.chatBubbleMax, share = WIDEST)
    val width =
        when (from) {
            NockerlMessageFrom.USER -> most
            // A short one is as wide as a long one, so the width never changes from one to the next.
            NockerlMessageFrom.AGENT -> most.fillMaxWidth().notWithoutHeight()
            NockerlMessageFrom.OTHER -> Modifier.atMostWide(OTHER_MOST, share = 1 - 2 * (1 - WIDEST)).fillMaxWidth()
        }
    // The tag lies on the edge, so half of it is above the bubble and half of it inside.
    val halfTag = if (tag == null) 0.dp else tagHeight() / 2
    val spaceAbove = position.spaceAbove + (halfTag - Space.space05).coerceAtLeast(0.dp)
    // The tag gets paler together with the bubble, or one would see the edge through it.
    val around =
        width
            .then(bubbleRing(selected, isReached = focus.isAtMessage, shape))
            .then(if (isReply) Modifier else Modifier.palerWhile(isOnItsWay, above = halfTag))

    Column(
        modifier =
            modifier
                .fillMaxWidth()
                .padding(top = spaceAbove)
                .wrapContentWidth(from.side)
                // What stands below the bubble may reach the other side, so that it needs only one row on a phone, too.
                .atMostWide(NockerlSize.chatColumnMax),
        horizontalAlignment = from.side,
        verticalArrangement = Arrangement.spacedBy(Space.space1),
    ) {
        val bubble = @Composable { modifier: Modifier ->
            OnGround(
                first = first.takeIf { isReply },
                modifier =
                    modifier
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
                            (if (isReply) Modifier else focus.atMessage).semantics {
                                contentDescription = said
                                if (selected) this.selected = true
                            },
                    )
                },
            ) {
                val words = MaterialTheme.typography.bodyMedium.withFullLines()
                val userBubble = remember(from) { if (from == NockerlMessageFrom.USER) UserBubbleWidth() else null }
                CompositionLocalProvider(
                    LocalContentColor provides from.ink(colors),
                    LocalTextStyle provides words,
                    LocalInMessage provides true,
                    LocalUserBubbleWidth provides userBubble,
                    LocalNockerlOnTriangles provides false,
                ) {
                    Column(
                        // The smallest one is as high as one with a single line of text.
                        modifier =
                            Modifier
                                .padding(Space.space3)
                                .padding(top = (halfTag - Space.space05 - Space.space1).coerceAtLeast(0.dp))
                                .then(
                                    if (userBubble != null) {
                                        Modifier.layout { measurable, constraints ->
                                            val measured = measurable.measure(constraints)
                                            userBubble.width = measured.width
                                            layout(measured.width, measured.height) { measured.placeRelative(0, 0) }
                                        }
                                    } else {
                                        Modifier
                                    },
                                ).heightIn(min = words.lineInDp())
                                .then(if (isReply) Modifier.looksFor(first, isWorking) else Modifier),
                        verticalArrangement = Arrangement.spacedBy(PARTS_GAP),
                    ) {
                        media?.invoke(this)
                        if (fromOther) {
                            MessageNote(line = words.lineInDp(), about = sender?.name) {
                                Column(verticalArrangement = Arrangement.spacedBy(PARTS_GAP), content = content)
                            }
                        } else {
                            content()
                        }
                    }
                }
            }
        }
        when {
            isReply -> WithFirstLine(first, position.spaceAbove) { bubble(around) }
            tag != null -> UnderTag(around, tag = { SenderTag(tag) }) { bubble(Modifier) }
            else -> bubble(around)
        }
        val hasWord = waiting != null || status != null
        if (hasWord || meta.isNotEmpty() || onCopy != null || actions.isNotEmpty()) {
            NockerlMessageLine(
                side = from.side,
                status = status,
                isNews = isNews,
                statusText = statusText,
                waiting = waiting,
                focus = focus,
                meta = meta,
                onCopy = onCopy,
                actions = actions,
                modifier = if (first.isThere) Modifier.graphicsLayer { alpha = first.words.toFloat() } else Modifier,
            )
        }
    }
}

/** Between two parts of a message, like a text and a tool card. */
private val PARTS_GAP = 10.dp

/** So much of the chat a message takes at most. The rest is free at the side of the other one. */
private const val WIDEST = 0.92f

/** What comes from somewhere else leaves the same free at both sides. */
private val OTHER_MOST = NockerlSize.chatBubbleMax * 2 - NockerlSize.chatColumnMax
