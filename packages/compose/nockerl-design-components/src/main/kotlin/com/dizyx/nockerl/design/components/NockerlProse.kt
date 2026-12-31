package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlMono
import com.dizyx.nockerl.design.tokens.Space

/** How large the letters of a formatted text are, and how much space there is between them. */
enum class NockerlProseDensity {
    /** For a message in a chat. Inside of a card, the letters are smaller still. */
    COMPACT,

    /** For a page. */
    COMFORTABLE,
}

/** What a formatted text is made of, as far as the space between its parts is concerned. */
enum class NockerlProseBlock {
    /** A paragraph, a picture, a line. */
    TEXT,

    /** One of the two largest headings, `h1` and `h2`. In a chat, it has more space above it than the others. */
    CHAPTER,

    /** Every other heading. */
    HEADING,

    /** A list, with or without numbers. */
    LIST,

    /** What stands in a box of its own: code, a table, a quote. */
    BOX,
}

/**
 * The look of **text that comes from a parser**, like Markdown: a style for each element, and the
 * space between them. There is no parser in it. These values go to the library of the app, and the
 * same ones to a text that is still being written. So a heading has its final size from its first
 * letter.
 *
 * [nockerlProseStyle] makes one. What needs more than values has a part of its own:
 * [NockerlProseText] for code in a line, [NockerlProseHeading], [NockerlProsePoint] and
 * [NockerlProseTask] for lists, [NockerlProseQuote] and [NockerlProseTable].
 */
@Immutable
data class NockerlProseStyle(
    /** The color of the text, for a library that asks for it. The styles without a color take it from around them. */
    val ink: Color,
    /** Paragraphs, and the points of a list. */
    val text: TextStyle,
    val h1: TextStyle,
    val h2: TextStyle,
    val h3: TextStyle,
    val h4: TextStyle,
    val h5: TextStyle,
    val h6: TextStyle,
    /** The words of a quote. */
    val quote: TextStyle,
    /** The words in a table. */
    val table: TextStyle,
    /** The words in the first row of a table. */
    val tableHead: TextStyle,
    /** The dot or the number in front of a point: gray, and as large as the text. A number is also a bit stronger. */
    val listMark: TextStyle,
    /** Code in the middle of a text. [NockerlProseText] draws the box behind it. */
    val code: SpanStyle,
    /** Bold words. In a [NockerlProseQuote] they have the full ink. */
    val strong: SpanStyle,
    /** Slanted words. */
    val emphasis: SpanStyle,
    /** Words that are struck through. */
    val deleted: SpanStyle,
    /** Links, in all their states. */
    val link: TextLinkStyles,
    /** The lines in a table, and a line between two paragraphs. */
    val line: Color,
    /** For a picture in a text. It is as wide as the text at most. */
    val pictureShape: Shape,
    /** Between two blocks. */
    val betweenBlocks: Dp,
    /** Above one of the two largest headings. */
    val aboveChapter: Dp,
    /** Above every other heading. */
    val aboveHeading: Dp,
    /** Between a heading and what belongs to it. */
    val belowHeading: Dp,
    /** Between two points of a list. */
    val betweenItems: Dp,
    /** Between two blocks inside of a point or of a quote. */
    val insideItem: Dp,
    /** How far the words of a list stand in from the left. The dots and numbers are in this space. */
    val listIndent: Dp,
    /** Around the words in a cell of a table. */
    val cell: PaddingValues,
) {
    /**
     * What stays free above a [block] that comes [after] another one. The first block of a text has
     * nothing above it, and the last one nothing below.
     */
    fun spaceAbove(
        block: NockerlProseBlock,
        after: NockerlProseBlock,
    ): Dp =
        when {
            block == NockerlProseBlock.CHAPTER -> aboveChapter
            block == NockerlProseBlock.HEADING -> aboveHeading
            after == NockerlProseBlock.CHAPTER || after == NockerlProseBlock.HEADING -> belowHeading
            else -> betweenBlocks
        }

    /**
     * The same inside of a point of a list. A box also has this space when it comes right below the
     * words, as in "Run this:" with a command. A [NockerlProseQuote] does this by itself.
     */
    fun spaceAboveInside(
        block: NockerlProseBlock,
        after: NockerlProseBlock,
    ): Dp = if (block == NockerlProseBlock.LIST && after != NockerlProseBlock.BOX) betweenItems else insideItem

    /** Between a point that ends with the block [last], and the next point. */
    fun spaceToNextItem(last: NockerlProseBlock): Dp =
        if (last == NockerlProseBlock.BOX) maxOf(insideItem, betweenItems) else betweenItems
}

/**
 * The values for a text of this [density], on the surface that it is on.
 *
 * @param density [NockerlProseDensity.COMPACT] in a chat, [NockerlProseDensity.COMFORTABLE] on a page.
 * @param ink the color of the text. Inside of a [NockerlMessage] or of a card, it is the right one by itself.
 */
@Composable
fun nockerlProseStyle(
    density: NockerlProseDensity = NockerlProseDensity.COMFORTABLE,
    ink: Color = LocalContentColor.current,
): NockerlProseStyle {
    val colors = LocalNockerlColors.current
    val type = MaterialTheme.typography
    val inCard = LocalInCard.current && density == NockerlProseDensity.COMPACT
    val indent = (if (inCard) Space.space4 else LIST_INDENT).grownWith(type.bodyMedium.fontSize)
    return remember(density, ink, colors, type, indent, inCard) {
        proseStyle(density, ink, colors, type, indent, inCard)
    }
}

