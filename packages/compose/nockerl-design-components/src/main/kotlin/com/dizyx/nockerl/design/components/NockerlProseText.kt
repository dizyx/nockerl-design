package com.dizyx.nockerl.design.components

import android.os.Build.VERSION.SDK_INT
import android.os.Build.VERSION_CODES.VANILLA_ICE_CREAM
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.isSpecified
import androidx.compose.ui.graphics.takeOrElse
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextIndent
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import androidx.compose.ui.unit.takeOrElse
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Radius

/**
 * A text that may have **code in it**. A normal text fills everything behind such words, from the row
 * above to the row below, right up to the words beside them. Here the code has a box of its own on
 * each row, with small corners and some room. In a link it is as cyan as the link, and in gray words
 * it is gray, only a bit stronger, so that it can be read on its box.
 *
 * It also knows where it is: bold words in a [NockerlProseQuote] have the full ink, and in a [NockerlProseTask] that is
 * done, all of it is struck out.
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

/** The ink of bold words, where they have more of it than the words around them. */
internal val LocalStrongInk = compositionLocalOf { Color.Unspecified }

/** Whether the words belong to something that is done. */
internal val LocalStruckOut = compositionLocalOf { false }

/**
 * A [NockerlProseText] that can also show only its first lines.
 *
 * In a card, code is as large as the words around it, and links look like the one in the row of the card. That is so
 * wherever the text comes from, also when its styles were made outside of the card.
 *
 * @param isOneRow whether there is never a second row, also not in a text right below it. Then the box around code in a
 *   card is a little higher.
 */
@Composable
internal fun TextWithCode(
    text: AnnotatedString,
    modifier: Modifier,
    style: TextStyle,
    color: Color,
    inlineContent: Map<String, InlineTextContent>,
    maxLines: Int,
    softWrap: Boolean = true,
    isOneRow: Boolean = false,
    onTextLayout: (TextLayoutResult) -> Unit = {},
) {
    val around = color.takeOrElse { style.color.takeOrElse { LocalContentColor.current } }
    val colors = LocalNockerlColors.current
    val look = if (LocalInCard.current) (if (isOneRow) CodeLook.IN_ONE_ROW else CodeLook.IN_CARD) else CodeLook.IN_TEXT
    val boxes = remember(text) { text.spanStyles.filter { it.item.background.isSpecified && it.start < it.end } }
    val links = remember(text, look) { if (look.isInCard) text.underlined() else emptyList() }
    val strong = LocalStrongInk.current
    val isStruckOut = LocalStruckOut.current
    var layout by remember { mutableStateOf<TextLayoutResult?>(null) }
    val files = rememberFilesInText(text, look) { layout }
    val words =
        remember(text, around, colors, look, strong, isStruckOut) {
            var words = if (links.isEmpty()) text else text.withLinksOfCard(colors)
            if (strong.isSpecified) words = words.withInkForStrong(strong)
            if (isStruckOut) words = words.withLinksStruckOut()
            if (boxes.isNotEmpty()) words = words.withRoomFor(boxes, look, around, colors.onCard)
            files.written(words, colors)
        }
    // At the start of a text, the box stands at its edge, and not in front of it.
    val startsWithBox = boxes.any { it.start == 0 } && '\n' !in text
    Text(
        text = words,
        modifier =
            modifier.saysItsLines(style.lineInDp()) { layout?.let(::TextLines) }.then(files.modifier).drawBehind {
                val shown = layout ?: return@drawBehind
                for (box in boxes) drawBox(shown, box, look)
                for (link in links) drawLineBelow(shown, link.start, link.end, colors.accentPrimary)
                with(files) { draw(colors) }
            },
        color = color,
        maxLines = maxLines,
        softWrap = softWrap,
        overflow = if (maxLines == Int.MAX_VALUE) TextOverflow.Clip else TextOverflow.Ellipsis,
        inlineContent = inlineContent,
        onTextLayout = {
            layout = it
            onTextLayout(it)
        },
        style =
            style.merge(
                textIndent = if (startsWithBox) TextIndent(firstLine = look.room.em) else null,
                textDecoration = if (isStruckOut) TextDecoration.LineThrough else null,
            ),
    )
}

