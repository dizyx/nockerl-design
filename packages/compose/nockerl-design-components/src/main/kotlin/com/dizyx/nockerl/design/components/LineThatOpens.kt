package com.dizyx.nockerl.design.components

import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.AnnotatedString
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
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import java.util.Locale

/** The words of a [NockerlSystemLine], as they are shown. What has nothing but spaces is as good as none. */
@Immutable
internal class LineWords(
    text: String,
    line: String?,
    time: String?,
    fullText: String?,
) {
    /** What happened. */
    val kind: AnnotatedString = AnnotatedString(text).asShown()

    /** Behind that, in gray. */
    val line: FirstLine? = line?.takeUnless { it.isBlank() }?.let(::firstLineOf)
    val time: String? = time?.takeUnless { it.isBlank() }

    /** For the box: the line with all of its lines, and the text. */
    val wholeLine: AnnotatedString? = line?.takeUnless { it.isBlank() }?.let { AnnotatedString(it).trimmed().asShown() }
    val full: AnnotatedString? = fullText?.takeUnless { it.isBlank() }?.let { AnnotatedString(it).asShown() }

    /** Whether there is nothing to say but what happened. */
    val isShort: Boolean = this.line == null && this.time == null && full == null

    /** A full text that only says the line again is nothing to see, as long as the whole line is there. */
    val hasMore: Boolean = full != null && fullText?.trim() != line?.trim()

    /** Whether the text begins with the words of the line. Then nobody has to read them twice. */
    val repeats: Boolean = beginsWith(fullText.orEmpty(), line.orEmpty())

    /** The whole row in one sentence. */
    val said: String =
        listOfNotNull(kind.said(), this.line?.shown?.said(), this.time?.let(::spokenTime)).joinToString()
}

/**
 * Whether a text begins with the words of a line. An app often makes the line out of the text by itself. Then it has
 * spaces for the line breaks, and three dots at its end.
 */
internal fun beginsWith(
    text: String,
    line: String,
): Boolean {
    val words = line.words().replace(DOTS, "")
    return words.isNotEmpty() && text.words().startsWith(words)
}

/** The words of a text, whatever stands between them. */
private fun String.words(): String = trim().replace(SPACES, " ")

private val SPACES = Regex("""\s+""")
private val DOTS = Regex(""" ?(…|\.{3})$""")

/** What has no room in the row. */
@Immutable
private data class LineCut(
    val kind: Boolean = false,
    val line: Boolean = false,
)

private val LineCutSaver =
    listSaver<LineCut, Int>({ listOf(it.kind.toInt(), it.line.toInt()) }, {
        LineCut(
            it[0] == 1,
            it[1] == 1,
        )
    })

private fun Boolean.toInt(): Int = if (this) 1 else 0

/** The sign of a line. Only what says how something is doing has a color. */
@Immutable
internal data class LineSign(
    val icon: ImageVector?,
    val status: NockerlToolStatus?,
) {
    private val runs: Boolean = status == NockerlToolStatus.RUNNING
    private val shown: ImageVector? = status?.sign ?: icon

    /** Whether there is one at all. */
    val isThere: Boolean = runs || shown != null

    /** @param gray the color of the line. */
    @Composable
    fun Draw(
        size: Dp,
        gray: Color,
    ) {
        val colors = LocalNockerlColors.current
        val tone = status?.tone(colors)?.takeIf { it != colors.onCardMuted } ?: gray
        when {
            runs -> RunningSign(size)
            shown != null -> Icon(shown, contentDescription = null, Modifier.size(size), tint = tone)
        }
    }
}

/** A line with more to say. */
@Composable
internal fun LineThatOpens(
    words: LineWords,
    sign: LineSign,
    expanded: Boolean?,
    defaultExpanded: Boolean,
    onExpandedChange: ((Boolean) -> Unit)?,
    onCopy: (() -> Unit)?,
    modifier: Modifier,
    content: (@Composable ColumnScope.() -> Unit)?,
) {
    val cut = rememberSaveable(stateSaver = LineCutSaver) { mutableStateOf(LineCut()) }
    val places = remember { mutableStateOf(LinePlaces()) }
    val canOpen = { content != null || words.hasMore || cut.value.line || cut.value.kind }
    var isOpenHere by rememberSaveable { mutableStateOf(defaultExpanded) }
    val isOpen = canOpen() && (expanded ?: isOpenHere)
    val place = rememberKeepsItsPlace()
    val opening = rememberLineOpening(isOpen, canOpen(), place) { places.value.high / 2 }
    // The box begins with the words of the line anyway. Then they leave it.
    val leaves = { words.repeats || cut.value.line }

    val line = LocalNockerlColors.current.onCanvasMuted.copy(alpha = LINE_ALPHA)
    Column(
        modifier =
            modifier
                .padding(top = Space.space4)
                .then(place.modifier)
                .semantics { isTraversalGroup = true }
                .drawBehind {
                    val now = places.value
                    val half = now.high / 2f
                    val below = if (canOpen()) opening.below(inside = size.height - now.high, half) else 0f
                    drawLine(now, opening.part, below, leaves(), line)
                },
    ) {
        LineRow(words, sign, cut, places, canOpen, leaves, opening, isOpen) {
            place.willChange()
            isOpenHere = !isOpen
            onExpandedChange?.invoke(!isOpen)
        }
        val isClosed by remember(opening) { derivedStateOf { opening.isClosed } }
        if (canOpen() && (isOpen || !isClosed)) Box(opening.opened) { LineBox(words, cut.value, onCopy, content) }
    }
}

