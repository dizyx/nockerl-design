package com.dizyx.nockerl.design.components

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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlRecessedSurface

/**
 * A **quote** in a formatted text: a sunken box with a cyan mark. There is no bar at its left, and the
 * words need no quote marks of their own.
 *
 * Text without a color is gray in it. Write it in [NockerlProseStyle.quote].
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
                .border(width = 1.dp, color = colors.cardHairline, shape = NockerlControlShape),
    ) {
        Text(
            text = "“",
            modifier =
                Modifier
                    .padding(start = Space.space3, top = Space.space1)
                    .clearAndSetSemantics { contentDescription = label },
            style = MaterialTheme.typography.headlineMedium,
            color = colors.accentPrimary,
        )
        CompositionLocalProvider(LocalContentColor provides colors.onCardMuted) {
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
    if (mark == DOT && LocalInCard.current) {
        CardDot(style, place)
    } else {
        Text(
            text = mark,
            modifier =
                place
                    .then(if (mark.any(Char::isLetterOrDigit)) Modifier else Modifier.clearAndSetSemantics {})
                    .beforeWords(style.listIndent),
            style = style.listMark,
        )
    }
}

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

/** It ends 6dp before the words. A long number may reach 12dp out of the list. If it needs more, the words make room. */
private fun Modifier.beforeWords(indent: Dp): Modifier =
    layout { measurable, _ ->
        val mark = measurable.measure(Constraints())
        val width = maxOf(indent.roundToPx(), mark.width + 6.dp.roundToPx() - Space.space3.roundToPx())
        layout(width, mark.height) { mark.placeRelative(width - 6.dp.roundToPx() - mark.width, 0) }
    }

/**
 * A point in a **list of tasks**: a box with or without a check, where other lists have their dot.
 * Nobody can tap it, because it only says what the text says. The words of a finished one are gray.
 *
 * As with a [NockerlProsePoint], you can leave out [content] and get only the box.
 *
 * @param done whether the task is finished.
 * @param modifier outer modifier.
 * @param style the style of the text around it.
 * @param label what a screen reader says for the box, before the words.
 * @param content the words. Text without a style or a color of its own gets the right ones.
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
    MarkedRow(modifier, style, ink, content) { place -> TaskBox(done, label, style, place) }
}

/** A mark, and what stands beside it. Without a [content] it is only the mark. */
@Composable
private fun MarkedRow(
    modifier: Modifier,
    style: NockerlProseStyle,
    ink: Color,
    content: (@Composable ColumnScope.() -> Unit)?,
    mark: @Composable (Modifier) -> Unit,
) {
    if (content == null) {
        mark(modifier)
        return
    }
    // One stop for a screen reader: "Done, Tests for the cap".
    Row(modifier = modifier.semantics(mergeDescendants = true) {}) {
        mark(Modifier)
        CompositionLocalProvider(LocalContentColor provides ink, LocalTextStyle provides style.text) {
            Column(verticalArrangement = Arrangement.spacedBy(style.insideItem), content = content)
        }
    }
}

/** As high as the first line of the text and as wide as the place for a dot, so that the box is where that would be. */
@Composable
private fun TaskBox(
    done: Boolean,
    label: String,
    style: NockerlProseStyle,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val shape = RoundedCornerShape(Radius.track)
    val size = TASK_BOX.grownWith(style.text.fontSize)
    Box(
        modifier =
            modifier
                .width(style.listIndent)
                .height(style.text.lineInDp())
                .clearAndSetSemantics { contentDescription = label },
        contentAlignment = Alignment.CenterStart,
    ) {
        if (done) {
            Box(
                modifier =
                    Modifier
                        .size(size)
                        .clip(shape)
                        .background(Brush.verticalGradient(listOf(colors.accentPrimaryHi, colors.accentPrimary))),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = CheckSign,
                    contentDescription = null,
                    modifier = Modifier.size(size * CHECK_SHARE),
                    tint = colors.onAccent,
                )
            }
        } else {
            Box(
                modifier =
                    Modifier
                        .size(size)
                        .border(width = 1.dp, color = colors.onCard.copy(alpha = OPEN_TASK), shape = shape),
            )
        }
    }
}

private val TASK_BOX = 16.dp

/** The check is 12 high in a box of 16. */
private const val CHECK_SHARE = 0.75f

/** Half of the ink. The edge of an empty box is all there is to see, so it needs a contrast of 3. */
private const val OPEN_TASK = 0.5f
