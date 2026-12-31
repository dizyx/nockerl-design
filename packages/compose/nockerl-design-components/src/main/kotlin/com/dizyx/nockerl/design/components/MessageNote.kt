package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.onFocusedBoundsChanged
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.CacheDrawScope
import androidx.compose.ui.draw.DrawResult
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.ClipOp
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.LayoutModifier
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.ResolvedTextDirection
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.ceil

/**
 * The text of a message that comes from somewhere else: its first three lines, and a button that shows all of it. One
 * wants to know that it came, and seldom reads it to the end.
 *
 * It takes any parts, and they look the same folded up.
 *
 * @param line how high a line of a normal text is.
 * @param about who has written it. A screen reader hears it behind the words of the button.
 * @param most so many lines are shown at first.
 * @param isWarm whether it belongs to a warm message, with a button in its colors, and three dots where it ends. In an
 *   inbox it is gray and just ends there.
 */
@Composable
internal fun MessageNote(
    line: Dp,
    about: String?,
    most: Int = LINES,
    isWarm: Boolean = true,
    content: @Composable () -> Unit,
) {
    var isOpen by rememberSaveable { mutableStateOf(false) }
    val place = rememberKeepsItsPlace()
    val unfolding = rememberUnfolding(isOpen, place)
    val lines = remember { FirstLines(most) }
    val button = BESIDE_BUTTON * 2 + AROUND + (if (isWarm) 18.dp else 20.dp).grownWith(18.sp)
    val dots = rememberTextMeasurer(cacheSize = 1)
    val text = remember { TextPlace() }
    Layout(
        contents =
            listOf(
                {
                    Box(
                        modifier =
                            Modifier
                                .graphicsLayer {
                                    // What nobody sees can't be tapped either.
                                    clip = lines.end != null && unfolding.part < 1f
                                    shape = ToTheEnd
                                }.onPlaced { text.now = it }
                                .onFocusedBoundsChanged { focused ->
                                    val end = lines.end
                                    // The keyboard has reached something that nobody sees.
                                    if (!isOpen && end != null && text.bottomOf(focused) > end.at) isOpen = true
                                }.drawWithCache {
                                    val end = lines.end.takeUnless { unfolding.isSeen }
                                    val hasDots = end != null && isWarm
                                    if (hasDots) endsAt(end, dots) else onDrawWithContent { drawContent() }
                                }.then(Folded(lines, unfolding, line, button)),
                    ) {
                        CompositionLocalProvider(LocalFirstLines provides lines, content = content)
                    }
                },
                {
                    val word = if (isOpen) "Show less" else "Show all"
                    // A gray one stands a little lower. Both take the same room.
                    val above = if (isWarm) BESIDE_BUTTON else BESIDE_BUTTON * 2
                    Box(modifier = Modifier.padding(top = above, bottom = BESIDE_BUTTON * 2 - above)) {
                        MoreButton(
                            words = word,
                            said = if (about == null) word else "$word: $about",
                            isOpen = isOpen,
                            ink = if (isWarm) LocalNockerlColors.current.warmWords() else Color.Unspecified,
                            isLarge = !isWarm,
                        ) { isOpen = !isOpen }
                    }
                },
            ),
        modifier = place.modifier,
        measurePolicy =
            remember(lines, unfolding, line, button) { NoteLayout(lines, unfolding, line, button, most) },
    )
}

/** Where the text stands on the screen. */
private class TextPlace {
    var now: LayoutCoordinates? = null

    fun bottomOf(focused: LayoutCoordinates?): Float {
        val here = now?.takeIf { it.isAttached }
        if (here == null || focused == null || !focused.isAttached) return 0f
        return here.localPositionOf(focused, Offset(0f, focused.size.height.toFloat())).y
    }
}

/** It ends exactly at the last line that one sees. At its sides, the ring around something in it has room. */
private object ToTheEnd : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline {
        val free = with(density) { Space.space3.toPx() }
        return Outline.Rectangle(Rect(-free, -free, size.width + free, size.height))
    }
}

/** The text is as high as what can be seen of it. Whoever only asks hears how high all of it is. */
private data class Folded(
    private val lines: FirstLines,
    private val unfolding: Unfolding,
    private val line: Dp,
    private val button: Dp,
) : LayoutModifier {
    override fun MeasureScope.measure(
        measurable: Measurable,
        constraints: Constraints,
    ): MeasureResult {
        val all = measurable.measure(constraints.copy(minHeight = 0, maxHeight = Constraints.Infinity))
        lines.look(all, line.toPx(), button.roundToPx())
        val rest = lines.end?.let { all.height - it.at } ?: 0
        unfolding.rest = rest
        return layout(all.width, all.height - unfolding.hidden(rest)) { all.place(0, 0) }
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurable: IntrinsicMeasurable,
        height: Int,
    ): Int = measurable.minIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurable: IntrinsicMeasurable,
        height: Int,
    ): Int = measurable.maxIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = measurable.minIntrinsicHeight(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = measurable.maxIntrinsicHeight(width)
}