/** The row: a sign, what happened, a few words about it, the time, and the arrow. */
@Composable
private fun LineRow(
    words: LineWords,
    sign: LineSign,
    cut: MutableState<LineCut>,
    places: MutableState<LinePlaces>,
    canOpen: () -> Boolean,
    leaves: () -> Boolean,
    opening: LineOpening,
    isOpen: Boolean,
    onToggle: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val gray = colors.onCanvasMuted
    val size = SIGN.grownWith(LETTERS)
    val goesOn = words.line?.goesOn == true
    val hasArrow = canOpen()
    Layout(
        contents =
            listOf(
                { LineButton(words.said, isOpen, hasArrow, onToggle) },
                { if (sign.isThere) sign.Draw(size, gray) },
                {
                    val ink = colors.onCanvas.copy(alpha = KIND).compositeOver(gray)
                    InOneRow(words.kind, ink, weight = FontWeight.Normal)
                },
                {
                    if (words.line != null) {
                        InOneRow(
                            text = words.line.shown,
                            color = gray,
                            modifier =
                                Modifier.graphicsLayer {
                                    alpha = if (leaves()) 1f - rises(opening.part, 0f, 0.35f) else 1f
                                },
                        )
                    }
                },
                { if (words.time != null) InOneRow(AnnotatedString(words.time), gray) },
                {
                    Icon(
                        imageVector = ChevronSign,
                        contentDescription = null,
                        modifier =
                            Modifier
                                .size(size)
                                .drawWithContent { if (canOpen()) drawContent() }
                                .graphicsLayer { rotationZ = 180f * minOf(1f, opening.part) },
                        tint = gray,
                    )
                },
            ),
        modifier = Modifier.fillMaxWidth(),
        measurePolicy =
            remember(cut, places, goesOn, hasArrow) {
                LineLayout(hasArrow, goesOn, { cut.value = it }, { places.value = it })
            },
    )
}

/**
 * The words behind what happened give way first, and that only when they have no room at all. The room of the arrow
 * stays when there is none, so that the times of several lines stand in one column.
 *
 * @param goesOn whether the line has more lines than the one that is shown.
 */
private class LineLayout(
    private val hasArrow: Boolean,
    private val goesOn: Boolean,
    private val isCut: (LineCut) -> Unit,
    private val stands: (LinePlaces) -> Unit,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (button, sign, kind, line, time) = parts
        val arrow = parts.last().single().fit(Constraints.Infinity)
        val gap = GAP.roundToPx()
        val atArrow = AFTER_ARROW.roundToPx() + arrow.width
        val end = width.without(atArrow + gap)
        val atTime = time.firstOrNull()?.fit(end)
        val beforeTime = if (atTime == null) end else end.without(atTime.width + gap)

        var x = AT_START.roundToPx() + gap
        sign.firstOrNull()?.fit(Constraints.Infinity)?.let { x += it.width + gap }
        val kindRoom = beforeTime.without(gap + x)
        val what = kind.single().fit(kindRoom)
        val afterKind = x + what.width + gap
        val lineRoom = beforeTime.without(gap + afterKind)
        val isLineCut = line.firstOrNull()?.let { goesOn || it.wanted > lineRoom } ?: false
        // With room for hardly more than one letter, nobody sees any of them. The box has them all.
        val about = line.firstOrNull()?.takeUnless { isLineCut && lineRoom < LEAST.roundToPx() }?.fit(lineRoom)
        val afterWords = if (about == null) afterKind else afterKind + about.width + gap

        val all = listOfNotNull(sign.firstOrNull(), what, about, atTime, arrow)
        val high = all.maxOf { it.height }
        // As wide as it would like to be, nothing is cut off.
        val needed = afterWords + (if (atTime == null) 0 else gap + atTime.width) + gap + atArrow
        val size = IntSize(if (width == Constraints.Infinity) needed else width, high)
        button.single().fill(size).at(0, 0)
        for (part in all) {
            val at =
                when (part) {
                    sign.firstOrNull() -> AT_START.roundToPx() + gap
                    what -> x
                    about -> afterKind
                    atTime -> size.width - atArrow - gap - part.width
                    else -> size.width - atArrow
                }
            part.at(at, (high - part.height) / 2)
        }
        if (what.isReal) {
            isCut(LineCut(kind = what.wanted > kindRoom, line = isLineCut))
            val hasEnd = hasArrow || atTime != null
            stands(
                LinePlaces(
                    high = high,
                    afterKind = afterKind,
                    afterWords = afterWords,
                    beforeTime = if (hasEnd) beforeTime else size.width - atArrow,
                    atEnd = size.width - if (hasArrow) AT_END.roundToPx() else atArrow,
                ),
            )
        }
        return size
    }
}

