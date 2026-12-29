package com.dizyx.nockerl.design.components

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.MutableState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.nockerlMono

/** The words in the row at the top of a card for a tool, as they are shown there. */
@Immutable
internal class CardWords(
    val name: AnnotatedString,
    /** Behind the name, in gray. */
    val line: FirstLine?,
    val labels: List<AnnotatedString>,
    val second: FirstLine?,
)

internal fun cardWords(
    name: String,
    line: String?,
    labels: List<String>,
    second: String?,
): CardWords =
    CardWords(
        name = AnnotatedString(name).asShown(),
        line = line?.let(::firstLineOf),
        labels = labels.map { AnnotatedString(it).asShown() },
        second = second?.let(::firstLineOf),
    )

/** What a row shows of a text. */
@Immutable
internal class FirstLine(
    val shown: AnnotatedString,
    /** Whether there is more of it. */
    val goesOn: Boolean,
)

/**
 * Of several lines, a row shows the first that is not empty. Read as one line, two commands would look like
 * one. Only spaces, tabs and line breaks are nothing: a letter that nobody sees has to be shown.
 *
 * @param dots stand behind it, when there is more. Where an arrow says that already, nobody needs them.
 */
internal fun firstLineOf(
    text: CharSequence,
    dots: String = " …",
): FirstLine {
    val first = text.indexOfFirst { it !in EMPTY }
    if (first == -1) return FirstLine(AnnotatedString(""), goesOn = false)
    val last = text.indexOfLast { it !in EMPTY } + 1
    val start = text.lastIndexOf('\n', first) + 1
    val end = text.indexOf('\n', first).takeIf { it in 0..<last } ?: last
    val goesOn = end < last || end - start > LONGEST
    val until = minOf(end, start + LONGEST)
    val line = text.annotated().subSequence(start, if (text[until - 1] == '\r') until - 1 else until)
    return FirstLine((if (goesOn) line + AnnotatedString(dots) else line).asShown(), goesOn)
}

/** Without the empty lines and spaces around it. */
internal fun AnnotatedString.trimmed(): AnnotatedString {
    val first = indexOfFirst { it !in EMPTY }
    return if (first == -1) AnnotatedString("") else subSequence(first, indexOfLast { it !in EMPTY } + 1)
}

private const val EMPTY = " \t\r\n"

/** No row has room for so many letters, and a line can have a hundred thousand. */
private const val LONGEST = 500

/** What a row does not show of its words. */
@Immutable
internal data class CardCut(
    /** The name itself. Then the line behind it has no room at all. */
    val name: Boolean = false,
    val line: Boolean = false,
    val second: Boolean = false,
    /** Which of the labels, by their places. */
    val labels: Set<Int> = emptySet(),
) {
    val isSomething: Boolean get() = name || line || second || labels.isNotEmpty()

    /** With the texts that have more lines, and without words that the row does not have any more. */
    fun of(words: CardWords): CardCut =
        CardCut(
            name = name,
            line = words.line != null && (line || words.line.goesOn),
            second = words.second != null && (second || words.second.goesOn),
            labels = labels.filter { it in words.labels.indices }.toSet(),
        )

    companion object {
        /** Android keeps it together with the place of a list. For that it has to be made of plain numbers. */
        val Kept: Saver<CardCut, Any> =
            listSaver(
                save = { cut -> listOf(cut.name, cut.line, cut.second).map { if (it) 1 else 0 } + cut.labels },
                restore = { CardCut(it[0] == 1, it[1] == 1, it[2] == 1, it.drop(3).toSet()) },
            )
    }
}

/** Notes what has no room, while a text is laid out. That is no reason to lay it out again. */
private fun MutableState<CardCut>.note(change: CardCut.() -> CardCut) {
    value = Snapshot.withoutReadObservation { value }.change()
}

