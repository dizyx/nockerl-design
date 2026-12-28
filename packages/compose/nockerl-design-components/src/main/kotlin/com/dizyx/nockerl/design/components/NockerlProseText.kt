package com.dizyx.nockerl.design.components

import android.os.Build.VERSION.SDK_INT
import android.os.Build.VERSION_CODES.VANILLA_ICE_CREAM
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.isSpecified
import androidx.compose.ui.graphics.takeOrElse
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextIndent
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.takeOrElse
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Radius

/**
 * A text that may have **code in it**. A normal text fills everything behind such words, from the row
 * above to the row below, right up to the words beside them. Here the code has a box of its own on
 * each row, with small corners and some room. In a link it is as cyan as the link, and in gray words
 * it is gray, only a bit stronger, so that it can be read on its box.
 *
 * What is code says [NockerlProseStyle.code]. Without any, this is a normal text.
 *
 * @param text the text, with its links, bold words and code.
 * @param modifier outer modifier.
 * @param style one of the styles in [NockerlProseStyle].
 * @param color another color than the one from [style], or from around the text.
 * @param inlineContent what stands between the words, like a picture. See [Text].
 */
@Composable
fun NockerlProseText(
    text: AnnotatedString,
    modifier: Modifier = Modifier,
    style: TextStyle = LocalTextStyle.current,
    color: Color = Color.Unspecified,
    inlineContent: Map<String, InlineTextContent> = emptyMap(),
) = TextWithCode(text, modifier, style, color, inlineContent, maxLines = Int.MAX_VALUE)

/** A [NockerlProseText] that can also show only its first lines. */
@Composable
internal fun TextWithCode(
    text: AnnotatedString,
    modifier: Modifier,
    style: TextStyle,
    color: Color,
    inlineContent: Map<String, InlineTextContent>,
    maxLines: Int,
) {
    val around = color.takeOrElse { style.color.takeOrElse { LocalContentColor.current } }
    val ink = LocalNockerlColors.current.onCard
    val boxes = remember(text) { text.spanStyles.filter { it.item.background.isSpecified && it.start < it.end } }
    val words = remember(text, around, ink) { if (boxes.isEmpty()) text else text.withRoomFor(boxes, around, ink) }
    var layout by remember { mutableStateOf<TextLayoutResult?>(null) }
    // At the start of a text, the box stands at its edge, and not in front of it.
    val startsWithBox = boxes.any { it.start == 0 } && '\n' !in text
    Text(
        text = words,
        modifier =
            modifier.drawBehind {
                val letters = style.fontSize.takeOrElse { 14.sp }.toPx()
                layout?.let { for (box in boxes) drawBox(it, box, letters) }
            },
        color = color,
        maxLines = maxLines,
        overflow = if (maxLines == Int.MAX_VALUE) TextOverflow.Clip else TextOverflow.Ellipsis,
        inlineContent = inlineContent,
        onTextLayout = { layout = it },
        style = if (startsWithBox) style.copy(textIndent = TextIndent(firstLine = ROOM.em)) else style,
    )
}

/** The same text without its backgrounds. The letters beside a box keep away from it, and the code has its color. */
private fun AnnotatedString.withRoomFor(
    boxes: List<AnnotatedString.Range<SpanStyle>>,
    around: Color,
    ink: Color,
): AnnotatedString {
    val more = ink.copy(alpha = MORE_INK)
    val words =
        mapAnnotations { part ->
            val span = part.item as? SpanStyle
            if (span == null || !span.background.isSpecified) return@mapAnnotations part
            val color = span.color.takeOrElse { more.compositeOver(colorAround(part, around)) }
            AnnotatedString.Range(span.copy(color = color, background = Color.Unspecified), part.start, part.end)
        }
    return buildAnnotatedString {
        append(words)
        for (box in boxes) {
            for (beside in listOf(box.start - 1, box.end)) {
                val space = words.spaceBeside(beside)
                if (space > 0) addStyle(SpanStyle(letterSpacing = space.em), beside, beside + 1)
            }
        }
    }
}

/**
 * How much wider the character at [index] is, because it stands beside a box. It gets half of that at
 * each of its sides, so a comma or a bracket needs more of it than a space does.
 */
private fun CharSequence.spaceBeside(index: Int): Float =
    when (val beside = getOrNull(index)) {
        null, '\n' -> 0f
        ' ' -> ROOM
        // An emoji can be made of several characters, and it would fall apart.
        else -> if (beside.code < ASCII) 1.6f * ROOM else 0f
    }

/** The color of the words that the code is a part of: of a link, of struck-out words, or of the whole text. */
private fun AnnotatedString.colorAround(
    code: AnnotatedString.Range<*>,
    text: Color,
): Color {
    val link =
        getLinkAnnotations(code.start, code.end)
            .lastOrNull()
            ?.item
            ?.styles
            ?.style
            ?.color
    val span = spanStyles.lastOrNull { it.start <= code.start && it.end >= code.end && it.item.color.isSpecified }
    return link?.takeIf { it.isSpecified } ?: span?.item?.color ?: text
}

private fun DrawScope.drawBox(
    layout: TextLayoutResult,
    code: AnnotatedString.Range<SpanStyle>,
    letters: Float,
) {
    val room = letters * ROOM
    for (line in layout.getLineForOffset(code.start)..layout.getLineForOffset(code.end - 1)) {
        val first = maxOf(code.start, layout.getLineStart(line))
        val last = minOf(code.end, layout.getLineEnd(line, visibleEnd = true)) - 1
        if (last < first) continue
        val (one, other) = layout.getBoundingBox(first) to layout.getBoundingBox(last)
        val left = minOf(one.left, other.left) - room + letters * layout.missingBefore(first, line)
        val right = maxOf(one.right, other.right) + room
        val height = layout.getLineBottom(line) - layout.getLineTop(line)
        drawRoundRect(
            color = code.item.background,
            topLeft = Offset(left, layout.getLineTop(line) + height * ROW_GAP),
            size = Size(right - left, height * (1 - 2 * ROW_GAP)),
            cornerRadius = CornerRadius(Radius.track.toPx()),
        )
    }
}

/** Since Android 15, the place where a letter begins leaves out half of the space that the one before it got. */
private fun TextLayoutResult.missingBefore(
    letter: Int,
    line: Int,
): Float {
    val space = if (letter > getLineStart(line)) layoutInput.text.spaceBeside(letter - 1) else 0f
    return if (SDK_INT >= VANILLA_ICE_CREAM) space / 2 else 0f
}

/** Inside of a box, at both sides of the code: 2.8dp beside letters of 14. */
private const val ROOM = 0.2f

/** What stays free above and below a box, as a part of the line: 1.5dp in a line of 20. */
private const val ROW_GAP = 0.075f

/** So much of the full ink is in the color of the code. Gray words and links are too pale on a box without it. */
private const val MORE_INK = 0.4f

private const val ASCII = 128
