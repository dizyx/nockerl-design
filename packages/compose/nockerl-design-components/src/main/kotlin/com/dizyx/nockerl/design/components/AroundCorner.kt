package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/**
 * The button that copies a text. It stands in the top corner of the text, at the end of its first line, where a box with
 * code has it, too.
 *
 * @param about what it copies, for a screen reader.
 */
@Composable
internal fun CopyCorner(
    about: String,
    onCopy: () -> Unit,
) = CopySign(onCopy, name = "Copy: $about", sign = copySign(), size = Space.space6.grownWith(LETTERS))

/** The same at the end of a row that is as high as one [line]. It is gray, and makes the row no higher. */
@Composable
internal fun CopyInRow(
    about: String,
    line: Dp,
    modifier: Modifier = Modifier,
    onCopy: () -> Unit,
) = Box(modifier = modifier.height(line), contentAlignment = Alignment.Center) {
    CompositionLocalProvider(LocalContentColor provides LocalNockerlColors.current.onCardMuted) {
        CopyCorner(about, onCopy)
    }
}

/** So wide is the sign of it. */
@Composable
internal fun copySign(): Dp = SIGN.grownWith(LETTERS)

/**
 * A text with a [corner]. Its first two lines go around that, and the others have all of the room. Without one, the room
 * for it stays free.
 */
@Composable
internal fun WordsAround(
    text: AnnotatedString,
    style: TextStyle,
    color: Color,
    corner: (@Composable () -> Unit)? = null,
) {
    val measurer = rememberTextMeasurer(cacheSize = 0)
    val density = LocalDensity.current
    val labels = labelsIn(text)
    val line = style.lineInDp()
    val beside = besideCorner()
    val lines = remember(text, style, density) { LinesAround(text, style, labels, measurer, density, beside) }
    // How wide the text is on the screen. As soon as that is known, a text that grows is right from the first moment.
    var wide by remember { mutableIntStateOf(0) }
    Layout(
        contents =
            listOf(
                { WordsToMark { Pieces(lines.piecesIn(wide), text, style, color, labels) } },
                { if (corner != null) DisableSelection(corner) },
            ),
        measurePolicy = remember(lines, line, beside) { AroundLayout(lines, line, beside) { wide = it } },
    )
}

/**
 * The lines beside the corner, and the others below them. Somebody can mark words from one to the other, and copies the
 * text as it is. A line break of our own would come along.
 */
@Composable
private fun Pieces(
    pieces: LinesAround.Pieces,
    text: AnnotatedString,
    style: TextStyle,
    color: Color,
    labels: Map<String, InlineTextContent>,
) = Layout(
    contents =
        listOf(
            { Text(pieces.first, style = style, color = color, inlineContent = labels, maxLines = pieces.most) },
            { if (pieces.rest != null) Text(pieces.rest, style = style, color = color, inlineContent = labels) },
        ),
    modifier = Modifier.clearAndSetSemantics { this.text = AnnotatedString(text.said()) },
    measurePolicy = remember(pieces.less) { PiecesLayout(pieces.less) },
)

/** What an app shows by itself, with a [corner] beside all of it. */
@Composable
internal fun BesideCorner(
    corner: @Composable () -> Unit,
    line: Dp,
    content: @Composable ColumnScope.() -> Unit,
) {
    val beside = besideCorner()
    Layout(
        contents =
            listOf(
                { Column(verticalArrangement = Arrangement.spacedBy(Space.space2), content = content) },
                corner,
            ),
        measurePolicy = remember(line, beside) { BesideLayout(line, beside) },
    )
}

/** So much narrower is a line that has the corner beside it. */
@Composable
internal fun besideCorner(): Dp = (Space.space6 + Space.space1).grownWith(LETTERS)

/** Puts the corner at the end of the first line of something that is so [wide]. */
internal fun Density.putAtCorner(
    corner: Part,
    wide: Int,
    line: Dp,
) = corner.at(wide - corner.width, (line.roundToPx() - corner.height) / 2)

