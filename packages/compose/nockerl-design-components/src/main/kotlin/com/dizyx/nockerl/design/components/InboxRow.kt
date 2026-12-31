package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalMinimumInteractiveComponentSize
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.State
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/** What the rows of an inbox ask it for. It stays the same, so no row is drawn again because of it. */
@Stable
internal interface InboxCalls {
    /** Somebody has pressed the head of a row. */
    fun onToggle(id: String)

    fun onLater(id: String)

    fun onRead(id: String)

    fun onArchive(id: String)

    /** In a row for several messages, somebody has pressed the [line] of [one] of them. */
    fun onToggleEach(
        id: String,
        one: String,
        line: HeldLine,
        opens: Boolean,
    )
}

/** What an inbox can do at all. What it can't has no button. */
@Immutable
internal data class InboxCan(
    val read: Boolean,
    val archive: Boolean,
)

/**
 * One message in the inbox. Closed, it is a sign, a name and a small line. Open, its name is large, and all that is in it
 * stands below.
 *
 * @param words what somebody searches for.
 * @param isFirst there is no line above the first one.
 * @param news how many times something new has come into it. Each time a light behind it fades.
 */
@Composable
internal fun InboxRow(
    entry: NockerlInboxEntry,
    words: List<String>,
    isOpen: Boolean,
    isFirst: Boolean,
    news: Int,
    can: InboxCan,
    calls: InboxCalls,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val part = animateFloatAsState(if (isOpen) 1f else 0f, UNFOLDS, label = "nockerlInboxRow")
    val isSeen by remember { derivedStateOf { part.value > 0f } }
    val touches = remember { MutableInteractionSource() }
    val isPressed by touches.collectIsPressedAsState()
    val isTouched = isPressed && !isOpen
    val touch = animateFloatAsState(if (isTouched) 1f else 0f, ROW_FEELS, label = "nockerlInboxTouch")
    val light = rememberNews(news)
    Layout(
        contents =
            listOf(
                {
                    Spacer(
                        Modifier.drawBehind {
                            val shown = maxOf(touch.value, light.value)
                            val round = CornerRadius(Radius.control.toPx())
                            if (shown > 0f) {
                                drawRoundRect(colors.onCard, cornerRadius = round, alpha = ROW_LIGHT * shown)
                            }
                        },
                    )
                },
                {
                    InboxRowHead(
                        // What one sees only in an open row can be made anew each time that the app draws.
                        entry = if (isOpen || isSeen) entry else entry.closed(),
                        words = words,
                        isOpen = isOpen,
                        part = part,
                        modifier =
                            Modifier.clickable(touches, indication = null, role = Role.Button) {
                                calls.onToggle(entry.id)
                            },
                    )
                },
                {
                    if (isOpen || isSeen) {
                        val quiet = if (isOpen) Modifier else Modifier.clearAndSetSemantics {}
                        InboxRowInside(entry, can, calls, modifier = quiet)
                    }
                },
            ),
        modifier =
            modifier
                .graphicsLayer {
                    scaleX = 1f - ROW_SHRINKS * touch.value
                    scaleY = scaleX
                }.drawWithContent {
                    if (!isFirst) drawRect(colors.cardHairline, size = Size(size.width, 1.dp.toPx()))
                    val moves = part.value > 0f && part.value < 1f
                    if (moves) clipRect { this@drawWithContent.drawContent() } else drawContent()
                },
        measurePolicy = remember(part) { RowLayout(part) },
    )
}

/** Without what one sees only in an open row, so that a closed one is not drawn again when nothing else is new. */
private fun NockerlInboxEntry.closed(): NockerlInboxEntry = copy(at = "", each = null, action = null, words = null)

/** A light is behind the row, and fades within two seconds. The [news] of the beginning are no news. */
@Composable
private fun rememberNews(news: Int): State<Float> {
    val light = remember { Animatable(0f) }
    val seen = remember { intArrayOf(news) }
    LaunchedEffect(news) {
        if (seen[0] == news) return@LaunchedEffect
        seen[0] = news
        light.snapTo(1f)
        light.animateTo(
            targetValue = 0f,
            animationSpec =
                keyframes {
                    durationMillis = NEWS
                    1f at STAYS using NockerlMotionEasing.standard
                },
        )
    }
    return light.asState()
}

