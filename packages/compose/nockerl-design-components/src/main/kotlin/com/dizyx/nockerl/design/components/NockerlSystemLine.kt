package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.Placeholder
import androidx.compose.ui.text.PlaceholderVerticalAlign
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.LineBreak
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.offset
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/**
 * A short **line from the system** between the messages of a conversation, about the conversation
 * itself: "Context compacted", "Context cleared". It is quiet and gray, because nothing is wrong and
 * nobody has to do anything. Amber would say that something waits for an answer.
 *
 * It is as wide as the column. Like a [NockerlMessage], it brings its space along, 16dp above it, so
 * put both into the same list.
 *
 * @param text what happened, in normal words.
 * @param modifier outer modifier.
 * @param icon a small sign in front of the text.
 */
@Composable
fun NockerlSystemLine(
    text: String,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
) {
    Layout(
        modifier = modifier.padding(top = Space.space4),
        content = {
            Words(text, icon)
            Line()
            Line()
        },
    ) { (words, before, after), space ->
        // The lines take what the words leave free, and each keeps a little of it in any case.
        val gap = Space.space3.roundToPx()
        val shortest = Space.space4.roundToPx()
        val middle = words.measure(space.copy(minWidth = 0, minHeight = 0).offset(horizontal = -2 * (gap + shortest)))
        val width = if (space.hasBoundedWidth) space.maxWidth else middle.width + 2 * (gap + shortest)
        val free = width - middle.width - 2 * gap
        val left = before.measure(Constraints.fixed(free / 2, LINE_WIDTH.roundToPx()))
        val right = after.measure(Constraints.fixed(free - free / 2, LINE_WIDTH.roundToPx()))
        layout(width, middle.height) {
            left.placeRelative(0, (middle.height - left.height) / 2)
            middle.placeRelative(left.width + gap, 0)
            right.placeRelative(left.width + middle.width + 2 * gap, (middle.height - right.height) / 2)
        }
    }
}

/** The sign stands in the text, so it stays in front of the first word when the words break. */
@Composable
private fun Words(
    text: String,
    icon: ImageVector?,
) {
    val color = LocalNockerlColors.current.onCanvasMuted
    val words =
        buildAnnotatedString {
            if (icon != null) appendInlineContent(SIGN)
            append(text)
        }
    val sign =
        // 13 wide and high beside letters of 12, and 7 to the first word. It grows with them.
        InlineTextContent(Placeholder(width = (20 / 12f).em, height = (13 / 12f).em, PlaceholderVerticalAlign.Center)) {
            if (icon != null) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    modifier = Modifier.fillMaxHeight().aspectRatio(1f),
                    tint = color,
                )
            }
        }
    Text(
        text = words,
        modifier = Modifier.clearAndSetSemantics { this.text = AnnotatedString(text) },
        style =
            MaterialTheme.typography.bodySmall
                .withFullLines()
                .copy(lineBreak = LineBreak.Heading),
        color = color,
        textAlign = TextAlign.Center,
        inlineContent = mapOf(SIGN to sign),
    )
}

@Composable
private fun Line() {
    val color = LocalNockerlColors.current.onCanvasMuted.copy(alpha = LINE_ALPHA)
    Box(modifier = Modifier.background(color))
}

private const val SIGN = "sign"

/** As thin as the lines around our cards. */
private val LINE_WIDTH = 1.dp

/** They are paler than the words between them. */
private const val LINE_ALPHA = 0.35f
