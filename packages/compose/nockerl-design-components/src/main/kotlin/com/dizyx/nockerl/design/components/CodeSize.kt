package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.LayoutModifier
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import kotlin.math.ceil

/** Something that knows how high it will be, before any of it exists. */
internal interface EarlySize {
    /** So wide that nothing in it has to break, in pixels. */
    val widest: Int

    fun height(
        width: Int,
        isOpen: Boolean,
    ): Int
}

/**
 * How the code breaks into rows and how high that is, for any width and before any of it exists. That
 * works because all letters are as wide, and all rows as high, as each other.
 */
internal class CodeSize(
    val code: CodeLines,
    val letters: CodeLetters,
    /** How much room the numbers take, or none. */
    val numbers: Dp,
    /** So many rows are shown at first. */
    val most: Int,
    /** Free beside the code, at both ends of a line together, in pixels. */
    private val beside: Float,
    /** Free above and below the code together, in pixels. */
    private val around: Int,
    /** How high "Show all" is, in pixels. */
    private val showAll: Int,
) : EarlySize {
    private var last: Pair<Int?, CodeRows>? = null

    /** The rows in so many pixels, or in any number of them when long lines don't break. */
    fun rows(width: Int?): CodeRows {
        val inRow = width?.let { ((it - beside) / letters.width).toInt() }
        last?.let { (known, rows) -> if (known == inRow) return rows }
        return rowsOf(code, inRow).also { last = inRow to it }
    }

    fun isCut(rows: CodeRows): Boolean = rows.size > most

    fun shown(
        rows: CodeRows,
        isOpen: Boolean,
    ): Int = if (isCut(rows) && !isOpen) most else rows.size

    override fun height(
        width: Int,
        isOpen: Boolean,
    ): Int {
        val rows = rows(width)
        return around + shown(rows, isOpen) * letters.height + if (isCut(rows)) showAll else 0
    }

    override val widest: Int by lazy {
        val longest = (0..<code.size).maxOf { code[it].width(0, code[it].length) }
        ceil(longest * letters.width + beside).toInt()
    }
}

@Composable
internal fun rememberCodeSize(
    head: CodeHead,
    code: CodeLines,
    firstNumber: Int?,
    maxLines: Int,
): CodeSize {
    val type = MaterialTheme.typography.bodySmall
    val line = head.line
    val letters = rememberCodeLetters(remember(type, line) { type.copy(lineHeight = line).nockerlMono() })
    val measurer = rememberTextMeasurer(cacheSize = 1)
    val showAll = showAllStyle()
    return with(LocalDensity.current) {
        // There is always room for two digits.
        val digits = firstNumber?.let { maxOf(2, "${it + code.size - 1}".length) }
        val numbers = if (digits == null) 0.dp else (digits * letters.width).toDp() + Space.space3 * 2
        val start = if (digits == null) head.side else numbers + Space.space2
        remember(code, letters, numbers, maxLines, start, head.end, head.aboveCode, head.belowCode, showAll) {
            CodeSize(
                code = code,
                letters = letters,
                numbers = numbers,
                most = maxLines.coerceAtLeast(1),
                beside = start.toPx() + head.end.toPx(),
                around = head.aboveCode.roundToPx() + head.belowCode.roundToPx(),
                showAll =
                    EDGE.roundToPx() + 2 * head.besideShowAll.roundToPx() + measurer.measure("S", showAll).size.height,
            )
        }
    }
}

/**
 * What is in a [BoxWithConstraints] only exists once its width is known. So Compose crashes when a parent
 * asks before that how high it would like to be, like a row with a line beside it that is as high as
 * the row. The code knows it, and this says it.
 */
internal data class AnswersEarly(
    private val size: EarlySize,
    private val unfolding: Unfolding,
) : LayoutModifier {
    private fun heightIn(width: Int): Int {
        val open = size.height(width, isOpen = true)
        return open - unfolding.hidden(rest = open - size.height(width, isOpen = false))
    }

    override fun MeasureScope.measure(
        measurable: Measurable,
        constraints: Constraints,
    ): MeasureResult {
        val box = measurable.measure(constraints)
        return layout(box.width, box.height) { box.placeRelative(0, 0) }
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurable: IntrinsicMeasurable,
        height: Int,
    ): Int = size.widest

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurable: IntrinsicMeasurable,
        height: Int,
    ): Int = size.widest

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = heightIn(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = heightIn(width)
}
