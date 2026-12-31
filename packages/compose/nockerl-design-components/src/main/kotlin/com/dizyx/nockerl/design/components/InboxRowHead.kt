package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.ceil
import kotlin.math.roundToInt

/**
 * The sign, the name and the small line of a message. While it opens, the name gets larger from its upper left corner: the
 * small words and the large ones lie over each other, equally large, and soon one sees only the ones that stay. So no word
 * goes into another line half way.
 *
 * @param part how far it is open.
 */
@Composable
internal fun InboxRowHead(
    entry: NockerlInboxEntry,
    words: List<String>,
    isOpen: Boolean,
    part: State<Float>,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val said = saidOf(entry, isOpen)
    // Closed, an entry comes without the time of an open one, so this is only there with one.
    val isLarge = entry.at.isNotEmpty()
    val ink = if (entry.isQuiet) colors.onCardMuted else colors.onCard
    Layout(
        contents =
            listOf(
                { RowSign(entry) },
                { Name(entry.name, words, inboxName(), ink, Modifier.grows(part, isTheLargeOne = false)) },
                {
                    val fades = Modifier.graphicsLayer { alpha = 1f - seen(part.value) }
                    Below(entry, entry.ago, entry.found, words, fades)
                },
                {
                    if (isLarge) {
                        val style = inboxLargeName()
                        val grows = Modifier.grows(part, isTheLargeOne = true)
                        Name(entry.name, words, style, colors.onCard, grows.onlyItsLines(style.lineInDp()))
                    }
                },
                {
                    if (isLarge) {
                        val fades = Modifier.graphicsLayer { alpha = seen(part.value) }
                        Below(entry, entry.at, found = null, words, fades)
                    }
                },
                {
                    Icon(
                        imageVector = ThinChevronSign,
                        contentDescription = null,
                        modifier =
                            Modifier
                                .graphicsLayer { alpha = 1f - rises(part.value, to = 0.5f) }
                                .size(ARROW.grownWith(LETTERS)),
                        tint = colors.onCardMuted,
                    )
                },
            ),
        modifier =
            modifier.clearAndSetSemantics {
                contentDescription = said
                stateDescription = if (isOpen) "Expanded" else "Collapsed"
            },
        measurePolicy = remember(part) { HeadOfRow(part) },
    )
}

private class HeadOfRow(
    private val part: State<Float>,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (sign, name, below, largeName, largeBelow) = parts
        val arrow = parts.last().single()
        val (side, top, gap) = listOf(Space.space3, Space.space4, 2.dp).map { it.roundToPx() }
        val from = INBOX_WORDS.roundToPx()
        val room = width.without(from + side)
        arrow.fit(room)
        val beside = room.without(arrow.width + side)
        val small = Face(name.single().fit(beside), below.single().fit(beside), begins = 0, gap)
        val large =
            largeName.singleOrNull()?.let { Face(it.fit(room), largeBelow.single().fit(room), begins = -gap, gap) }
        val open = if (large == null) 0f else part.value

        fun between(what: (Face) -> Int): Int = what(small) + ((what(large ?: small) - what(small)) * open).roundToInt()
        for (one in listOfNotNull(small, large)) {
            one.name.at(from, top + between { it.begins })
            one.below.at(from, top + between { it.end })
        }
        sign.single().fit(from - side).at(side, top)
        // As wide as it would like to be, closed and open.
        val wanted = from + side + maxOf(small.width + side + arrow.width, large?.width ?: 0)
        val wide = if (width == ENDLESS) wanted else width
        arrow.at(wide - side - arrow.width, top)
        return IntSize(wide, top + between { it.high } + top)
    }

    /** The words of a row, as they are while it is closed, or while it is open. */
    private class Face(
        val name: Part,
        val below: Part,
        val begins: Int,
        gap: Int,
    ) {
        val end = begins + name.height + gap
        val high = end + below.height
        val width = maxOf(name.width, below.width)
    }
}

