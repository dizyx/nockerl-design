package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp

/**
 * The page and the line around it. A wide screen has the line at its side, and a small one across its top. Only the strip
 * with the signs belongs to the line, but it lies above the page, because its peak reaches into that.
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
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val width = if (constraints.hasBoundedWidth) constraints.maxWidth else WITHOUT_END.roundToPx()
        val height = if (constraints.hasBoundedHeight) constraints.maxHeight else WITHOUT_END.roundToPx()
        val room = all.roomOn(screen(width, height), open)
        // It only tells the line. It must not be measured again because of what the line does with that.
        Snapshot.withoutReadObservation { model.stands(room) }
        // While the line goes out beside the page, that gets narrower with each picture. Otherwise nobody touches it.
        val out = if (room.isBeside) (room.outBase - room.base) * model.outPart else 0.0
        val begins = (room.strip + out).dp.roundToPx()
        // Pulled out, the peak belongs to it, too. A tap there pushes it back.
        val reach =
            if (model.isAll) {
                room.allBase
            } else if (model.isOut) {
                room.outBase
            } else {
                null
            }
        val strip = (reach?.plus(NAV_PEAK_DEEP) ?: room.strip).dp.roundToPx()
        val isSide = room.shape == NavLineShape.SIDE
        val (left, top) = if (isSide) begins to 0 else 0 to begins
        val (pages, seconds, catchers, lines) = measurables

        // The second page is a card at the other side. While it comes, the first one makes room for it.
        val ends = room.screen.width - room.screen.end
        val free = ends - left.toDp().value
        val wide = secondWidth(free)
        val taken = if (seconds.isEmpty()) 0.0 else (wide + 2 * NAV_AROUND_SECOND) * model.second.part
        val pageWidth = maxOf(0, width - left - taken.dp.roundToPx())
        val page = pages.map { it.measure(Constraints.fixed(pageWidth, maxOf(0, height - top))) }
        val above = maxOf(NAV_AROUND_SECOND, room.screen.top)
        val high = room.screen.height - above - maxOf(NAV_AROUND_SECOND, room.screen.bottom)
        val second = seconds.map { it.measure(Constraints.fixed(wide.dp.roundToPx(), maxOf(0, high.dp.roundToPx()))) }
        val secondAt = ends - NAV_AROUND_SECOND - wide
        val catcher = catchers.map { it.measure(Constraints.fixed(width, height)) }
        val line =
            lines.map {
                it.measure(
                    if (isSide) Constraints.fixed(strip, height) else Constraints.fixed(width, strip),
                )
            }
        return layout(width, height) {
            // A keyboard comes to the line first, and then to the pages. So it stands here first, and lies above them.
            for (one in line) one.placeRelative(0, 0, zIndex = 2f)
            for (one in catcher) one.placeRelative(0, 0, zIndex = 1f)
            for (one in page) one.placeRelative(left, top)
            for (one in second) {
                one.placeRelativeWithLayer(secondAt.dp.roundToPx(), above.dp.roundToPx()) {
                    alpha = model.second.part.toFloat()
                }
            }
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

    // A frame takes all of the room. Whoever asks how large it wants to be hears that before anybody asks the page.
    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = WITHOUT_END.roundToPx()

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = WITHOUT_END.roundToPx()

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = WITHOUT_END.roundToPx()

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = WITHOUT_END.roundToPx()
}

/** In something that scrolls there is no end to the room. */
private val WITHOUT_END = 640.dp