/** The button stands below the text when there is more of it than one sees at first. */
private class NoteLayout(
    private val lines: FirstLines,
    private val unfolding: Unfolding,
    private val line: Dp,
    private val button: Dp,
    private val most: Int,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (text, more) = parts.map { it.single() }
        text.across(width).at(0, 0)
        val rest = if (text.isReal) unfolding.rest else restOf(text.height)
        if (rest == 0) return IntSize(text.width, text.height)
        val end = if (text.isReal) text.height else text.height - unfolding.hidden(rest)
        more.fit(width).at(0, end)
        // Short lines are no wider than the button, and in less room its words would break.
        return IntSize(maxOf(text.width, more.width), end + more.height)
    }

    /**
     * So much is folded up of a text that is so high. Before it exists, nobody knows where its lines are. Then this
     * takes as many as are shown, as high as the first text in it says, and it is right as soon as all of it is there.
     */
    private fun Density.restOf(whole: Int): Int {
        val end = lines.end
        if (end == null && lines.whole == whole) return 0
        val shown = end?.at ?: (most * ceil((lines.high ?: line).toPx()).toInt())
        return (whole - shown).takeIf { it > button.roundToPx() } ?: 0
    }
}

/** Three dots stand behind plain words. Anything else fades out. */
private fun CacheDrawScope.endsAt(
    end: FirstLines.End,
    measurer: TextMeasurer,
): DrawResult {
    val text = (end.text?.lines?.invoke() as? TextLines)?.text?.takeIf { end.line < it.lineCount }
    val isPlain = end.look == FirstLines.Look.DOTS && text != null && text.goesToTheRight(end.line)
    return if (isPlain) endsWithDots(end, text, measurer) else fades(end)
}

private fun TextLayoutResult.goesToTheRight(line: Int): Boolean =
    getParagraphDirection(getLineStart(line)) == ResolvedTextDirection.Ltr

private fun CacheDrawScope.endsWithDots(
    end: FirstLines.End,
    text: TextLayoutResult,
    measurer: TextMeasurer,
): DrawResult {
    val dots = measurer.measure("…", text.layoutInput.style)
    val behind = text.lastPlaceFor(dots.size.width, end.line)
    val left = end.place.x + behind
    val top = end.place.y + text.getLineBaseline(end.line) - dots.firstBaseline
    return onDrawWithContent {
        clipRect(left, end.from.toFloat(), size.width + left, size.height + 1, ClipOp.Difference) {
            this@onDrawWithContent.drawContent()
        }
        drawText(dots, topLeft = Offset(left, top))
    }
}

/** Behind the last word of a [line] that leaves so much room. */
private fun TextLayoutResult.lastPlaceFor(
    wide: Int,
    line: Int,
): Float {
    val space = layoutInput.constraints
    val room = ((if (space.hasBoundedWidth) space.maxWidth else size.width) - wide).toFloat()
    if (getLineRight(line) <= room) return getLineRight(line)
    val start = getLineStart(line)
    val middle = (getLineTop(line) + getLineBottom(line)) / 2
    val words = layoutInput.text
    // The place at the very end of a line belongs to the next one.
    var last = getOffsetForPosition(Offset(room, middle)).coerceIn(start, getLineEnd(line) - 1)
    while (last > start && getHorizontalPosition(last, usePrimaryDirection = true) > room) last--
    while (last > start && words[last - 1].isWhitespace()) last--
    return getHorizontalPosition(last, usePrimaryDirection = true)
}

private fun CacheDrawScope.fades(end: FirstLines.End): DrawResult {
    val free = Space.space3.toPx()
    val from = end.from.toFloat()
    val fade =
        if (end.look == FirstLines.Look.FADES_DOWN) {
            Brush.verticalGradient(0f to Color.Black, 1f to Color.Transparent, startY = from, endY = size.height)
        } else {
            val isLtr = layoutDirection == LayoutDirection.Ltr
            val (start, last) = if (isLtr) 0f to size.width else size.width to 0f
            Brush.horizontalGradient(STAYS to Color.Black, 1f to Color.Transparent, startX = start, endX = last)
        }
    return onDrawWithContent {
        drawIntoCanvas { it.saveLayer(Rect(-free, -free, size.width + free, size.height), Paint()) }
        drawContent()
        drawRect(
            brush = fade,
            topLeft = Offset(-free, from),
            size = Size(size.width + 2 * free, size.height - from),
            blendMode = BlendMode.DstIn,
        )
        drawIntoCanvas { it.restore() }
    }
}

/** So many lines are shown at first. */
private const val LINES = 3

/** So much of a line that fades out is still there in full. */
private const val STAYS = 0.6f

/** Above and below the button, together with what is above its words already. */
private val BESIDE_BUTTON = 2.dp
