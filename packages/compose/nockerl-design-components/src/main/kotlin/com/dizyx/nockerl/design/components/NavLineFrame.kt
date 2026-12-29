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
    private val open: String,
    private val grown: Float,
    private val insets: WindowInsets,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val width = if (constraints.hasBoundedWidth) constraints.maxWidth else WITHOUT_END.roundToPx()
        val height = if (constraints.hasBoundedHeight) constraints.maxHeight else WITHOUT_END.roundToPx()
        val room = room(width, height)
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
        val (pages, catchers, lines) = measurables
        val page = pages.map { it.measure(Constraints.fixed(maxOf(0, width - left), maxOf(0, height - top))) }
        val catcher = catchers.map { it.measure(Constraints.fixed(width, height)) }
        val line =
            lines.map {
                it.measure(
                    if (isSide) Constraints.fixed(strip, height) else Constraints.fixed(width, strip),
                )
            }
        return layout(width, height) {
            for (one in page) one.placeRelative(left, top)
            for (one in catcher + line) one.placeRelative(0, 0)
        }
    }

    private fun MeasureScope.room(
        width: Int,
        height: Int,
    ): NavLineRoom {
        val (left, right) = insets.getLeft(this, layoutDirection) to insets.getRight(this, layoutDirection)
        val isMirrored = layoutDirection == LayoutDirection.Rtl
        val start = (if (isMirrored) right else left).toDp().value.toDouble()
        val end = (if (isMirrored) left else right).toDp().value.toDouble()
        val top =
            insets
                .getTop(this)
                .toDp()
                .value
                .toDouble()
        val bottom =
            insets
                .getBottom(this)
                .toDp()
                .value
                .toDouble()
        val (wide, high) = width.toDp().value.toDouble() to height.toDp().value.toDouble()

        val isSide = wide >= WIDE_ENOUGH
        val pitch = NAV_PITCH * grown
        val stand =
            if (isSide) {
                all.on.downTheSide(high - top - bottom, pitch, { it.id == open }, NavSign::weight)
            } else {
                all.on.acrossTheTop(wide - start - end, pitch, { it.id == open }, NavSign::weight)
            }
        // The dots only stand there when there is something behind them.
        val hasMore = !isSide || all.groups.isNotEmpty() || stand.hidden.isNotEmpty()
        val at =
            stand.at + (if (hasMore) mapOf(NAV_DOTS to stand.more) else emptyMap()) +
                if (isSide) mapOf(NAV_LOGO to NAV_FIRST) else emptyMap()
        return NavLineRoom(
            shape = if (isSide) NavLineShape.SIDE else NavLineShape.TOP,
            width = wide,
            height = high,
            base = if (isSide) start + FROM_SIDE else top + NAV_HEAD * grown,
            outBase = if (isSide) start + NAMES + WITH_NAMES * grown else listEnds(top, high - bottom),
            isBeside = wide >= WIDE_FOR_NAMES,
            allBase = if (isSide) minOf(start + WITH_ALL, wide - NAV_PITCH) else high - bottom - NAV_PITCH,
            top = top,
            strip = if (isSide) start + FROM_SIDE + BESIDE * grown else top + NAV_HEAD * grown,
            grown = grown.toDouble(),
            at = at.entries.associate { (sign, place) -> sign.id to place + if (isSide) top else start },
            hidden = stand.hidden,
        )
    }

    /** The list with all names goes down to there on a small screen: as far as it needs, but one always sees some of the page. */
    private fun listEnds(
        top: Double,
        end: Double,
    ): Double {
        val (head, sessions, others) = listOf(1, all.on.sessions.size, all.on.others.size)
        val rows = head + sessions + others + if (all.groups.isEmpty()) 0 else 1
        val gap = if (others == 0) 0.0 else BETWEEN_ROWS
        return minOf(top + LIST_HEAD + (rows * NAV_PITCH + LIST_PLACES) * grown + gap, end - 2 * NAV_PITCH)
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

/** From this width on, the line stands at the side. */
private const val WIDE_ENOUGH = 600.0

/** From this width on, the names have room beside the page. */
private const val WIDE_FOR_NAMES = 1000.0

/** So much room the names have when they stay. */
private const val WITH_NAMES = 172.0

/** So far from the side the line stands with the list of all projects. */
private const val WITH_ALL = 430.0

/** So far from the edge the line stands at the side. A finger that begins closer to the edge means "Back" for Android. */
private const val FROM_SIDE = 44.0

/** So much room beside the line belongs to it. The peak needs 27 of that. */
private const val BESIDE = 32.0

/** How high the head of a small screen is. The line is its lower edge. */
internal const val NAV_HEAD = 54.0

/** In something that scrolls there is no end to the room. */
private val WITHOUT_END = 640.dp