/** Both names are equally large at every moment, and only one of them stays. */
private fun Modifier.grows(
    part: State<Float>,
    isTheLargeOne: Boolean,
): Modifier =
    graphicsLayer {
        val now = NAME + (LARGE_NAME - NAME) * part.value
        scaleX = now / if (isTheLargeOne) LARGE_NAME else NAME
        scaleY = scaleX
        transformOrigin = TransformOrigin(0f, 0f)
        alpha = if (isTheLargeOne) seen(part.value) else 1f - seen(part.value)
    }

private fun seen(part: Float): Float = rises(part, to = 0.35f)

/** Slow at both ends: 0 at the beginning, and 1 as soon as [part] has reached [to]. */
private fun rises(
    part: Float,
    to: Float,
): Float = (part / to).coerceIn(0f, 1f).let { it * it * (3 - 2 * it) }

@Composable
private fun Name(
    name: String,
    words: List<String>,
    style: TextStyle,
    ink: Color,
    modifier: Modifier = Modifier,
) = Text(text = marked(name, words), modifier = modifier, style = style, color = ink)

/** Whatever somebody searches for is cyan. */
@Composable
private fun marked(
    text: String,
    words: List<String>,
): AnnotatedString {
    val cyan = LocalNockerlColors.current.accentPrimary
    return remember(text, words, cyan) {
        AnnotatedString(
            text,
            placesOf(text, words).map { AnnotatedString.Range(SpanStyle(cyan), it.first, it.last + 1) },
        )
    }
}

/** Everything below the name: what was found in the text, and the small line. */
@Composable
private fun Below(
    entry: NockerlInboxEntry,
    time: String,
    found: String?,
    words: List<String>,
    modifier: Modifier = Modifier,
) = Column(modifier = modifier) {
    val colors = LocalNockerlColors.current
    val small = inboxSmall()
    if (found != null) {
        Text(
            text = marked(found, words),
            modifier = Modifier.padding(bottom = 2.dp),
            style = small,
            color = colors.onCardMuted,
            overflow = TextOverflow.Ellipsis,
            maxLines = 2,
        )
    }
    InRows(SmallLine) {
        entry.flag?.let { Flag(it) }
        for (text in listOf(entry.outcome, entry.from, time)) {
            if (!text.isNullOrEmpty()) Text(text, style = small, color = colors.onCardMuted)
        }
        entry.fresh?.let { Text(it, style = small, color = colors.accentPrimary) }
    }
}

private val SmallLine = RowsLayout(gap = Space.space3, betweenRows = 0.dp)

/** It keeps its color when somebody has read the message. */
@Composable
private fun Flag(flag: NockerlInboxFlag) {
    val colors = LocalNockerlColors.current
    val ink = if (flag == NockerlInboxFlag.URGENT) colors.onCardError else colors.accentPrimary
    Row(verticalAlignment = Alignment.CenterVertically) {
        Icon(FlagSign, contentDescription = null, modifier = Modifier.size(13.dp.grownWith(14.sp)), tint = ink)
        Text(flag.label, modifier = Modifier.padding(start = Space.space1), style = inboxSmall(), color = ink)
    }
}

/** What happens to a message counts more than what it is about. */
internal enum class InboxSign(
    val sign: ImageVector?,
    val size: Dp,
    val ink: (NockerlColors) -> Color,
) {
    WAITS(ThinHandSign, 22.dp, { it.statusWarning }),
    NEW(null, 8.dp, { it.accentPrimary }),
    FAILED(ThinCrossSign, 20.dp, { it.statusError }),
    FAILED_AND_READ(ThinCrossSign, 20.dp, { it.onCardMuted }),
    TIMER(AlarmSign, 20.dp, { it.onCardMuted }),
    READ(ReadSign, 20.dp, { it.onCardMuted }),
    ARCHIVED(ArchiveSign, 18.dp, { it.onCardMuted }),
    ;

    companion object {
        /** Only one that has failed and a timer keep their sign when they have been read. */
        fun of(entry: NockerlInboxEntry): InboxSign {
            val isRead = entry.state == NockerlInboxState.READ
            return when {
                entry.state == NockerlInboxState.WAITS -> WAITS
                entry.state == NockerlInboxState.ARCHIVED -> ARCHIVED
                entry.kind == NockerlInboxKind.TIMER -> TIMER
                entry.kind == NockerlInboxKind.FAILED -> if (isRead) FAILED_AND_READ else FAILED
                else -> if (isRead) READ else NEW
            }
        }
    }
}

