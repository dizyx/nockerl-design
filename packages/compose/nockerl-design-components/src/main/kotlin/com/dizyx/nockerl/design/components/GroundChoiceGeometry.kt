package com.dizyx.nockerl.design.components

import androidx.compose.runtime.State
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Path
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
internal val STRIP_GAP = 3.dp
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
): Int {
    val last = rects.size - 1
    for (i in 0..last) {
        val r = rects[i]
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue
        val w = r.width
        val h = r.height
        if (w <= 0f || h <= 0f) continue
        val lx = if (isRtl) r.right - x else x - r.left
        val ly = y - r.top
        val isFirst = i == 0
        val isLast = i == last
        if (isRow) {
            val leftEdge = if (isFirst) 0f else cutPx * (1f - ly / h)
            val rightEdge = if (isLast) w else w - cutPx * (ly / h)
            if (lx >= leftEdge && lx <= rightEdge) return i
        } else {
            val topEdge = if (isFirst) 0f else cutPx * (1f - lx / w)
            val bottomEdge = if (isLast) h else h - cutPx * (lx / w)
            if (ly >= topEdge && ly <= bottomEdge) return i
        }
    }
    return -1
}

/** Builds the slanted strip polygon with rounded outer corners at [inset] from the strip box. */
internal fun stripPath(
    width: Float,
    height: Float,
    cut: Float,
    isRow: Boolean,
    isFirst: Boolean,
    isLast: Boolean,
    inset: Float,
    cornerRadius: Float,
    isRtl: Boolean = false,
): Path {
    val l = inset
    val t = inset
    val r = (width - inset).coerceAtLeast(l)
    val b = (height - inset).coerceAtLeast(t)
    val cr = (cornerRadius - inset).coerceAtLeast(0f).coerceAtMost(minOf(r - l, b - t) * 0.5f)
    val c = cut.coerceAtMost(if (isRow) (r - l) else (b - t))
    val path = Path()
    if (isRow) {
        if (!isRtl) {
            val tlX = if (isFirst) l else l + c
            val brX = if (isLast) r else r - c
            if (isFirst && cr > 0f) {
                path.moveTo(l, t + cr)
                path.arcTo(Rect(l, t, l + 2f * cr, t + 2f * cr), 180f, 90f, false)
            } else {
                path.moveTo(tlX, t)
            }
            if (isLast && cr > 0f) {
                path.lineTo(r - cr, t)
                path.arcTo(Rect(r - 2f * cr, t, r, t + 2f * cr), 270f, 90f, false)
                path.lineTo(r, b - cr)
                path.arcTo(Rect(r - 2f * cr, b - 2f * cr, r, b), 0f, 90f, false)
            } else {
                path.lineTo(r, t)
                path.lineTo(brX, b)
            }
            if (isFirst && cr > 0f) {
                path.lineTo(l + cr, b)
                path.arcTo(Rect(l, b - 2f * cr, l + 2f * cr, b), 90f, 90f, false)
            } else {
                path.lineTo(l, b)
            }
            path.close()
        } else {
            val trX = if (isFirst) r else r - c
            val blX = if (isLast) l else l + c
            if (isLast && cr > 0f) {
                path.moveTo(l, t + cr)
                path.arcTo(Rect(l, t, l + 2f * cr, t + 2f * cr), 180f, 90f, false)
            } else {
                path.moveTo(l, t)
            }
            if (isFirst && cr > 0f) {
                path.lineTo(r - cr, t)
                path.arcTo(Rect(r - 2f * cr, t, r, t + 2f * cr), 270f, 90f, false)
                path.lineTo(r, b - cr)
                path.arcTo(Rect(r - 2f * cr, b - 2f * cr, r, b), 0f, 90f, false)
            } else {
                path.lineTo(trX, t)
                path.lineTo(r, b)
            }
            if (isLast && cr > 0f) {
                path.lineTo(l + cr, b)
                path.arcTo(Rect(l, b - 2f * cr, l + 2f * cr, b), 90f, 90f, false)
            } else {
                path.lineTo(blX, b)
            }
            path.close()
        }
    } else {
        val tlY = if (isFirst) t else t + c
        val brY = if (isLast) b else b - c
        if (isFirst && cr > 0f) {
            path.moveTo(l, t + cr)
            path.arcTo(Rect(l, t, l + 2f * cr, t + 2f * cr), 180f, 90f, false)
            path.lineTo(r - cr, t)
            path.arcTo(Rect(r - 2f * cr, t, r, t + 2f * cr), 270f, 90f, false)
        } else {
            path.moveTo(l, tlY)
            path.lineTo(r, t)
        }
        if (isLast && cr > 0f) {
            path.lineTo(r, b - cr)
            path.arcTo(Rect(r - 2f * cr, b - 2f * cr, r, b), 0f, 90f, false)
            path.lineTo(l + cr, b)
            path.arcTo(Rect(l, b - 2f * cr, l + 2f * cr, b), 90f, 90f, false)
        } else {
            path.lineTo(r, brY)
            path.lineTo(l, b)
        }
        path.close()
    }
    return path
}
