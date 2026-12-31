package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.DisableSelection
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.abs
import kotlin.math.ceil

/**
 * How large the letters of the code are, in pixels. All of them are as wide as each other. So it is
 * known where every line is, and how far the longest one reaches, before any of it is drawn.
 */
@Immutable
internal class CodeLetters(
    val style: TextStyle,
    /** One letter. */
    val width: Float,
    /** One row. */
    val height: Int,
    /** The size of the font. */
    private val size: Float,
    private val measure: (String) -> Float,
) {
    private val seen = mutableMapOf<String, Float>()

    /**
     * What Space Mono does not have comes from other fonts of the phone, and is wider or narrower there.
     * This is the space that such a [sign] needs beside it, to be as wide as so many [columns].
     */
    fun spaceBeside(
        sign: String,
        columns: Int,
    ): TextUnit = seen.getOrPut(sign) { (columns * width - measure(sign.repeat(SAMPLES)) / SAMPLES) / size }.em
}

@Composable
internal fun rememberCodeLetters(style: TextStyle): CodeLetters {
    val measurer = rememberTextMeasurer(cacheSize = 1)
    val density = LocalDensity.current
    return remember(measurer, style, density) {
        val two = measurer.measure("0".repeat(SAMPLES) + "\n", style)
        CodeLetters(
            style = style,
            width = two.getLineRight(0) / SAMPLES,
            height = (two.getLineTop(1) - two.getLineTop(0)).toInt(),
            size = with(density) { style.fontSize.toPx() },
            measure = { measurer.measure(it, style).getLineRight(0) },
        )
    }
}

private const val SAMPLES = 20

/** What the box shows of the code, and how. */
@Immutable
internal class CodeView(
    val code: CodeLines,
    val rows: CodeRows,
    /** So many rows are shown. */
    val count: Int,
    val letters: CodeLetters,
    /** The number of the first line. */
    val firstNumber: Int,
    /** How much room the numbers take, or none. */
    val numbers: Dp,
    /** The rows to point out. */
    val marked: List<Int>,
    /** Whether long lines break. If not, they scroll sideways. */
    val wrap: Boolean,
)

/**
 * The code itself, with its numbers. Only the part of it that is near the screen exists, and the rest
 * is empty room of the right height. So 5,000 lines are as fast as 50.
 *
 * @param side free at the left and at the right.
 * @param end free at the right instead, when something else is there.
 * @param scroll how far it is scrolled sideways.
 * @param hasKeys whether the keyboard can stop here and scroll it sideways. Not when something around it does both.
 */
@Composable
internal fun CodeArea(
    view: CodeView,
    label: String,
    shape: Shape,
    top: Dp,
    bottom: Dp,
    side: Dp,
    end: Dp = side,
    modifier: Modifier = Modifier,
    scroll: ScrollState = rememberScrollState(),
    hasKeys: Boolean = true,
) {
    val colors = LocalNockerlColors.current
    val letters = view.letters
    val hasNumbers = view.numbers > 0.dp
    val near = rememberPartsNear(view.count, letters.height)
    // Code is written from the left to the right, everywhere.
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Row(
            modifier =
                modifier
                    .fillMaxWidth()
                    .cutTo(shape)
                    .then(near.watch)
                    .drawBehind {
                        for (row in view.marked) {
                            if (row >= view.count) continue
                            val from = top.toPx() + row * letters.height
                            val high = letters.height.toFloat()
                            drawRect(colors.accentPrimary.copy(alpha = MARK), Offset(0f, from), Size(size.width, high))
                            drawRect(colors.accentPrimary, Offset(view.numbers.toPx(), from), Size(2.dp.toPx(), high))
                        }
                    }.then(if (view.wrap || !hasKeys) Modifier else Modifier.reachedByKeys(scroll, label, shape))
                    .padding(top = top, bottom = bottom),
        ) {
            if (hasNumbers) Numbers(view, near.parts)
            val moves = if (view.wrap) Modifier else Modifier.sideways(scroll, near.isLong)
            Box(
                modifier = Modifier.weight(1f).then(moves),
            ) {
                val start = if (hasNumbers) Space.space2 else side
                val longest = remember(view.code, view.rows, letters) { view.longestRow() }
                Parts(near.parts, view.count, letters.height, width = longest, start = start, end = end) { rows ->
                    val inColor = view.code.inColor
                    val (first, last) = view.rows.line(rows.first) to view.rows.line(rows.last)
                    SideEffect { inColor?.wants(last) }
                    val words = inColor?.inLines(first..last)
                    val text = remember(view.code, view.rows, rows, view.count, words) { view.textOf(rows) }
                    Text(
                        text = text,
                        modifier = Modifier.sayingLabels(text),
                        softWrap = false,
                        style = letters.style,
                        color = colors.onCard,
                        inlineContent = labelsIn(text),
                    )
                }
            }
        }
    }
}

/** A stretched edge is drawn as a picture of all that scrolls, and nothing can draw one of 5,000 lines. */
private fun Modifier.sideways(
    state: ScrollState,
    isLong: Boolean,
): Modifier = if (isLong) horizontalScroll(state, overscrollEffect = null) else horizontalScroll(state)