internal fun proseStyle(
    density: NockerlProseDensity,
    ink: Color,
    colors: NockerlColors,
    type: Typography,
    listIndent: Dp = LIST_INDENT,
    inCard: Boolean = false,
): NockerlProseStyle {
    val inChat = density == NockerlProseDensity.COMPACT

    fun <T> pick(
        card: T,
        chat: T,
        page: T,
    ): T =
        when {
            !inChat -> page
            inCard -> card
            else -> chat
        }
    val muted = colors.onCardMuted
    val words =
        pick(
            card = type.bodySmall.copy(lineHeight = 18.sp),
            chat = type.bodyMedium,
            page = type.bodyLarge.copy(lineHeight = 26.sp),
        )
    val text = words.withFullLines()
    val small = (if (inChat) type.bodySmall else type.bodyMedium).withFullLines()
    val table = small.copy(lineHeight = if (inChat) 20.sp else 24.sp)

    fun TextStyle.asHeading() = withFullLines().copy(fontWeight = FontWeight.Medium, letterSpacing = CLOSER)

    // In a chat, the size says what is a chapter, and not the weight. So the larger a heading is, the thinner it is.
    fun TextStyle.asThin(weight: FontWeight) = withFullLines().copy(fontWeight = weight)
    val (thin, light) = FontWeight.ExtraLight to FontWeight.Light
    return NockerlProseStyle(
        ink = ink,
        text = text,
        h1 = pick(type.titleSmall.asHeading(), type.headlineMedium.asThin(thin), type.headlineMedium.asHeading()),
        h2 = pick(words.asHeading(), type.headlineSmall.asThin(thin), type.headlineSmall.asHeading()),
        h3 = pick(words.asHeading(), type.bodyLarge.asThin(light), type.titleLarge.asHeading()),
        h4 = if (inChat) words.asHeading().copy(color = muted) else type.titleMedium.asHeading(),
        h5 = small.asHeading().copy(color = muted),
        h6 = small.asHeading().copy(color = muted),
        quote = text.copy(color = muted),
        table = table,
        tableHead = table.copy(fontWeight = NockerlLabelWeight),
        listMark = text.copy(color = pick(card = colors.accentPrimary, chat = muted, page = muted)),
        code =
            SpanStyle(
                background = ink.copy(alpha = CODE_WASH),
                fontFamily = NockerlMono,
                fontWeight = FontWeight.Normal,
                // Space Mono looks larger than Outfit. So it is a bit smaller than the text around it, but not when
                // that is small already.
                fontSize = pick(card = 1.em, chat = 0.86.em, page = 0.86.em),
            ),
        strong = SpanStyle(fontWeight = FontWeight.Medium),
        emphasis = SpanStyle(fontStyle = FontStyle.Italic),
        deleted = SpanStyle(color = muted, textDecoration = TextDecoration.LineThrough),
        link = if (inChat && inCard) linkInCard(colors) else linkStyles(ink, colors),
        line = colors.divider,
        pictureShape = NockerlControlShape,
        betweenBlocks = pick(Space.space2, Space.space3, Space.space4),
        aboveChapter = pick(Space.space3, Space.space6 + Space.space1, Space.space6),
        aboveHeading = pick(Space.space3, Space.space4 + Space.space05, Space.space6),
        belowHeading = Space.space2,
        betweenItems = pick(Space.space0, Space.space1, Space.space2),
        insideItem = Space.space2,
        listIndent = listIndent,
        cell = PaddingValues(horizontal = Space.space3, vertical = Space.space2),
    )
}

private fun linkStyles(
    ink: Color,
    colors: NockerlColors,
): TextLinkStyles = linkStyles(SpanStyle(colors.linkOn(ink), fontWeight = FontWeight.Medium), colors)

/**
 * The color of a link among words with this [ink]. A little of it is in the cyan: the pure one is hard to read in some
 * places, like in a message of the user in the light theme, where it has a contrast of 4.3.
 */
internal fun NockerlColors.linkOn(
    ink: Color,
    tone: Float = LINK_TONE,
): Color = accentPrimary.copy(alpha = tone).compositeOver(ink)

/**
 * In a card, a link looks like the one in its row: as the words around it, with a cyan line below it. A [Text] can only
 * draw that line in the color of its words, and [NockerlProseText] draws it in cyan.
 */
internal fun linkInCard(colors: NockerlColors): TextLinkStyles = linkStyles(SpanStyle(colors.onCard), colors)

private fun linkStyles(
    style: SpanStyle,
    colors: NockerlColors,
): TextLinkStyles {
    val touched = SpanStyle(color = colors.accentPrimaryHi)
    return TextLinkStyles(
        style = style.copy(textDecoration = TextDecoration.Underline),
        // The keyboard has to show where it is.
        focusedStyle = SpanStyle(background = colors.accentPrimarySoft),
        hoveredStyle = touched,
        pressedStyle = touched,
    )
}

/** The words of a list keep 4dp away from the place of its dots and numbers. In a card there is no room for that. */
internal val BESIDE_MARK = Space.space1
private val LIST_INDENT = Space.space6 + BESIDE_MARK

/** The letters of a bold heading are a little closer to each other, so that large ones don't look loose. Thin ones need all of their space. */
private val CLOSER = (-0.02).em

private const val CODE_WASH = 0.1f
private const val LINK_TONE = 0.85f