/** How code stands in a text, and the name of a file. */
internal enum class CodeLook(
    /** Inside of a box, at both sides of the code, for letters of 1. */
    val room: Float,
    /** In a card, a box is so much higher than its letters, above and below. */
    val beside: Float = 0f,
) {
    /** The box stays inside of its line: 2.8dp at the sides of letters of 14, and 1.5dp free above and below it. */
    IN_TEXT(room = 0.2f),

    /**
     * The box is as high as its letters, and that is nearly the whole line. So two boxes below each other don't overlap.
     * There are 4dp at the sides of letters of 12.
     */
    IN_CARD(room = 1 / 3f),

    /** The same with 2dp more above and below. */
    IN_ONE_ROW(room = 1 / 3f, beside = 1 / 6f),
    ;

    val isInCard: Boolean get() = this != IN_TEXT

    /** How large the letters of code are beside letters of 1. */
    val code: Float get() = if (isInCard) 1f else 0.86f
}

/** The links with a line below them. */
private fun AnnotatedString.underlined(): List<AnnotatedString.Range<LinkAnnotation>> =
    getLinkAnnotations(0, length).filter { it.start < it.end && it.item.isUnderlined }

private val LinkAnnotation.isUnderlined: Boolean get() = styles?.style?.textDecoration == TextDecoration.Underline

/** The same text, with its links as in the row of a card. Their line is drawn below them. */
private fun AnnotatedString.withLinksOfCard(colors: NockerlColors): AnnotatedString =
    linkInCard(colors).run {
        val plain = TextLinkStyles(style?.copy(textDecoration = null), focusedStyle, hoveredStyle, pressedStyle)
        withLinks { plain }
    }

/** A link has a line below it, and that would take the place of the one through it. So it says that it has both. */
private fun AnnotatedString.withLinksStruckOut(): AnnotatedString {
    val both = TextDecoration.combine(listOf(TextDecoration.Underline, TextDecoration.LineThrough))
    return withLinks {
        TextLinkStyles(it.style?.copy(textDecoration = both), it.focusedStyle, it.hoveredStyle, it.pressedStyle)
    }
}

/** The same text, with another [look] of the links that have a line below them. */
internal fun AnnotatedString.withLinks(look: (TextLinkStyles) -> TextLinkStyles): AnnotatedString =
    mapAnnotations { part ->
        val link = part.item as? LinkAnnotation
        val styles = link?.styles
        if (styles == null || !link.isUnderlined) return@mapAnnotations part
        val item =
            when (link) {
                is LinkAnnotation.Url -> LinkAnnotation.Url(link.url, look(styles), link.linkInteractionListener)
                is LinkAnnotation.Clickable ->
                    LinkAnnotation.Clickable(link.tag, look(styles), link.linkInteractionListener)
                else -> link
            }
        AnnotatedString.Range(item, part.start, part.end)
    }

/** The same text, with this [ink] for the bold words that have no color of their own. */
private fun AnnotatedString.withInkForStrong(ink: Color): AnnotatedString =
    mapAnnotations { part ->
        val span = part.item as? SpanStyle
        val isStrong = (span?.fontWeight ?: FontWeight.Normal) >= FontWeight.Medium
        if (span == null || !isStrong || span.color.isSpecified) return@mapAnnotations part
        AnnotatedString.Range(span.copy(color = ink), part.start, part.end)
    }

