package com.dizyx.nockerl.design.components

import androidx.compose.runtime.State
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

/** Structural dimensions shared between [NockerlGroundChoice] layout, clipping, and hit testing. */
internal val CUT_STACK = 22.dp
internal val CUT_ROW = 30.dp
internal val STRIP_THIN = 58.dp
internal val STRIP_OPEN = 168.dp
internal val ROW_HIGH = 220.dp
internal val ROW_MIN_WIDTH = 560.dp
internal const val ROW_OPEN_GROW = 2.7f
internal const val ROW_OPEN_FIXED_DP = 63f
internal const val ROW_OPEN_TEXT_DP = 167f
internal const val CHOICE_ZOOM = 0.5f

internal fun rowMinWidthDp(fontScale: Float): Dp = (ROW_MIN_WIDTH.value * fontScale.coerceAtLeast(1f)).dp

internal fun rowOpenMinDp(fontScale: Float): Dp =
    (ROW_OPEN_FIXED_DP + ROW_OPEN_TEXT_DP * fontScale.coerceAtLeast(0f)).dp

internal fun rowOpenGrow(
    containerWidthPx: Float,
    overlapPx: Float,
    openMinPx: Float,
    count: Int,
): Float {
    val closed = (count - 1).coerceAtLeast(1)
    val totalSpan = containerWidthPx + closed * overlapPx
    val denom = (totalSpan - openMinPx).coerceAtLeast(1f)
    return maxOf(ROW_OPEN_GROW, closed * openMinPx / denom)
}

internal class ChoiceLayoutState(
    count: Int,
) {
    val stripRects = Array(count) { Rect.Zero }
    var isRow: Boolean = false
    var isRtl: Boolean = false
    var containerWidthPx: Int = 0
    var cutPx: Float = 0f
}

internal class GroundChoiceMeasurePolicy(
    private val state: ChoiceLayoutState,
    private val openStates: List<State<Float>>,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val count = measurables.size
        val rowMinPx = rowMinWidthDp(fontScale).roundToPx()
        val totalWidth =
            if (constraints.hasBoundedWidth) {
                constraints.maxWidth
            } else {
                rowMinPx
            }
        val isRow = totalWidth >= rowMinPx
        val isRtl = layoutDirection == LayoutDirection.Rtl
        val gapPx = STRIP_GAP.toPx()
        val cutPx = (if (isRow) CUT_ROW else CUT_STACK).toPx()
        val overlapPx = cutPx - gapPx

        state.isRow = isRow
        state.isRtl = isRtl
        state.containerWidthPx = totalWidth
        state.cutPx = cutPx

        if (isRow) {
            val rowH = ROW_HIGH.roundToPx().coerceIn(constraints.minHeight, constraints.maxHeight)
            val totalSpan = totalWidth + (count - 1) * overlapPx
            val openGrow = rowOpenGrow(totalWidth.toFloat(), overlapPx, rowOpenMinDp(fontScale).toPx(), count)
            var weightSum = 0f
            for (i in 0 until count) {
                weightSum += 1f + (openGrow - 1f) * openStates[i].value
            }
            val widths = IntArray(count)
            val xs = IntArray(count)
            var cursor = 0f
            for (i in 0 until count) {
                val weight = 1f + (openGrow - 1f) * openStates[i].value
                val rawW = totalSpan * (weight / weightSum)
                val x = cursor.roundToInt()
                val w =
                    if (i == count - 1) {
                        (totalWidth - x).coerceAtLeast(1)
                    } else {
                        rawW.roundToInt().coerceAtLeast(1)
                    }
                xs[i] = if (isRtl) totalWidth - x - w else x
                widths[i] = w
                cursor += rawW - overlapPx
                state.stripRects[i] = Rect(xs[i].toFloat(), 0f, (xs[i] + w).toFloat(), rowH.toFloat())
            }
            val placeables =
                List(count) { i ->
                    measurables[i].measure(Constraints.fixed(widths[i], rowH))
                }
            return layout(totalWidth, rowH) {
                for (i in 0 until count) {
                    placeables[i].place(xs[i], 0)
                }
            }
        } else {
            val thinPx = STRIP_THIN.toPx()
            val openPx = STRIP_OPEN.toPx()
            val heights = IntArray(count)
            val ys = IntArray(count)
            var cursor = 0f
            for (i in 0 until count) {
                val baseH = thinPx + (openPx - thinPx) * openStates[i].value
                val stripH = (baseH + cutPx).roundToInt().coerceAtLeast(1)
                val y = cursor.roundToInt()
                ys[i] = y
                heights[i] = stripH
                cursor += baseH + gapPx
                state.stripRects[i] = Rect(0f, y.toFloat(), totalWidth.toFloat(), (y + stripH).toFloat())
            }
            val totalHeight =
                (ys[count - 1] + heights[count - 1]).coerceIn(constraints.minHeight, constraints.maxHeight)
            val placeables =
                List(count) { i ->
                    measurables[i].measure(Constraints.fixed(totalWidth, heights[i]))
                }
            return layout(totalWidth, totalHeight) {
                for (i in 0 until count) {
                    placeables[i].place(0, ys[i])
                }
            }
        }
    }

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = intrinsicHeightFor(width, measurables.size)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = intrinsicHeightFor(width, measurables.size)

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = 0

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = rowMinWidthDp(fontScale).roundToPx()

    private fun IntrinsicMeasureScope.intrinsicHeightFor(
        width: Int,
        count: Int,
    ): Int =
        if (width >= rowMinWidthDp(fontScale).roundToPx()) {
            ROW_HIGH.roundToPx()
        } else {
            val closed = (count - 1).coerceAtLeast(0)
            (STRIP_OPEN + STRIP_THIN * closed + STRIP_GAP * closed + CUT_STACK).roundToPx()
        }
}

/**
 * Returns the index of the strip whose exact slanted polygon contains `(x, y)`, or `-1` when the
 * point falls in a gap between strips or outside the control.
 */
internal fun hitTestGroundStrip(
    x: Float,
    y: Float,
    rects: Array<Rect>,
    cutPx: Float,
    isRow: Boolean,
    isRtl: Boolean = false,
): Int = hitTestSlantedStrip(x = x, y = y, rects = rects, cutPx = cutPx, isRow = isRow, isRtl = isRtl)