private class BesideLayout(
    private val line: Dp,
    private val beside: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val room = width.without(beside.roundToPx())
        val content = parts.first().single().fit(room)
        val corner = parts.last().single().fit(Constraints.Infinity)
        val wide = if (width == Constraints.Infinity) content.width + beside.roundToPx() else width
        content.at(0, 0)
        putAtCorner(corner, wide, line)
        return IntSize(wide, maxOf(content.height, line.roundToPx()))
    }
}

private class PiecesLayout(
    private val less: Int,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val first = parts.first().single().fit(width.without(less))
        first.at(0, 0)
        val rest = parts.last().firstOrNull()?.fit(width) ?: return IntSize(first.width, first.height)
        rest.at(0, first.height)
        return IntSize(maxOf(first.width, rest.width), first.height + rest.height)
    }
}

private class AroundLayout(
    private val lines: LinesAround,
    private val line: Dp,
    private val beside: Dp,
    private val isWide: (Int) -> Unit,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val words = parts.first().single().fit(width)
        words.at(0, 0)
        val hasEnd = width != Constraints.Infinity
        val wide = if (hasEnd) width else words.width + beside.roundToPx()
        parts.last().firstOrNull()?.let { putAtCorner(it.fit(Constraints.Infinity), wide, line) }
        if (hasEnd && words.isReal) isWide(width)
        return IntSize(wide, if (hasEnd) lines.heightIn(width) else words.height)
    }
}

/**
 * Nothing in Compose lets a text go around something. So this finds out where the first two lines end when they are
 * narrower, and cuts the text there. It knows beforehand how high the text is with those.
 */
private class LinesAround(
    private val text: AnnotatedString,
    private val style: TextStyle,
    private val labels: Map<String, InlineTextContent>,
    private val measurer: TextMeasurer,
    private val density: Density,
    beside: Dp,
) {
    /** @param less so much narrower the [first] of them is. */
    class Pieces(
        val first: AnnotatedString,
        val rest: AnnotatedString?,
        val less: Int,
    ) {
        /** A line break at the end of the first piece is no line more. */
        val most: Int = if (rest == null) Int.MAX_VALUE else LINES
    }

    private val less = with(density) { beside.roundToPx() }
    private var last = 0 to Pieces(text, rest = null, less = 0)

    fun piecesIn(width: Int): Pieces {
        if (width != last.first) last = width to cutAt(endIn(width - less))
        return last.second
    }

    fun heightIn(width: Int): Int {
        val pieces = piecesIn(width)
        val first = measure(pieces.first, width - pieces.less, pieces.most).size.height
        return if (pieces.rest == null) first else first + measure(pieces.rest, width).size.height
    }

    private fun cutAt(end: Int): Pieces {
        val rest = if (end < text.length) text.subSequence(end, text.length) else null
        return Pieces(text.subSequence(0, end), rest, less)
    }

    private fun endIn(room: Int): Int {
        val narrow = measure(text, room, maxLines = LINES)
        return narrow.getLineEnd(narrow.lineCount - 1)
    }

    private fun measure(
        text: AnnotatedString,
        room: Int,
        maxLines: Int = Int.MAX_VALUE,
    ) = measurer.measure(
        text = text,
        style = style,
        maxLines = maxLines,
        placeholders = text.places(labels),
        constraints = Constraints(maxWidth = maxOf(1, room)),
        density = density,
    )
}

/** The room that the labels in a text have. */
private fun AnnotatedString.places(labels: Map<String, InlineTextContent>) =
    getStringAnnotations(IN_TEXT, 0, length).mapNotNull { place ->
        labels[place.item]?.let { AnnotatedString.Range(it.placeholder, place.start, place.end) }
    }

/** The button is a little higher than one line. So it stands beside two. */
private const val LINES = 2

/** What Compose calls something that stands in a text. */
private const val IN_TEXT = "androidx.compose.foundation.text.inlineContent"

private val SIGN = 14.dp
private val LETTERS = 12.sp
