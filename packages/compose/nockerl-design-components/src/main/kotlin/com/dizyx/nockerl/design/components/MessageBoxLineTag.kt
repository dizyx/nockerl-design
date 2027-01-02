package com.dizyx.nockerl.design.components

import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import kotlin.math.max
import kotlin.math.min

/**
 * A small label on the line of the message box. It lies on the line and covers the piece behind it. While the line
 * moves, it rides along.
 *
 * @param edge its color, usually the one of the line.
 * @param short stands in the place of the [words] when those have no room.
 * @param time stands behind the words, and an arrow takes its place while the box is open for this tag.
 * @param cross at its end, with the area for a finger. The arrow takes its place, too.
 * @param opens what the box opens for this tag.
 * @param isLive whether somebody can use it.
 * @param isAtEnd whether it stands at the end of the line, and grows toward the middle.
 * @param canEndEarly whether its words end with "…" when they have too little room. Otherwise only its sign is left.
 */
@Composable
internal fun LineTag(
    state: MessageBoxState,
    tag: TagState<*>,
    touches: MutableInteractionSource,
    modifier: Modifier,
    words: @Composable () -> Unit,
    edge: Color = LocalNockerlColors.current.accentPrimary,
    sign: @Composable () -> Unit = {},
    besideSign: Dp = BESIDE_TAG_SIGN,
    short: @Composable () -> Unit = {},
    time: @Composable () -> Unit = {},
    cross: @Composable () -> Unit = {},
    opens: BoxContent? = null,
    isLive: Boolean = tag.isWanted,
    isAtEnd: Boolean = false,
    canEndEarly: Boolean = true,
) {
    val gray = LocalNockerlColors.current.onChromeMuted
    val arrow = @Composable { if (opens != null) TagSign(ChevronSign, gray, grows = false) }
    val reach = Reach.of(state.isOpen)
    val isOpen = opens != null && state.isOpenFor(opens)
    Layout(
        contents = listOf(sign, words, short, time, arrow, cross),
        modifier =
            Modifier
                .passesFocusOn(state, tag, isLive)
                .focusRequester(tag.focus)
                .then(modifier)
                .shape(state, tag, touches, edge, reach, isAtEnd),
        measurePolicy = TagLayout(state, tag, reach, besideSign, isOpen, isAtEnd, canEndEarly),
    )
}