/** The head gets higher as its name grows, and what is in the row unfolds below it. */
private class RowLayout(
    private val part: State<Float>,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (behind, head, inside) = parts
        val line = 1.dp.roundToPx()
        val top = head.single().across(width)
        top.at(0, line)
        val end = line + top.height
        // It begins where the room below the name begins.
        val from = Space.space4.roundToPx()
        val more = inside.singleOrNull()?.across(width)
        more?.at(0, end - from)
        val high = end + (((more?.height ?: from) - from) * part.value).roundToInt()
        val wide = maxOf(top.width, more?.width ?: 0)
        if (top.isReal) behind.single().fill(IntSize(wide, high)).at(0, 0)
        return IntSize(wide, high)
    }
}

/** Everything in an open row below its name. */
@Composable
private fun InboxRowInside(
    entry: NockerlInboxEntry,
    can: InboxCan,
    calls: InboxCalls,
    modifier: Modifier = Modifier,
) = Column(modifier = modifier.padding(end = Space.space3, bottom = Space.space4)) {
    val besideSign = Modifier.padding(start = INBOX_WORDS)
    Becomes(what = entry.each != null) {
        val each = entry.each
        if (each == null) {
            InboxWords(entry.name, entry.words, besideSign.padding(top = Space.space3))
        } else {
            InboxEach(entry.id, entry.name, each, calls, Modifier.padding(start = Space.space3))
        }
    }
    // While the buttons of a question that has been answered fold up, they are still the ones of the question.
    var asked by remember { mutableStateOf(entry) }
    if (entry.hasButtons) asked = entry
    Unfolds(isOpen = entry.hasButtons, besideSign) {
        AsHighAsItLooks {
            InRows(Buttons, modifier = Modifier.padding(top = Space.space4)) {
                asked.action?.takeIf { asked.each == null }?.let { NockerlButton(it.label, it.onClick) }
                if (asked.state == NockerlInboxState.WAITS) {
                    NockerlButton("Later", { calls.onLater(entry.id) }, variant = NockerlButtonVariant.GHOST)
                }
            }
        }
    }
    val canRead = can.read && entry.state == NockerlInboxState.NEW
    val canArchive = can.archive && entry.state != NockerlInboxState.ARCHIVED
    Unfolds(isOpen = entry.state != NockerlInboxState.WAITS && (canRead || canArchive), besideSign) {
        InRows(QuietRow, modifier = Modifier.padding(top = Space.space4)) {
            if (canRead) QuietButton("Mark as read", CheckSign) { calls.onRead(entry.id) }
            if (canArchive) QuietButton("Archive", ArchiveSign) { calls.onArchive(entry.id) }
        }
    }
}

/** Gray words with a sign. A finger hits more than one sees. */
@Composable
private fun QuietButton(
    words: String,
    sign: ImageVector,
    onClick: () -> Unit,
) {
    val ink = LocalNockerlColors.current.onCardMuted
    Row(
        modifier =
            Modifier.hitsAFinger(high = 28.dp).clickable(role = Role.Button, onClick = onClick),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(sign, contentDescription = null, modifier = Modifier.size(17.dp.grownWith(14.sp)), tint = ink)
        Text(words, style = inboxSmall(), color = ink, maxLines = 1)
    }
}

/** A button in it takes only as much room as one sees. A finger that comes close to it still hits it. */
@Composable
internal fun AsHighAsItLooks(content: @Composable () -> Unit) =
    CompositionLocalProvider(LocalMinimumInteractiveComponentSize provides Dp.Unspecified, content = content)

/** It is 48 high for a finger, and takes only so much room. */
internal fun Modifier.hitsAFinger(high: Dp): Modifier =
    layout { measurable, space ->
        val area = measurable.measure(space.copy(minHeight = 48.dp.roundToPx(), maxHeight = Constraints.Infinity))
        val takes = high.roundToPx()
        layout(area.width, takes) { area.place(0, (takes - area.height) / 2) }
    }

private val NockerlInboxEntry.hasButtons: Boolean
    get() = state == NockerlInboxState.WAITS || (action != null && each == null)

private val Buttons = RowsLayout(gap = Space.space2, betweenRows = Space.space2)
private val QuietRow = RowsLayout(gap = Space.space5, betweenRows = 0.dp)

/** What is in a row begins where its name begins. */
internal val INBOX_WORDS = 24.dp + Space.space3 * 2

/** Under a finger, a row gets a very little smaller. */
internal const val ROW_SHRINKS = 0.008f

/** So much of the color of the words is in the light behind a row. */
internal const val ROW_LIGHT = 0.06f
private const val NEWS = 2000
private const val STAYS = 600

/** So soon a row feels a finger. */
internal val ROW_FEELS = tween<Float>(120, easing = NockerlMotionEasing.standard)
