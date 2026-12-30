package com.dizyx.nockerl.design.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlRecessedSurface

/**
 * A **quote** in a formatted text: a sunken box with a cyan mark. There is no bar at its left, and the
 * words need no quote marks of their own.
 *
 * Text without a color is gray in it, and bold words have the full ink. Write it in [NockerlProseStyle.quote]. For the
 * bold words it has to be a [NockerlProseText].
 *
 * @param modifier outer modifier.
 * @param label what a screen reader says before the words.
 * @param content the quote. Its parts stand 8dp below each other.
 */
@Composable
fun NockerlProseQuote(
    modifier: Modifier = Modifier,
    label: String = "Quote",
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    Box(
        modifier =
            modifier
                .fillMaxWidth()
                .nockerlRecessedSurface(shape = NockerlControlShape)
                .background(colors.canvasAlt)
                .border(width = EDGE, color = colors.cardHairline, shape = NockerlControlShape)
                .padding(EDGE),
    ) {
        Text(
            text = "“",
            modifier =
                Modifier
                    .padding(start = Space.space3, top = Space.space1)
                    .clearAndSetSemantics { contentDescription = label },
            style = MaterialTheme.typography.headlineMedium,
            color = colors.accentPrimary.copy(alpha = QUOTE_MARK),
        )
        CompositionLocalProvider(
            LocalContentColor provides colors.onCardMuted,
            LocalStrongInk provides colors.onCard,
            LocalNockerlOnTriangles provides false,
        ) {
            Column(
                modifier =
                    Modifier.padding(
                        start = Space.space8,
                        top = Space.space3,
                        end = Space.space4,
                        bottom = Space.space3,
                    ),
                verticalArrangement = Arrangement.spacedBy(Space.space2),
                content = content,
            )
        }
    }
}

/**
 * A point of a **list**. Its words begin at the same place as those of the other points, so a long
 * number reaches further to the left. A screen reader says the number together with the words. It
 * leaves out a dot, because that says nothing.
 *
 * Some libraries lay out the list by themselves and only ask for the mark. Leave out [content] there.
 *
 * @param mark a dot, "•", or a number, "1.".
 * @param modifier outer modifier.
 * @param style the style of the text around it.
 * @param content the point. Its parts stand 8dp below each other. A list in it is closer to the words in
 *   a chat, see [NockerlProseStyle.spaceAboveInside]. Text without a style of its own gets the right one.
 */
@Composable
fun NockerlProsePoint(
    mark: String,
    modifier: Modifier = Modifier,
    style: NockerlProseStyle = nockerlProseStyle(),
    content: (@Composable ColumnScope.() -> Unit)? = null,
) = MarkedRow(modifier, style, LocalContentColor.current, content) { place ->
    val isNumber = mark.any(Char::isLetterOrDigit)
    if (mark == DOT && LocalInCard.current) {
        CardDot(style, place)
    } else {
        // As on the web, there is one space behind a number, and there are two behind a dot.
        val spaces = with(LocalDensity.current) { style.text.fontSize.toDp() } * if (isNumber) ONE_SPACE else TWO_SPACES
        Text(
            text = mark,
            modifier =
                place
                    .then(if (isNumber) Modifier else Modifier.clearAndSetSemantics {})
                    .beforeWords(style.listIndent, spaces + style.besideMark()),
            style = if (isNumber) style.listMark.asNumber() else style.listMark,
        )
    }
}

/** All digits are as wide as each other, so that they stand below each other. */
private fun TextStyle.asNumber() = copy(fontWeight = NockerlLabelWeight, fontFeatureSettings = "tnum")

/** How far the words of a list are away from the place where its marks end. */
@Composable
private fun NockerlProseStyle.besideMark(): Dp = if (LocalInCard.current) 0.dp else BESIDE_MARK.grownWith(text.fontSize)

/** In a card, the dot in front of a point is larger than the one in the letters, and stands at the edge of the list. */
@Composable
private fun CardDot(
    style: NockerlProseStyle,
    modifier: Modifier,
) {
    val color = style.listMark.color
    Box(
        modifier =
            modifier
                .width(style.listIndent)
                .height(style.text.lineInDp())
                .clearAndSetSemantics {}
                .drawBehind {
                    val letters = style.text.fontSize.toPx()
                    val fromEdge = letters / 4
                    val x = if (layoutDirection == LayoutDirection.Ltr) fromEdge else size.width - fromEdge
                    drawCircle(color, radius = letters * 3 / 16, center = Offset(x, size.height / 2 + letters / 24))
                },
    )
}

private const val DOT = "•"