@Composable
private fun InOneRow(
    text: AnnotatedString,
    color: Color,
    modifier: Modifier = Modifier,
    weight: FontWeight? = null,
) = Text(
    text = text,
    modifier = modifier.clearAndSetSemantics {},
    style = SmallStyle,
    fontWeight = weight,
    color = color,
    maxLines = 1,
    softWrap = false,
    overflow = TextOverflow.Ellipsis,
    inlineContent = labelsIn(text, LETTERS),
)

/** The whole row for a finger and for a screen reader. It lies behind the words, and what shows a touch around them. */
@Composable
private fun LineButton(
    said: String,
    isOpen: Boolean,
    canOpen: Boolean,
    onToggle: () -> Unit,
) {
    val touches = remember { MutableInteractionSource() }
    val button =
        if (canOpen) {
            Modifier
                .semantics { stateDescription = if (isOpen) "Expanded" else "Collapsed" }
                .clickable(touches, indication = null, role = Role.Button, onClick = onToggle)
        } else {
            Modifier
        }
    Box(modifier = Modifier.semantics { contentDescription = said }.then(button)) {
        Box(
            modifier =
                Modifier
                    .matchParentSize()
                    .padding(start = AT_START, end = AT_END)
                    .beyond(0.dp, aboveAndBelow = AROUND_WORDS)
                    .clip(RoundedCornerShape(Radius.small))
                    .indication(touches, LocalIndication.current),
        )
    }
}

/** What stands in the box: what has no room in the line, the full text, and whatever the app has for it. */
@Composable
private fun LineBox(
    words: LineWords,
    cut: LineCut,
    onCopy: (() -> Unit)?,
    content: (@Composable ColumnScope.() -> Unit)?,
) {
    val ink = LocalNockerlColors.current.onCanvas
    CompositionLocalProvider(LocalContentColor provides ink, LocalTextStyle provides InBoxStyle) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(start = 14.dp, top = 10.dp, end = 14.dp, bottom = 14.dp),
            verticalArrangement = Arrangement.spacedBy(Space.space2),
        ) {
            val about = words.kind.said()
            // It copies all that stands here, so it stands beside whatever comes first.
            val corner: (@Composable () -> Unit)? = if (onCopy == null) null else ({ CopyCorner(about, onCopy) })
            val above =
                listOfNotNull(
                    words.kind.takeIf { cut.kind },
                    words.wholeLine.takeIf {
                        cut.line &&
                            !words.repeats
                    },
                )
            above.forEachIndexed { index, text -> WholeWords(text, corner.takeIf { index == 0 }) }
            if (words.full != null) {
                CutText(
                    text = words.full,
                    lines = LINES,
                    about = about,
                    style = InBoxStyle,
                    color = ink,
                    moreOf = { "Show all %,d lines".format(Locale.US, it) },
                    corner = corner.takeIf { above.isEmpty() },
                )
            }
            if (corner != null && content != null && above.isEmpty() && words.full == null) {
                BesideCorner(corner, line = InBoxStyle.lineInDp(), content)
            } else {
                content?.invoke(this)
            }
        }
    }
}

@Composable
private fun WholeWords(
    text: AnnotatedString,
    corner: (@Composable () -> Unit)?,
) {
    if (corner == null) {
        WordsToMark { Text(text = text, modifier = Modifier.sayingLabels(text), inlineContent = labelsIn(text)) }
    } else {
        WordsAround(text, LocalTextStyle.current, LocalContentColor.current, corner)
    }
}

/** The letters in the box. */
private val InBoxStyle: TextStyle
    @Composable get() =
        MaterialTheme.typography.bodySmall
            .copy(fontSize = 13.sp, lineHeight = 20.sp)
            .withFullLines()

/** So many lines of a long text are shown at first. */
private const val LINES = 12

/** What happened has so much of the color of a message, and the rest is the gray of the line. */
private const val KIND = 0.78f

private val LETTERS = 12.sp

/** The sign and the arrow, beside letters of 12. */
private val SIGN = 13.dp

/** Between two things in the row, and beside a piece of the line. */
private val GAP = 8.dp

/** The words behind what happened need at least so much. */
private val LEAST = 24.dp

/** The piece of the line at the end, and how far the arrow is from there. */
private val AT_END = 15.dp
private val AFTER_ARROW: Dp = AT_END + 7.dp

/** So much further than the words reaches what shows a touch. */
private val AROUND_WORDS = 6.dp
