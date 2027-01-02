package com.dizyx.nockerl.design.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.toRect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Divider line between the session row and the open panel, with a 22dp x 11dp straight-sided peak. */
@Composable
internal fun SessionPanelDivider(
    motion: SessionPanelMotion,
    peakTracker: SessionPeakTracker,
    dividerColor: Color,
) {
    val linePath = remember { Path() }
    Layout(
        contents =
            listOf(
                {
                    Canvas(
                        modifier =
                            Modifier
                                .fillMaxWidth()
                                .height(LINE_HEIGHT.dp)
                                .onGloballyPositioned { peakTracker.updateLine(it) },
                    ) {
                        peakTracker.version
                        val op =
                            if (motion.isForkFlying) {
                                forkLineOpacity(motion.forkProgress).toFloat()
                            } else {
                                lineOpacity(motion.progress).toFloat()
                            }
                        if (op <= 0.001f || size.width <= 0f) return@Canvas
                        val strokePx = 1.dp.toPx()
                        val halfW = PEAK_HALF_W.dp.toPx()
                        val peakH = PEAK_HEIGHT.dp.toPx()
                        val baseY = size.height - strokePx / 2f
                        val tipY = (baseY - peakH).coerceAtLeast(strokePx / 2f)
                        val live = peakTracker.measureTipX(motion.activeAbout, halfW)
                        val tip = motion.tipX(live)
                        linePath.reset()
                        if (tip == null || size.width < halfW * 2f) {
                            linePath.moveTo(0f, baseY)
                            linePath.lineTo(size.width, baseY)
                        } else {
                            val clamped = tip.coerceIn(halfW, size.width - halfW)
                            linePath.moveTo(0f, baseY)
                            linePath.lineTo(clamped - halfW, baseY)
                            linePath.lineTo(clamped, tipY)
                            linePath.lineTo(clamped + halfW, baseY)
                            linePath.lineTo(size.width, baseY)
                        }
                        drawPath(
                            path = linePath,
                            color = dividerColor.copy(alpha = dividerColor.alpha * op),
                            style = Stroke(width = strokePx, join = StrokeJoin.Miter),
                        )
                    }
                },
            ),
        measurePolicy = DividerPaddingLayout,
    )
}

/** Applies 14dp horizontal padding below 600dp and 20dp from 600dp on, plus 2dp top padding. */
private object DividerPaddingLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val line = parts.first().singleOrNull() ?: return IntSize(0, 0)
        val isWide = width != Int.MAX_VALUE && width >= PANEL_WIDE.dp.roundToPx()
        val horiz = (if (isWide) Space.space5 else DIVIDER_SIDE_NARROW).roundToPx()
        val top = DIVIDER_TOP.roundToPx()
        line.across(width.without(horiz * 2))
        line.at(horiz, top)
        return IntSize(line.width + horiz * 2, line.height + top)
    }
}

/** Rounded pill shape whose corner radius smoothly tracks open progress in the draw phase. */
internal class PanelPillShape(
    private val cornerDp: () -> Float,
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline {
        val r = with(density) { cornerDp().dp.toPx() }.coerceIn(0f, size.minDimension / 2f)
        return Outline.Rounded(RoundRect(size.toRect(), CornerRadius(r)))
    }
}

/**
 * Lays out the pill surface in both closed and open/animating states so the session row and its action button
 * never remount when opening or closing the panel.
 */
