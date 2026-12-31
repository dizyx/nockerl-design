package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextStyle

/**
 * A **heading** in a formatted text, from `h1` to `h6`. With a screen reader, somebody can jump from one to the next.
 *
 * It has one weight, also when a parser finds bold words or a link in it. Many models put stars around a whole heading,
 * and then it would be the thickest thing in the text. A link in it keeps its color and its line.
 *
 * The space above it is [NockerlProseStyle.spaceAbove], with [NockerlProseBlock.TITLE] for the first level,
 * [NockerlProseBlock.CHAPTER] for the second one, and [NockerlProseBlock.HEADING] for the others.
 *
 * @param text the words, with links and code.
 * @param level from 1 for the title to 6.
 * @param modifier outer modifier.
 * @param style the style of the text around it.
 */
@Composable
fun NockerlProseHeading(
    text: AnnotatedString,
    level: Int,
    modifier: Modifier = Modifier,
    style: NockerlProseStyle = nockerlProseStyle(),
) {
    val words = remember(text) { text.inOneWeight() }
    NockerlProseText(text = words, modifier = modifier.semantics { heading() }, style = style.heading(level))
}

private fun NockerlProseStyle.heading(level: Int): TextStyle =
    when {
        level <= 1 -> h1
        level == 2 -> h2
        level == 3 -> h3
        level == 4 -> h4
        level == 5 -> h5
        else -> h6
    }

/** The same words without any weight of their own. */
private fun AnnotatedString.inOneWeight(): AnnotatedString {
    fun SpanStyle.plain() = copy(fontWeight = null)
    val words =
        mapAnnotations { part ->
            val span = part.item as? SpanStyle
            if (span == null) part else AnnotatedString.Range(span.plain(), part.start, part.end)
        }
    return words.withLinks {
        TextLinkStyles(it.style?.plain(), it.focusedStyle, it.hoveredStyle, it.pressedStyle)
    }
}