/** @param isOpen whether the box is open for this tag. */
private class TagLayout(
    private val state: MessageBoxState,
    private val tag: TagState<*>,
    private val reach: Reach,
    private val besideSign: Dp,
    private val isOpen: Boolean,
    private val isAtEnd: Boolean,
    private val canEndEarly: Boolean,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val (sign, words, short, time, arrow) = measurables.map { it.firstOrNull() }
        val cross = measurables[AT_END].firstOrNull()
        val free = Constraints()
        val beside = Reach.BESIDE.roundToPx()
        val edge = FROM_EDGE.roundToPx()

        val (mark, clock) = sign?.measure(free) to time?.measure(free)
        val chevron = arrow?.measure(free)
        val withSign = if (mark == null) 0 else mark.width + besideSign.roundToPx()
        val (withArrow, plain) = withArrow(chevron?.width) to plain(hasCross = cross != null)
        val room = constraints.maxWidth - 2 * beside
        val forPlain = room - edge - withSign - plain
        val forArrow = room - edge - withSign - withArrow
        val isUp = state.isUpFor(tag) >= 0.05

        // First all of the words, then their number, and without room for that the tag goes back into the line. Words
        // without a number end with "…", and at last only the sign is left.
        fun fitting(most: Int) =
            listOfNotNull(words, short).firstOrNull {
                it.maxIntrinsicWidth(Constraints.Infinity) <=
                    most
            }

        fun canCut(most: Int) = short == null && canEndEarly && (mark == null || most >= LEAST_TAG_WORDS.roundToPx())

        fun cut(most: Int) = words?.measure(Constraints(maxWidth = most.coerceAtLeast(0)))

        // The arrow only comes when there is room for it. Words that end with "…" anyway give it a few of their letters,
        // and so do the ones of a notice, because the open box has all of them.
        val opens = isOpen && chevron != null
        val withIt = if (opens) fitting(forArrow) else null
        val fits = withIt ?: fitting(forPlain)
        val givesRoom = opens && withIt == null && (fits == null || tag === state.notice) && canCut(forArrow)
        val hasRoom = fits != null || short == null
        val label =
            when {
                givesRoom -> cut(forArrow)
                fits != null -> fits.measure(free)
                canCut(forPlain) -> cut(forPlain)
                else -> short?.measure(free)
            }
        val before = edge + if (label == null) mark?.width ?: 0 else withSign + label.width
        val withTime = if (clock == null) 0 else BEFORE_TIME.roundToPx() + clock.width
        val hasTime = clock != null && before + withTime + plain <= room
        val closed = before + (if (hasTime) withTime else 0) + plain
        val hasArrow = opens && before + withArrow <= room
        val open = if (hasArrow) before + withArrow else closed
        tag.measured(
            closed = inDp(closed),
            open = inDp(open),
            hasRoom = hasRoom,
            hasArrow = hasArrow,
            keepOpen = !isOpen && isUp,
            snapOpen = !isUp,
        )

        val high = max(22.dp.roundToPx(), max(label?.height ?: 0, mark?.height ?: 0) + 4.dp.roundToPx())
        val (above, below) = reach.above.roundToPx() to reach.below.roundToPx()
        val wide = constraints.constrainWidth((if (isOpen) open else closed) + 2 * beside)
        val whole = above + high + below
        // Where a tap on the words does something, too, a short tag leaves half of itself to them.
        val finger = 48.dp.roundToPx().let { if (chevron == null) it else min(it, wide / 2) }
        val dismiss = cross?.measure(Constraints.fixed(finger, whole))
        return layout(wide, whole) {
            state.frame
            val now = state.widthOf(tag).dp.roundToPx()
            val from = if (isAtEnd) wide - beside - now else beside
            val (seen, isUp) = tag.words to state.isUpFor(tag)
            val shown = isUp * tag.arrowPart
            val gives = 1 - softly(shown, 0.02, 0.3)

            // The time, the cross and the arrow stand at the end of the tag, wherever that is right now.
            fun Placeable.at(
                x: Int,
                alpha: Double,
            ) = placeRelativeWithLayer(x, above + (high - height) / 2) { this.alpha = alpha.toFloat() }
            mark?.at(from + edge, seen)
            label?.at(from + edge + withSign, seen)
            if (clock != null && hasTime) {
                clock.at(from + now - plain - clock.width, gives * softly(tag.part, 0.86, 1.0))
            }
            chevron?.at(from + now - BEHIND_ARROW.roundToPx() - chevron.width, softly(shown, 0.55, 0.95))
            dismiss?.placeRelativeWithLayer(from + now + beside - dismiss.width, 0) { alpha = (gives * seen).toFloat() }
        }
    }

    /** So wide it is with all of its words, and without the time. */
    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = wide(measurables, hasWords = true)

    /** And so wide with nothing but its sign. */
    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = wide(measurables, hasWords = false)

    private fun Density.wide(
        parts: List<List<IntrinsicMeasurable>>,
        hasWords: Boolean,
    ): Int {
        val (sign, words, short) = parts.map { it.firstOrNull()?.maxIntrinsicWidth(Constraints.Infinity) }
        val text = if (hasWords) words else short
        val withWords = if (text == null) 0 else text + if (sign == null) 0 else besideSign.roundToPx()
        val atEnd = plain(hasCross = parts[AT_END].isNotEmpty())
        return 2 * Reach.BESIDE.roundToPx() + FROM_EDGE.roundToPx() + (sign ?: 0) + withWords + atEnd
    }

    /** What stands behind the words while the box is open for it. */
    private fun Density.withArrow(arrow: Int?): Int =
        if (arrow == null) 0 else BEFORE_ARROW.roundToPx() + arrow + BEHIND_ARROW.roundToPx()

    /** And while it is not: the cross, when there is one. */
    private fun Density.plain(hasCross: Boolean): Int =
        FROM_EDGE.roundToPx() + if (hasCross) BESIDE_CROSS.roundToPx() + CROSS.roundToPx() else 0

    private fun Density.inDp(pixels: Int): Double = pixels / density.toDouble()

    /** The place of the cross in the list of contents. */
    private companion object {
        const val AT_END = 5
    }
}