/** They stay where they are when the code scrolls. Nobody wants to hear or copy them. */
@Composable
private fun Numbers(
    view: CodeView,
    near: IntRange,
) = DisableSelection {
    Parts(near, view.count, view.letters.height, Modifier.width(view.numbers).clearAndSetSemantics {}) { rows ->
        val numbers =
            rows.joinToString("\n") { row ->
                if (view.rows.start(row) == 0) "${view.rows.line(row) + view.firstNumber}" else ""
            }
        Text(
            text = numbers,
            modifier = Modifier.width(view.numbers).padding(end = Space.space3),
            style = view.letters.style,
            color = LocalNockerlColors.current.onCardMuted,
            textAlign = TextAlign.End,
            softWrap = false,
        )
    }
}

/** All rows below each other. Only the ones in the parts that are [near] exist. */
@Composable
internal fun Parts(
    near: IntRange,
    count: Int,
    height: Int,
    modifier: Modifier = Modifier,
    width: Float = 0f,
    start: Dp = 0.dp,
    end: Dp = 0.dp,
    part: @Composable (IntRange) -> Unit,
) = Layout(
    modifier = modifier.saysItsLines(with(LocalDensity.current) { height.toDp() }) { EvenLines(count, height) },
    content = {
        for (index in near) key(index) { part(index * PART..<minOf(count, (index + 1) * PART)) }
    },
) { parts, space ->
    val needed = start.roundToPx() + ceil(width).toInt() + end.roundToPx()
    val wide = if (space.hasBoundedWidth) space.maxWidth else maxOf(space.minWidth, needed)
    // Compose works out by itself how wide a text is, and with signs from several fonts it can be wrong
    // by a pixel. Then a row would break. With the free room at its end it never does.
    val placed = parts.map { it.measure(Constraints(minWidth = wide - start.roundToPx())) }
    layout(wide, minOf(count * height, HIGHEST)) {
        for ((index, part) in placed.withIndex()) {
            part.place(start.roundToPx(), (near.first + index) * PART * height)
        }
    }
}

private fun CodeView.longestRow(): Float {
    if (wrap) return 0f
    val most = (0..<rows.size).maxOfOrNull { code[rows.line(it)].width(rows.start(it), end(it)) }
    return (most ?: 0) * letters.width
}

/** Where a row ends in its line. */
private fun CodeView.end(row: Int): Int {
    val goesOn = row + 1 < rows.size && rows.line(row + 1) == rows.line(row)
    return if (goesOn) rows.start(row + 1) else code[rows.line(row)].length
}

private fun CodeView.textOf(range: IntRange): AnnotatedString {
    val first = rows.line(range.first)
    val lines = code.colored(first..rows.line(range.last))
    return buildAnnotatedString {
        for (row in range) {
            if (row > range.first) append('\n')
            val words = lines[rows.line(row) - first].subSequence(rows.start(row), end(row))
            append(words)
            if (!words.text.hasOnlyNormalLetters()) addSpaces(words.text, letters)
        }
    }
}

/** Puts every sign of the last [words] into its columns. A label has the right width already. */
internal fun AnnotatedString.Builder.addSpaces(
    words: String,
    letters: CodeLetters,
) {
    val from = length - words.length
    words.forEachSign { start, end ->
        if (words.hasLabel(start)) return@forEachSign
        val space = letters.spaceBeside(words.substring(start, end), words.columns(start, end))
        if (abs(space.value) > 0.01f) addStyle(SpanStyle(letterSpacing = space), from + start, from + end)
    }
}

/** Which parts of the code are near the screen, and what finds it out. */
private class PartsNear(
    val parts: IntRange,
    val isLong: Boolean,
    val watch: Modifier,
)

@Composable
private fun rememberPartsNear(
    rows: Int,
    height: Int,
): PartsNear {
    var near by remember { mutableStateOf(0..1) }
    val parts = (rows + PART - 1) / PART
    // A short text is there at once.
    if (parts <= FEW) return PartsNear(0..<parts, isLong = false, Modifier)
    val screen = LocalWindowInfo.current.containerSize.height
    val watch =
        Modifier.onGloballyPositioned {
            near = partsNear(hidden = -it.positionInWindow().y, screen = screen, part = PART * height, parts = parts)
        }
    return PartsNear(near.first.coerceAtMost(parts - 1)..near.last.coerceAtMost(parts - 1), isLong = true, watch)
}

/**
 * The parts on the screen, and one more at each side, so that they are there before somebody sees them.
 *
 * @param hidden how much of the code is above the screen. When it starts further down, this is less than 0.
 */
internal fun partsNear(
    hidden: Float,
    screen: Int,
    part: Int,
    parts: Int,
): IntRange {
    val first = (hidden / part).toInt() - 1
    val last = ((hidden + screen) / part).toInt() + 1
    return first.coerceIn(0, parts - 1)..last.coerceIn(0, parts - 1)
}

/** So many rows exist or don't exist together. They are few, so that a new part is ready within one frame. */
private const val PART = 20

/** With up to so many parts, all of them exist. */
private const val FEW = 10

/** Compose can't have anything higher. That is a code of about 300,000 lines. */
private const val HIGHEST = 16_777_215

/** How much cyan is on a line that is pointed out. */
private const val MARK = 0.12f