/**
 * A [sign], and the one whose place it takes. That one goes while the new one comes, which begins with nothing. It says so
 * by itself, because an effect would only say it after the first picture.
 */
internal class InboxSignNow(
    val sign: InboxSign,
    val before: InboxSign? = null,
) {
    val part = Animatable(if (before == null) 1f else 0f)
}

/** When it becomes another one, both are there for a moment. It stays beside the first line of the name. */
@Composable
private fun RowSign(entry: NockerlInboxEntry) {
    val sign = InboxSign.of(entry)
    var now by remember { mutableStateOf(InboxSignNow(sign)) }
    if (sign != now.sign) now = InboxSignNow(sign, before = now.sign)
    LaunchedEffect(now) {
        if (now.before == null) return@LaunchedEffect
        now.part.animateTo(1f, SIGN_COMES)
        now = InboxSignNow(now.sign)
    }
    val part = now.part
    Box(
        modifier = Modifier.size(width = 24.dp, height = 22.dp.grownWith(LETTERS)),
        contentAlignment = Alignment.Center,
    ) {
        now.before?.let { Drawn(it, Modifier.comes { 1f - part.value }) }
        Drawn(now.sign, Modifier.comes { part.value })
    }
}

private fun Modifier.comes(part: () -> Float): Modifier =
    graphicsLayer {
        alpha = part()
        scaleX = 0.6f + 0.4f * part()
        scaleY = scaleX
    }

@Composable
private fun Drawn(
    sign: InboxSign,
    modifier: Modifier,
) {
    val ink = sign.ink(LocalNockerlColors.current)
    val size = modifier.size(sign.size.grownWith(LETTERS))
    if (sign.sign == null) Spacer(size.background(ink, CircleShape)) else Icon(sign.sign, null, size, ink)
}

/**
 * As high as its lines. When a line is lower than its letters would like it, Compose adds a little above the first one and
 * below the last one, and a browser doesn't.
 *
 * @param line how high one is.
 */
private fun Modifier.onlyItsLines(line: Dp): Modifier =
    layout { measurable, space ->
        val text = measurable.measure(space)
        // A line has whole pixels. The smallest rounding error must not make it one higher.
        val one = ceil(line.toPx() - 0.01f).toInt()
        val high = text.height / one * one
        layout(text.width, high) { text.place(0, (high - text.height) / 2) }
    }

/** The name of a row that is closed. */
@Composable
internal fun inboxName(): TextStyle =
    MaterialTheme.typography.bodyLarge
        .copy(fontSize = NAME.sp, lineHeight = 20.sp, fontWeight = FontWeight.Light)
        .withFullLines()

@Composable
private fun inboxLargeName(): TextStyle =
    MaterialTheme.typography.headlineSmall
        .copy(fontSize = LARGE_NAME.sp, lineHeight = 28.sp, fontWeight = FontWeight.ExtraLight)
        .withFullLines()

/** The small words of an inbox. */
@Composable
internal fun inboxSmall(): TextStyle =
    MaterialTheme.typography.bodyMedium
        .copy(fontSize = 14.sp, lineHeight = 20.sp, fontWeight = FontWeight.Light)
        .withFullLines()

private const val NAME = 16f
private const val LARGE_NAME = 24f
private val LETTERS = NAME.sp
private val ARROW = 20.dp
private const val ENDLESS = Constraints.Infinity
private val SIGN_COMES = tween<Float>(250, easing = NockerlMotionEasing.standard)