/** The ground and the edge of a tag, with its words in it, and a ring for the keyboard around it. */
@Composable
private fun Modifier.shape(
    state: MessageBoxState,
    tag: TagState<*>,
    touches: MutableInteractionSource,
    edge: Color,
    reach: Reach,
    isAtEnd: Boolean,
): Modifier {
    val isPressed by touches.collectIsPressedAsState()
    val isReached by touches.collectIsFocusedAsState()
    val colors = LocalNockerlColors.current
    val plain = colors.chromeSurface
    val ground = if (isPressed) colors.onChrome.copy(alpha = PRESSED).compositeOver(plain) else plain
    return drawWithContent {
        state.frame
        val thick = NockerlFloatingBorderWidth.toPx()
        val pill = pill(tag.part, state.widthOf(tag), thick, reach, isAtEnd)
        val inside = pill.deflate(thick / 2)
        drawRoundRect(ground, inside.topLeft, inside.size, CornerRadius(inside.height / 2))
        clipRect(pill.left, pill.top, pill.right, pill.bottom) { this@drawWithContent.drawContent() }
        drawAround(edge, inside, thick)
        if (isReached) drawAround(colors.accentPrimary, pill.inflate(4.dp.toPx()), 2.dp.toPx())
    }
}

/** Where the tag is. At first it is as thin as the line that it comes out of, and lies on it. */
private fun DrawScope.pill(
    part: Double,
    width: Double,
    thick: Float,
    reach: Reach,
    isAtEnd: Boolean,
): Rect {
    val (above, beside) = reach.above.roundToPx() to Reach.BESIDE.roundToPx()
    val whole = size.height - above - reach.below.roundToPx()
    val high = max(thick, whole * softly(part, 0.0, 0.6).toFloat())
    val wide = width.dp.toPx()
    val isRight = isAtEnd == (layoutDirection == LayoutDirection.Ltr)
    val left = if (isRight) size.width - beside - wide else beside.toFloat()
    val top = above + (whole - high) / 2 + thick / 2 * (1 - part.toFloat())
    return Rect(Offset(left, top), Size(wide, high))
}

private fun DrawScope.drawAround(
    color: Color,
    area: Rect,
    thick: Float,
) = drawRoundRect(color, area.topLeft, area.size, CornerRadius(area.height / 2), style = Stroke(thick))

/** @param grows with the letters. An arrow keeps its size. */
@Composable
internal fun TagSign(
    sign: ImageVector,
    color: Color,
    size: Dp = 12.dp,
    grows: Boolean = true,
) = Icon(sign, contentDescription = null, Modifier.size(if (grows) size.grownWith(12.sp) else size), tint = color)

@Composable
internal fun TagText(
    text: String,
    style: TextStyle,
    color: Color,
) = Text(
    text = text,
    modifier = Modifier.clearAndSetSemantics {},
    color = color,
    style = style,
    maxLines = 1,
    softWrap = false,
    overflow = TextOverflow.Ellipsis,
)

internal val TagStyle: TextStyle
    @Composable get() =
        MaterialTheme.typography.bodySmall
            .copy(lineHeight = 18.sp, fontWeight = NockerlLabelWeight)
            .withFullLines()

/** How much of the color of the words lies over a tag while a finger is on it. */
private const val PRESSED = 0.1f

/** Inside of a tag: at both of its ends, before the time, around the arrow, and around the cross. */
internal val FROM_EDGE = 11.dp

/** Between the sign and the words. */
internal val BESIDE_TAG_SIGN = 6.dp
private val BEFORE_TIME = 9.dp
private val BEFORE_ARROW = 13.dp
private val BEHIND_ARROW = 9.dp
private val BESIDE_CROSS = 8.dp
internal val CROSS = 11.dp

/** How much wider a tag is with its arrow than without it, in pixels. */
internal fun Density.arrowExtra(hasCross: Boolean): Int =
    BEFORE_ARROW.roundToPx() + 12.dp.roundToPx() + BEHIND_ARROW.roundToPx() -
        FROM_EDGE.roundToPx() - if (hasCross) BESIDE_CROSS.roundToPx() + CROSS.roundToPx() else 0

/** Less than this of its words would look like a mistake. */
internal val LEAST_TAG_WORDS = 34.dp

/**
 * What a finger can hit: a tag is 22 high, and this lies around it, so that it has 48. In an open box something else
 * begins right below it. Beside it, it has half of the way to the next tag.
 */
internal enum class Reach(
    val above: Dp,
    val below: Dp,
) {
    CLOSED(above = 16.dp, below = 10.dp),
    OPEN(above = 26.dp, below = 0.dp),
    ;

    companion object {
        val BESIDE = 4.dp

        fun of(isOpen: Boolean) = if (isOpen) OPEN else CLOSED
    }
}

/** How far below its upper end the middle of a tag is that is so high, with everything around it. */
internal fun Density.tagMiddle(
    height: Int,
    reach: Reach,
): Int {
    val above = reach.above.roundToPx()
    return above + (height - above - reach.below.roundToPx()) / 2
}
