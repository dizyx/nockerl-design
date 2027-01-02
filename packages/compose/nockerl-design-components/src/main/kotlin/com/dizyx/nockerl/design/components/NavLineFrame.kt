package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp

/**
 * The page and the line around it. A wide screen has the line at its side, and a small one across its top. Only the strip
 * with the signs belongs to the line, but it lies above the page, because its peak reaches into that. Across the top, a
 * finger on the peak belongs to the line as well.
 *
 * Between the two is what catches a tap beside the names when they lie above the page.
 *
 * @param grown how much larger the signs are, with large letters.
 */
internal class NavLineFrame(
    private val model: NavLineModel,
    private val all: NavSigns,
    private val open: Set<String>,
    private val grown: Float,
    private val insets: WindowInsets,
) : TakesAllRoom() {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val (width, height) = widthIn(constraints) to heightIn(constraints)
        val room = all.roomOn(screen(width, height), open)
        // It only tells the line. It must not be measured again because of what the line does with that.
        Snapshot.withoutReadObservation { model.stands(room) }
        // While the line goes out beside the page, that gets narrower with each picture. Otherwise nobody touches it.
        val out = if (room.isBeside) (room.outBase - room.base) * model.outPart else 0.0
        val begins = (room.strip + out).dp.roundToPx()
        // Pulled out, the peak belongs to it, too. A tap there pushes it back.
        val reach =
            when {
                model.isAll -> room.allBase
                model.isOut -> room.outBase
                else -> null
            }
        val strip = (reach?.plus(NAV_PEAK_DEEP) ?: room.strip).dp.roundToPx()
        val isSide = room.shape == NavLineShape.SIDE
        val (left, top) = if (isSide) begins to 0 else 0 to begins
        val (pages, seconds, catchers, lines, peaks) = measurables

        val part = if (seconds.isEmpty()) 0.0 else model.second.part
        val two = room.screen.twoPages(from = left.toDp().value.toDouble(), part)
        val pageWidth = maxOf(0, two.firstEnds.dp.roundToPx() - left)
        val page = pages.map { it.measure(Constraints.fixed(pageWidth, maxOf(0, height - top))) }
        val above = maxOf(NAV_AROUND_SECOND, room.screen.top)
        val high = room.screen.height - above - maxOf(NAV_AROUND_SECOND, room.screen.bottom)
        val card = Constraints.fixed(two.secondWide.dp.roundToPx(), maxOf(0, high.dp.roundToPx()))
        val second = seconds.map { it.measure(card) }
        val catcher = catchers.map { it.measure(Constraints.fixed(width, height)) }
        val line =
            lines.map {
                it.measure(
                    if (isSide) Constraints.fixed(strip, height) else Constraints.fixed(width, strip),
                )
            }
        val onPage = if (reach == null) peakOnPage(room, model.shown) else IntRect.Zero
        val peak = peaks.map { it.measure(Constraints.fixed(onPage.width, onPage.height)) }
        return layout(width, height) {
            // A keyboard comes to the line first, and then to the pages. So it stands here first, and lies above them.
            for (one in line) one.placeRelative(0, 0, zIndex = 2f)
            for (one in peak) one.placeRelative(onPage.left, onPage.top, zIndex = 2f)
            for (one in catcher) one.placeRelative(0, 0, zIndex = 1f)
            for (one in page) one.placeRelative(left, top)
            for (one in second) one.placeRelativeWithLayer(two.secondAt.dp.roundToPx(), above.dp.roundToPx())
        }
    }

    private fun MeasureScope.screen(
        width: Int,
        height: Int,
    ): NavLineScreen {
        val pixels = density.toDouble()
        val (left, right) =
            insets.getLeft(this, layoutDirection) / pixels to
                insets.getRight(this, layoutDirection) / pixels
        val isMirrored = layoutDirection == LayoutDirection.Rtl
        return NavLineScreen(
            width = width / pixels,
            height = height / pixels,
            start = if (isMirrored) right else left,
            end = if (isMirrored) left else right,
            top = insets.getTop(this) / pixels,
            bottom = insets.getBottom(this) / pixels,
            grown = grown.toDouble(),
        )
    }
}

/**
 * What the peak of the [shown] one takes of the page, and a little more, so that a finger finds it. At the side nothing of it
 * is left for that, because there the strip is as deep as the peak.
 */
internal fun Density.peakOnPage(
    room: NavLineRoom,
    shown: String,
): IntRect {
    if (room.shape == NavLineShape.SIDE) return IntRect.Zero
    val (at, grown) = room.placeOf(shown) to room.screen.grown
    return IntRect(
        left = (at - NAV_PEAK_HALF * grown).coerceAtLeast(0.0).dp.roundToPx(),
        top = room.strip.dp.roundToPx(),
        right = (at + NAV_PEAK_HALF * grown).coerceAtMost(room.screen.width).dp.roundToPx(),
        bottom = (room.strip + NAV_PEAK_TOUCH * grown).dp.roundToPx(),
    )
}