/**
 * It ends [space] before the words. A long number may reach 12dp out of the list. If it needs more, the words make
 * room.
 */
private fun Modifier.beforeWords(
    indent: Dp,
    space: Dp,
): Modifier =
    layout { measurable, _ ->
        val mark = measurable.measure(Constraints())
        val width = maxOf(indent.roundToPx(), mark.width + space.roundToPx() - Space.space3.roundToPx())
        layout(width, mark.height) { mark.placeRelative(width - space.roundToPx() - mark.width, 0) }
    }

/** How wide a space is in our font, for letters of 1. */
private const val ONE_SPACE = 0.2f
private const val TWO_SPACES = 0.43f

/**
 * A point in a **list of tasks**: a box with or without a check, and the words 8dp behind it. The box stands where
 * another list has its number, so the words of both begin at the same place. It looks like a small [NockerlCheckbox],
 * with an edge as gray as those numbers. Nobody can tap it, because it only says what the text says. The words of a
 * finished one are gray and struck out, but not those of a list below it.
 *
 * As with a [NockerlProsePoint], you can leave out [content] and get only the box.
 *
 * @param done whether the task is finished.
 * @param modifier outer modifier.
 * @param style the style of the text around it.
 * @param label what a screen reader says for the box, before the words.
 * @param content the words. Text without a style or a color of its own gets the right ones, and a [NockerlProseText] is
 *   struck out in any style.
 */
@Composable
fun NockerlProseTask(
    done: Boolean,
    modifier: Modifier = Modifier,
    style: NockerlProseStyle = nockerlProseStyle(),
    label: String = if (done) "Done" else "Not done",
    content: (@Composable ColumnScope.() -> Unit)? = null,
) {
    val ink = if (done) LocalNockerlColors.current.onCardMuted else LocalContentColor.current
    MarkedRow(modifier, style, ink, content, isStruckOut = done) { place -> TaskBox(done, label, style, place) }
}

/** A mark, and what stands beside it. Without a [content] it is only the mark. */
@Composable
private fun MarkedRow(
    modifier: Modifier,
    style: NockerlProseStyle,
    ink: Color,
    content: (@Composable ColumnScope.() -> Unit)?,
    isStruckOut: Boolean = false,
    mark: @Composable (Modifier) -> Unit,
) {
    if (content == null) {
        mark(modifier)
        return
    }
    // One stop for a screen reader: "Done, Tests for the cap".
    Row(modifier = modifier.semantics(mergeDescendants = true) {}) {
        mark(Modifier)
        val words = if (isStruckOut) style.text.copy(textDecoration = TextDecoration.LineThrough) else style.text
        CompositionLocalProvider(
            LocalContentColor provides ink,
            LocalTextStyle provides words,
            LocalStruckOut provides isStruckOut,
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(style.insideItem), content = content)
        }
    }
}

/** As high as the first line of the text, and as wide as the mark of another list. The box stands in the middle. */
@Composable
private fun TaskBox(
    done: Boolean,
    label: String,
    style: NockerlProseStyle,
    modifier: Modifier,
) {
    val letters = style.text.fontSize
    val ink = LocalNockerlColors.current.onAccent
    // In a card, the words of a list begin sooner. So its box is smaller, and closer to them.
    val inCard = LocalInCard.current
    val box = (if (inCard) Space.space3 else Space.space4).grownWith(letters)
    val beside = (if (inCard) Space.space1 else Space.space2).grownWith(letters)
    Box(
        modifier =
            modifier
                .padding(start = (style.listIndent - box - beside).coerceAtLeast(0.dp), end = beside)
                .height(style.text.lineInDp()),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(
            modifier =
                Modifier
                    .size(box)
                    .clearAndSetSemantics { contentDescription = label }
                    .then(if (done) Modifier.checkboxFill() else Modifier.checkboxWell(style.listMark.color)),
        ) { if (done) check(ink) }
    }
}

/** The check of the web, `M20 6 9 17l-5-5` on a box of 24, with three quarters of the width in the middle of the box. */
private fun DrawScope.check(ink: Color) {
    val unit = size.width / 32

    fun at(
        x: Int,
        y: Int,
    ) = Offset((x + 4) * unit, (y + 4) * unit)
    drawLine(ink, at(20, 6), at(9, 17), strokeWidth = 3 * unit, cap = StrokeCap.Round)
    drawLine(ink, at(9, 17), at(4, 12), strokeWidth = 3 * unit, cap = StrokeCap.Round)
}

/** How much of its cyan the mark of a quote has. */
private const val QUOTE_MARK = 0.75f