internal class BarSurfaceLayout(
    private val isNarrow: Boolean,
    private val isThere: Boolean,
    private val hasPanel: Boolean,
    private val hasRunsOn: Boolean,
    private val motion: SessionPanelMotion,
    private val edgeWidth: EdgeWidthState,
    private val closedRowWidthPx: () -> Int,
    private val toolsWidthPx: () -> Int,
    private val widestClosed: Dp,
    private val sideInset: Dp,
    private val density: Float,
    private val onFinalViewWidthPx: ((Int) -> Unit)? = null,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val rowMeasurable = measurables[0].first()
        if (!isThere) {
            val row =
                rowMeasurable.measure(
                    Constraints(
                        minWidth = if (isNarrow && constraints.hasBoundedWidth) constraints.maxWidth else 0,
                        maxWidth = constraints.maxWidth,
                    ),
                )
            if (!isNarrow && constraints.hasBoundedWidth) edgeWidth.lastChipsW = row.width
            val wide =
                if (isNarrow) {
                    row.width
                } else {
                    maxOf(row.width, constraints.minWidth).coerceAtMost(constraints.maxWidth)
                }
            return layout(wide, row.height) {
                val startX = if (isNarrow) 0 else ((wide - row.width) / 2).coerceAtLeast(0)
                row.placeRelative(startX, 0)
            }
        }
        val dividerMeasurable = measurables[1].firstOrNull()
        val contentMeasurable = measurables[2].firstOrNull()

        val p = motion.progress.toFloat()
        val maxW = constraints.maxWidth
        val openW =
            when {
                maxW == Constraints.Infinity -> PANEL_MAX_WIDTH.dp.roundToPx()
                isNarrow -> maxW
                else -> min(maxW, PANEL_MAX_WIDTH.dp.roundToPx())
            }
        val sidePad = sideInset.roundToPx() * 2
        val toolsW = toolsWidthPx()
        val liveClosedW =
            if (isNarrow) {
                openW
            } else {
                val natural = closedRowWidthPx() + toolsW + sidePad
                val closedTarget = maxOf(natural, edgeWidth.targetForLabelPx)
                if (closedTarget > sidePad) {
                    minOf(openW, widestClosed.roundToPx(), closedTarget)
                } else {
                    minOf(openW, widestClosed.roundToPx())
                }
            }
        onFinalViewWidthPx?.invoke(max(0, liveClosedW - toolsW - sidePad - 2 * AROUND_CHIPS.roundToPx()))
        val effectiveOpenW = if (!hasPanel && motion.closingOpenWidthPx > 0) motion.closingOpenWidthPx else openW
        val pillW =
            if (isNarrow || (p >= 0.9999f && !motion.isMoving)) {
                openW
            } else {
                (liveClosedW + (effectiveOpenW - liveClosedW) * p).roundToInt().coerceIn(0, maxW)
            }

        val topRow =
            rowMeasurable.measure(
                Constraints(
                    minWidth = if (isNarrow && constraints.hasBoundedWidth) pillW else 0,
                    maxWidth = pillW,
                ),
            )
        val extraClosedBottomPx =
            if (hasRunsOn) ((BAR_AT_LABEL - BAR_INSIDE).roundToPx() * p).roundToInt() else 0
        motion.closedPillHeightDp = (topRow.height + extraClosedBottomPx) / max(density, 0.5f).toDouble()
        val divider = dividerMeasurable?.measure(Constraints.fixedWidth(pillW))
        val dividerH = divider?.height ?: 0
        val maxFrameH =
            if (constraints.hasBoundedHeight) {
                (constraints.maxHeight - topRow.height).coerceAtLeast(0)
            } else {
                Constraints.Infinity
            }
        val maxContentH =
            if (maxFrameH == Constraints.Infinity) {
                Constraints.Infinity
            } else {
                (maxFrameH - dividerH).coerceAtLeast(0)
            }

        val closingContentH = max(0, motion.closingFrameHeightPx - dividerH)
        val content =
            contentMeasurable?.measure(
                Constraints(
                    minWidth = effectiveOpenW,
                    maxWidth = effectiveOpenW,
                    minHeight = if (hasPanel) 0 else closingContentH,
                    maxHeight = if (hasPanel) maxContentH else closingContentH,
                ),
            )

        val targetFrameH =
            if (hasPanel) {
                (dividerH + (content?.height ?: 0)).also {
                    motion.closingFrameHeightPx = it
                    motion.closingOpenWidthPx = openW
                }
            } else {
                min(motion.closingFrameHeightPx, maxFrameH)
            }

        motion.updateScale(
            targetHeightDp = targetFrameH / max(density, 0.5f).toDouble(),
            widthDeltaDp = abs(effectiveOpenW - liveClosedW) / max(density, 0.5f).toDouble(),
        )

        val visibleFrameH =
            if (hasPanel && p >= 0.9999f && !motion.isMoving) {
                targetFrameH
            } else {
                (targetFrameH * p).roundToInt().coerceIn(0, maxFrameH)
            }

        val totalH = topRow.height + visibleFrameH
        val closedOffset = if (isNarrow) 0 else ((liveClosedW - topRow.width).coerceAtLeast(0)) / 2
        val startX = (closedOffset * (1f - p)).roundToInt()
        return layout(pillW, totalH) {
            topRow.placeRelative(startX, 0)
            if (visibleFrameH > 0) {
                divider?.placeRelative(0, topRow.height)
                content?.placeRelative(0, topRow.height + dividerH)
            }
        }
    }
}

