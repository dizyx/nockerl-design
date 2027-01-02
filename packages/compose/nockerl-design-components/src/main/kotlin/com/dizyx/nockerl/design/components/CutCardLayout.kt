package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.max
import kotlin.math.roundToInt

internal data class CutCardPlan(
    val isBeside: Boolean,
    val openIndex: Int,
    val cutPx: Float,
    val overlapPx: Float,
    val headHeights: FloatArray,
    val sizes: FloatArray,
    val cardHigh: Float,
    val poses: List<CutHeadPose>,
)

/**
 * Unified measure and intrinsic-height policy for the scrollable page holding optional `above`
 * content and the slanted strips of [NockerlCutCard].
 *
 * One helper ([computePlan]) calculates measured name heights, head heights, closed floors, content
 * height, strip sizes, and head poses, so `measure` and `minIntrinsicHeight`/`maxIntrinsicHeight`
 * never drift.
 */
internal class CutCardPageMeasurePolicy(
    private val parts: List<NockerlCutPart>,
    private val openId: String?,
    private val closingIds: Set<String>,
    private val contentPadding: PaddingValues,
    private val viewport: CutCardViewport,
    private val scrollState: ScrollState,
    private val clock: CutCardClock,
    private val state: CutCardLayoutState,
    private val textMeasurer: TextMeasurer,
    private val nameStyle: TextStyle,
) : MultiContentMeasurePolicy {
    private val ids = parts.map { it.id }

    private fun IntrinsicMeasureScope.computePlan(
        cardWidth: Int,
        roomHigh: Float,
        strips: List<IntrinsicMeasurable>,
    ): CutCardPlan {
        val count = strips.size
        val isBeside = cardWidth >= CUT_AT_THE_SIDE.roundToPx()
        val isRtl = layoutDirection == LayoutDirection.Rtl
        val openIndex = ids.indexOf(openId)
        val cutPx = slantedCutPx(CUT_ANGLE_RAD, if (isBeside) CUT_BESIDE_HIGH.toPx() else max(1f, cardWidth.toFloat()))
        val overlapPx = max(0f, cutPx - STRIP_GAP.toPx())
        val (_, openBesideW) = cutCardBesideWidths(count, cardWidth.toFloat(), overlapPx, density)

        val headHeights = FloatArray(count)
        val leastStacks = FloatArray(count)
        val baseHeadPx = (if (isBeside) CUT_HEAD_BESIDE else CUT_HEAD_STACK).toPx()
        val baseLeastPx = CUT_LEAST_STACK.toPx()

        for (i in 0 until count) {
            val isOpen = i == openIndex
            val nameMaxW =
                cutCardNameMaxWidthPx(
                    isBeside = isBeside,
                    isOpen = isOpen,
                    cardWidePx = cardWidth.toFloat(),
                    targetStripWPx = openBesideW,
                    targetCardHighPx = CUT_BESIDE_HIGH.toPx(),
                    cutPx = cutPx,
                    density = density,
                )
            val nameH =
                textMeasurer
                    .measure(
                        text = parts[i].name,
                        style = nameStyle,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        constraints = Constraints(maxWidth = nameMaxW),
                        density = this,
                        layoutDirection = layoutDirection,
                    ).size.height
                    .toFloat()
            headHeights[i] = max(baseHeadPx, nameH + (if (isBeside) 44f else 32f) * density)
            leastStacks[i] = max(baseLeastPx, nameH + 24f * density)
        }

        // Write headHeights into state before probing strip intrinsic height so both sides use the same head.
        state.isBeside = isBeside
        state.openBesideWidthPx = openBesideW
        for (i in 0 until count) state.headHeights[i] = headHeights[i]

        val openHeadPx = if (openIndex >= 0) headHeights[openIndex] else baseHeadPx
        val openContentH =
            if (openIndex >= 0) {
                val probeW =
                    if (isBeside) {
                        (openBesideW - 2f * cutPx).roundToInt().coerceAtLeast(1)
                    } else {
                        cardWidth
                    }
                val intrinsic = strips[openIndex].maxIntrinsicHeight(probeW)
                (intrinsic - openHeadPx.roundToInt()).coerceAtLeast(0).toFloat()
            } else {
                0f
            }

        val targets =
            cutCardStripSizes(
                count = count,
                openIndex = openIndex,
                isBeside = isBeside,
                wide = cardWidth.toFloat(),
                roomHigh = roomHigh,
                openContentHigh = openContentH,
                headHigh = openHeadPx,
                leastStackPerStrip = leastStacks,
                density = density,
            )

        val poses =
            List(count) { i ->
                cutCardHeadPose(
                    index = i,
                    count = count,
                    isBeside = isBeside,
                    isOpen = i == openIndex,
                    isRtl = isRtl,
                    wide = cardWidth.toFloat(),
                    high = targets.cardHigh,
                    stripSize = targets.sizes[i],
                    cut = cutPx,
                    headHigh = headHeights[i],
                    density = density,
                )
            }

        return CutCardPlan(
            isBeside = isBeside,
            openIndex = openIndex,
            cutPx = cutPx,
            overlapPx = overlapPx,
            headHeights = headHeights,
            sizes = targets.sizes,
            cardHigh = targets.cardHigh,
            poses = poses,
        )
    }

    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        clock.frame
        val aboveMeasurables = measurables[0]
        val strips = measurables[1]
        val outerWidth = if (constraints.hasBoundedWidth) constraints.maxWidth else CUT_AT_THE_SIDE.roundToPx()
        val isRtl = layoutDirection == LayoutDirection.Rtl

        val padStart = contentPadding.calculateStartPadding(layoutDirection).roundToPx()
        val padEnd = contentPadding.calculateEndPadding(layoutDirection).roundToPx()
        val padTop = contentPadding.calculateTopPadding().roundToPx()
        val padBottom = contentPadding.calculateBottomPadding().roundToPx()
        val padLeft = if (isRtl) padEnd else padStart

        val abovePlaceables =
            aboveMeasurables.map { it.measure(Constraints(minWidth = outerWidth, maxWidth = outerWidth)) }
        val aboveH = abovePlaceables.sumOf { it.height }
        val cardWidth = (outerWidth - padStart - padEnd).coerceAtLeast(1)
        val count = strips.size
        if (count == 0) {
            val h = (padTop + aboveH + padBottom).coerceIn(constraints.minHeight, constraints.maxHeight)
            return layout(outerWidth, h) {
                var ay = padTop
                for (p in abovePlaceables) {
                    p.place(0, ay)
                    ay += p.height
                }
            }
        }

        val cardRoom =
            if (viewport.ownsScroll && viewport.roomHeightPx > 0) {
                (viewport.roomHeightPx - padTop - padBottom - aboveH).coerceAtLeast(0).toFloat()
            } else {
                0f
            }

        val plan = computePlan(cardWidth, cardRoom, strips)
        val modeChanged = clock.initialized && clock.isBeside != plan.isBeside
        state.isBeside = plan.isBeside
        state.isRtl = isRtl
        state.cutPx = plan.cutPx
        state.openIndex = plan.openIndex
        state.cardWidePx = cardWidth.toFloat()
        state.targetCardHigh = plan.cardHigh
        for (i in 0 until count) state.targetSizes[i] = plan.sizes[i]

        val openChanged = clock.initialized && clock.lastOpenId != openId
        clock.lastOpenId = openId
        if (!clock.initialized || modeChanged || openChanged || !clock.isAnimating) {
            val scrollGoal =
                if (openChanged &&
                    !modeChanged &&
                    viewport.ownsScroll &&
                    viewport.roomHeightPx > 0 &&
                    !plan.isBeside &&
                    plan.openIndex >= 0
                ) {
                    cutCardScrollGoal(
                        plan = plan,
                        cardTopY = padTop + aboveH,
                        padBottom = padBottom,
                        viewportH = viewport.roomHeightPx,
                        currentScroll = scrollState.value.toFloat(),
                        density = density,
                    )
                } else {
                    null
                }
            clock.retarget(
                ids = ids,
                sizes = plan.sizes,
                poses = plan.poses,
                openId = openId,
                closingIds = closingIds,
                cardHighTarget = plan.cardHigh.toDouble(),
                beside = plan.isBeside,
                animate = !modeChanged && openChanged,
                scrollGoal = scrollGoal,
            )
        }

        val cardTopY = padTop + aboveH
        if (plan.isBeside) {
            val curH =
                clock.cardHigh.at
                    .roundToInt()
                    .coerceAtLeast(CUT_BESIDE_HIGH.roundToPx())
            val widths = IntArray(count)
            val xs = IntArray(count)
            var cursor = 0f
            for (i in 0 until count) {
                val rawW = (clock.strips[ids[i]]?.size?.at ?: plan.sizes[i].toDouble()).toFloat()
                val x = cursor.roundToInt()
                val w = if (i == count - 1) (cardWidth - x).coerceAtLeast(1) else rawW.roundToInt().coerceAtLeast(1)
                val placedX = padLeft + if (isRtl) cardWidth - x - w else x
                xs[i] = placedX
                widths[i] = w
                cursor += rawW - plan.overlapPx
                state.stripRects[i] =
                    Rect(placedX.toFloat(), cardTopY.toFloat(), (placedX + w).toFloat(), (cardTopY + curH).toFloat())
            }
            val placeables = List(count) { i -> strips[i].measure(Constraints.fixed(widths[i], curH)) }
            val totalH = (cardTopY + curH + padBottom).coerceIn(constraints.minHeight, constraints.maxHeight)
            return layout(outerWidth, totalH) {
                var ay = padTop
                for (p in abovePlaceables) {
                    p.place(0, ay)
                    ay += p.height
                }
                for (i in 0 until count) placeables[i].place(xs[i], cardTopY)
            }
        } else {
            val heights = IntArray(count)
            val ys = IntArray(count)
            var cursor = 0f
            for (i in 0 until count) {
                val rawH = (clock.strips[ids[i]]?.size?.at ?: plan.sizes[i].toDouble()).toFloat()
                val y = cardTopY + cursor.roundToInt()
                val h = rawH.roundToInt().coerceAtLeast(1)
                ys[i] = y
                heights[i] = h
                cursor += rawH - plan.overlapPx
                state.stripRects[i] =
                    Rect(padLeft.toFloat(), y.toFloat(), (padLeft + cardWidth).toFloat(), (y + h).toFloat())
            }
            val cardBottomY = ys[count - 1] + heights[count - 1]
            val totalH = (cardBottomY + padBottom).coerceIn(constraints.minHeight, constraints.maxHeight)
            val placeables = List(count) { i -> strips[i].measure(Constraints.fixed(cardWidth, heights[i])) }
            return layout(outerWidth, totalH) {
                var ay = padTop
                for (p in abovePlaceables) {
                    p.place(0, ay)
                    ay += p.height
                }
                for (i in 0 until count) placeables[i].place(padLeft, ys[i])
            }
        }
    }

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = intrinsicHeight(measurables, width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = intrinsicHeight(measurables, width)

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = intrinsicWidth(measurables, height, min = true)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = max(CUT_AT_THE_SIDE.roundToPx(), intrinsicWidth(measurables, height, min = false))

    private fun IntrinsicMeasureScope.intrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
        min: Boolean,
    ): Int {
        val pad =
            contentPadding.calculateStartPadding(layoutDirection).roundToPx() +
                contentPadding.calculateEndPadding(layoutDirection).roundToPx()
        val aboveW =
            measurables[0].maxOfOrNull {
                if (min) it.minIntrinsicWidth(height) else it.maxIntrinsicWidth(height)
            } ?: 0
        val stripW =
            measurables[1].maxOfOrNull {
                if (min) it.minIntrinsicWidth(height) else it.maxIntrinsicWidth(height)
            } ?: 0
        return max(aboveW, stripW + pad)
    }

    private fun IntrinsicMeasureScope.intrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int {
        val aboveList = measurables[0]
        val strips = measurables[1]
        val padStart = contentPadding.calculateStartPadding(layoutDirection).roundToPx()
        val padEnd = contentPadding.calculateEndPadding(layoutDirection).roundToPx()
        val padTop = contentPadding.calculateTopPadding().roundToPx()
        val padBottom = contentPadding.calculateBottomPadding().roundToPx()
        val aboveH = aboveList.sumOf { it.maxIntrinsicHeight(width) }
        val cardW = (width - padStart - padEnd).coerceAtLeast(1)
        if (strips.isEmpty()) return padTop + aboveH + padBottom
        val plan = computePlan(cardW, roomHigh = 0f, strips = strips)
        val cardH =
            cutCardMeasuredHeightPx(
                isBeside = plan.isBeside,
                sizes = plan.sizes,
                cardHigh = plan.cardHigh,
                overlapPx = plan.overlapPx,
                minBesidePx = CUT_BESIDE_HIGH.roundToPx(),
            )
        return padTop + aboveH + cardH + padBottom
    }
}