/** The same text without its backgrounds. The letters beside a box keep away from it, and the code has its color. */
private fun AnnotatedString.withRoomFor(
    boxes: List<AnnotatedString.Range<SpanStyle>>,
    look: CodeLook,
    around: Color,
    ink: Color,
): AnnotatedString {
    val more = ink.copy(alpha = MORE_INK)
    val words =
        mapAnnotations { part ->
            val span = part.item as? SpanStyle
            if (span == null || !span.background.isSpecified) return@mapAnnotations part
            val color = span.color.takeOrElse { more.compositeOver(colorAround(part, around)) }
            val size = if (look.isInCard && span.fontSize.isEm) 1.em else span.fontSize
            val code = span.copy(color = color, background = Color.Unspecified, fontSize = size)
            AnnotatedString.Range(code, part.start, part.end)
        }
    return buildAnnotatedString {
        append(words)
        for (box in boxes) {
            for (beside in listOf(box.start - 1, box.end)) {
                val space = words.spaceBeside(beside, look)
                if (space > 0) addStyle(SpanStyle(letterSpacing = space.em), beside, beside + 1)
            }
        }
    }
}

/**
 * How much wider the character at [index] is, because it stands beside a box. It gets half of that at
 * each of its sides, so a comma or a bracket needs more of it than a space does.
 */
private fun CharSequence.spaceBeside(
    index: Int,
    look: CodeLook,
): Float =
    when (val beside = getOrNull(index)) {
        null, '\n' -> 0f
        ' ' -> look.room
        // An emoji can be made of several characters, and it would fall apart.
        else -> if (beside.code < ASCII) 1.6f * look.room else 0f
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
    look: CodeLook,
) {
    for (box in layout.boxes(code.start, code.end, look)) {
        drawRoundRect(code.item.background, box.topLeft, box.size, CornerRadius(Radius.track.toPx()))
    }
}

/**
 * The box around a few words, on each of their lines.
 *
 * @param hasRoom whether the words begin and end with the room for that. Then only the places where they break need some.
 */
internal fun TextLayoutResult.boxes(
    start: Int,
    end: Int,
    look: CodeLook,
    hasRoom: Boolean = false,
): List<Rect> =
    (getLineForOffset(start)..getLineForOffset(end - 1)).mapNotNull { line ->
        val first = maxOf(start, getLineStart(line))
        val last = minOf(end, getLineEnd(line, visibleEnd = true)) - 1
        if (last < first) return@mapNotNull null
        val (one, other) = getBoundingBox(first) to getBoundingBox(last)
        val before = if (hasRoom && first == start) 0f else look.room - missingBefore(first, line, look)
        val behind = if (hasRoom && last == end - 1) 0f else look.room
        val (top, bottom) = boxIn(line, look, letters)
        Rect(
            left = minOf(one.left, other.left) - letters * before,
            top = top,
            right = maxOf(one.right, other.right) + letters * behind,
            bottom = bottom,
        )
    }

/** How large its letters are, in pixels. */
internal val TextLayoutResult.letters: Float
    get() = layoutInput.run { with(density) { style.fontSize.takeOrElse { 14.sp }.toPx() } }

/** Where a box begins and ends in a [line], from the top to the bottom. */
private fun TextLayoutResult.boxIn(
    line: Int,
    look: CodeLook,
    letters: Float,
): Pair<Float, Float> {
    if (look.isInCard) {
        val feet = getLineBaseline(line)
        return feet - letters * (ASCENT + look.beside) to feet + letters * (DESCENT + look.beside)
    }
    val (top, bottom) = getLineTop(line) to getLineBottom(line)
    val free = (bottom - top) * ROW_GAP
    return top + free to bottom - free
}

/** Since Android 15, the place where a letter begins leaves out half of the space that the one before it got. */
private fun TextLayoutResult.missingBefore(
    letter: Int,
    line: Int,
    look: CodeLook,
): Float {
    val space = if (letter > getLineStart(line)) layoutInput.text.spaceBeside(letter - 1, look) else 0f
    return if (SDK_INT >= VANILLA_ICE_CREAM) space / 2 else 0f
}

/** What stays free above and below a box, as a part of the line: 1.5dp in a line of 20. */
private const val ROW_GAP = 0.075f

/** How far Space Mono reaches above and below the feet of its letters, for letters of 1. */
private const val ASCENT = 1.12f
private const val DESCENT = 0.361f

/** So much of the full ink is in the color of the code. Gray words and links are too pale on a box without it. */
private const val MORE_INK = 0.4f

private const val ASCII = 128