/** Outer layout for the pill + upper/lower edge tags while a panel is open or closing, capping height above freeBelow / keyboard. */
internal class PanelBarLayout(
    private val isNarrow: Boolean,
    private val isUpperAway: Boolean,
    private val motion: SessionPanelMotion,
    private val edgeWidth: EdgeWidthState,
    private val freeBelow: Dp,
    private val shoulder: Dp,
    private val imeBottomPx: Int,
    private val windowHeightPx: Int,
    private val barTopInWindowPx: () -> Int,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val p = motion.progress.toFloat()
        val mostW = if (isNarrow) constraints.maxWidth else min(constraints.maxWidth, PANEL_MAX_WIDTH.dp.roundToPx())
        val leastW = if (isNarrow && constraints.hasBoundedWidth) mostW else 0

        val freeTag = Constraints(maxWidth = mostW)
        val upper = measurables.firstOrNull { it.layoutId == BarEdge.UPPER }?.measure(freeTag)
        val lower = measurables.firstOrNull { it.layoutId == BarEdge.LOWER }?.measure(freeTag)
        val closedCap = if (isNarrow) mostW else min(mostW, BAR_WIDEST.roundToPx())
        val labelW = maxOf(if (isUpperAway) 0 else upper?.width ?: 0, lower?.width ?: 0)
        edgeWidth.targetForLabelPx =
            if (labelW > 0) {
                pillWidthForEdge(
                    chipsWidth = 0,
                    labelWidth = labelW,
                    maxWidth = closedCap,
                    shoulder = shoulder.roundToPx(),
                )
            } else {
                0
            }
        edgeWidth.wasPanel = true
        val above = (upper?.height ?: 0) / 2
        val lowerHalf = (lower?.height ?: 0) / 2
        val below = lowerHalf - (lowerHalf * p).roundToInt()

        val maxPillH =
            if (constraints.hasBoundedHeight) {
                val freePx = freeBelow.roundToPx()
                val roomCap = (constraints.maxHeight - freePx - above).coerceAtLeast(0)
                val barTop = barTopInWindowPx()
                val windowCap =
                    if (windowHeightPx > 0 && barTop >= 0) {
                        val kbReserve =
                            if (imeBottomPx > 0) max(freePx, imeBottomPx + KEYBOARD_GAP.roundToPx()) else freePx
                        (windowHeightPx - barTop - kbReserve - above).coerceAtLeast(0)
                    } else {
                        Int.MAX_VALUE
                    }
                min(roomCap, windowCap)
            } else {
                Constraints.Infinity
            }

        val pill =
            measurables.first().measure(
                Constraints(
                    minWidth = leastW,
                    maxWidth = mostW,
                    minHeight = 0,
                    maxHeight = maxPillH,
                ),
            )
        val totalH = above + pill.height + below
        val flight =
            measurables
                .firstOrNull { it.layoutId == FlightOverlayId }
                ?.measure(Constraints.fixed(pill.width, totalH))
        return layout(pill.width, totalH) {
            pill.placeRelative(0, above)
            upper?.placeRelative((pill.width - upper.width) / 2, 0)
            lower?.placeRelative((pill.width - lower.width) / 2, above + pill.height - lower.height / 2)
            flight?.placeRelative(0, 0)
        }
    }
}

internal object FlightOverlayId

private val DIVIDER_SIDE_NARROW = 14.dp
private val DIVIDER_TOP = 2.dp
private val KEYBOARD_GAP = Space.space3