/** The name and the line, in one line, with every space that a command has. */
@Composable
internal fun NameAndLine(
    words: CardWords,
    cut: MutableState<CardCut>,
) {
    val colors = LocalNockerlColors.current
    val text =
        remember(words, colors) {
            val (name, line) = words.name to words.line?.shown
            if (line == null) return@remember name
            buildAnnotatedString {
                append(name)
                withStyle(SpanStyle(color = colors.onCardMuted)) { append(' ').append(line) }
            }
        }
    Text(
        text = text,
        modifier = Modifier.clearAndSetSemantics {},
        style = MaterialTheme.typography.bodySmall.nockerlMono(),
        color = colors.onCard,
        maxLines = 1,
        softWrap = false,
        overflow = TextOverflow.Ellipsis,
        inlineContent = labelsIn(text),
        onTextLayout = {
            val hasNoRoom = it.isCutOff()
            val end = if (hasNoRoom) it.getLineEnd(0, visibleEnd = true) else text.length
            cut.note { copy(name = end < words.name.length, line = hasNoRoom) }
        },
    )
}

/** The label at this [place]. */
@Composable
internal fun CardLabel(
    text: AnnotatedString,
    place: Int,
    cut: MutableState<CardCut>,
) = CardPill(text) {
    val isCut = it.isCutOff()
    cut.note { copy(labels = if (isCut) labels + place else labels - place) }
}

/** The second line in the row. A link in it is a stop of its own for a screen reader. */
@Composable
internal fun SecondLine(
    words: CardWords,
    kind: NockerlToolSecondLine,
    cut: MutableState<CardCut>,
) {
    val line = words.second ?: return
    val quiet = if (kind.url == null) Modifier.clearAndSetSemantics {} else Modifier
    SecondWords(line.shown, kind, quiet, maxLines = 1) {
        val isCut = it.isCutOff()
        cut.note { copy(second = isCut) }
    }
}

internal fun TextLayoutResult.isCutOff(): Boolean = hasVisualOverflow || isLineEllipsized(lineCount - 1)

/** The [words] of a second line, or its link. An open card shows them once more, when they have no room in the row. */
@Composable
internal fun SecondWords(
    words: AnnotatedString,
    kind: NockerlToolSecondLine,
    modifier: Modifier = Modifier,
    maxLines: Int = Int.MAX_VALUE,
    onTextLayout: (TextLayoutResult) -> Unit = {},
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall
    val isLink = kind.url != null
    val text =
        remember(words, kind.url, colors) {
            if (kind.url == null) return@remember words
            // The keyboard has to show where it is.
            val styles = TextLinkStyles(focusedStyle = SpanStyle(background = colors.accentPrimarySoft))
            buildAnnotatedString { withLink(LinkAnnotation.Url(kind.url, styles)) { append(words) } }
        }
    var layout by remember { mutableStateOf<TextLayoutResult?>(null) }
    Text(
        text = text,
        modifier =
            modifier.then(
                if (isLink) Modifier.link(words, { layout }, colors.accentPrimary) else Modifier.sayingLabels(words),
            ),
        style = if (kind.mono) small.nockerlMono() else small.withFullLines(),
        color = if (isLink) colors.onCard else colors.onCardMuted,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
        inlineContent = labelsIn(text),
        onTextLayout = {
            layout = it
            onTextLayout(it)
        },
    )
}

/** A cyan line below the words. The one that a text brings along would have their color. */
private fun Modifier.link(
    text: AnnotatedString,
    layout: () -> TextLayoutResult?,
    color: Color,
): Modifier {
    val said = text.said()
    return semantics { if (said != text.text) contentDescription = said }
        .drawBehind { layout()?.let { drawLineBelow(it, start = 0, end = text.length, color) } }
}

/** A thin line below some words, on each of their rows. It ends before the three dots of a text that is cut off. */
internal fun DrawScope.drawLineBelow(
    layout: TextLayoutResult,
    start: Int,
    end: Int,
    color: Color,
) {
    val letters = layout.layoutInput.style.fontSize
    val thick = 1.dp.toPx()
    for (line in layout.getLineForOffset(start)..layout.getLineForOffset(maxOf(start, end - 1))) {
        val first = maxOf(start, layout.getLineStart(line))
        val last = minOf(end, layout.getLineEnd(line, visibleEnd = true)) - 1
        if (last < first) continue
        val y = layout.getLineBaseline(line) + letters.toPx() / 4 + thick / 2
        val (one, other) = layout.getBoundingBox(first) to layout.getBoundingBox(last)
        val (left, right) = minOf(one.left, other.left) to maxOf(one.right, other.right)
        drawLine(color, Offset(left, y), Offset(right, y), thick)
    }
}
