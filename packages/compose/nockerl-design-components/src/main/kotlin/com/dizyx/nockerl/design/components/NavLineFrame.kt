package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

/**
 * The page and the line around it. A wide screen has the line at its side, and a small one across its top. Only the strip
 * with the signs belongs to the line, but it lies above the page, because its peak reaches into that.
 *
 * @param grown how much larger the signs are, with large letters.
 */
internal class NavLineFrame(
    private val model: NavLineModel,
    private val on: OnNavLine<NavSign>,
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
        val strip = room.strip.dp.roundToPx()
        val isSide = room.shape == NavLineShape.SIDE
        val (left, top) = if (isSide) strip to 0 else 0 to strip
        val (pages, lines) = measurables
        val page = pages.map { it.measure(Constraints.fixed(maxOf(0, width - left), maxOf(0, height - top))) }
        val line =
            lines.map {
                it.measure(
                    if (isSide) Constraints.fixed(strip, height) else Constraints.fixed(width, strip),
                )
            }
        return layout(width, height) {
            for (one in page) one.placeRelative(left, top)
            for (one in line) one.placeRelative(0, 0)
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
                on.downTheSide(high - top - bottom, pitch, { it.id == open }, NavSign::weight)
            } else {
                on.acrossTheTop(wide - start - end, pitch, { it.id == open }, NavSign::weight)
            }
        val at = stand.at + (NAV_DOTS to stand.more) + if (isSide) mapOf(NAV_LOGO to NAV_FIRST) else emptyMap()
        return NavLineRoom(
            shape = if (isSide) NavLineShape.SIDE else NavLineShape.TOP,
            width = wide,
            height = high,
            base = if (isSide) start + FROM_SIDE else top + HEAD * grown,
            strip = if (isSide) start + FROM_SIDE + BESIDE * grown else top + HEAD * grown,
            grown = grown.toDouble(),
            at = at.entries.associate { (sign, place) -> sign.id to place + if (isSide) top else start },
            hidden = stand.hidden,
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

/** Puts each sign on the line. Whoever has no room has no place, so neither a finger nor a screen reader finds him. */
internal fun signsOn(model: NavLineModel) =
    MeasurePolicy { measurables, constraints ->
        val room = model.room
        val side = (NAV_PITCH * (room?.grown ?: 1.0)).dp.roundToPx()
        val all = measurables.map { it.layoutId as NavSignState to it.measure(Constraints.fixed(side, side)) }
        // The signs have a density of their own, so this is the one of the line.
        val pixels = density
        val isMirrored = layoutDirection == LayoutDirection.Rtl
        layout(constraints.maxWidth, constraints.maxHeight) {
            if (room == null) return@layout
            for ((state, sign) in all) {
                if (!state.isSeen) continue
                sign.placeWithLayer(0, 0) {
                    model.frame
                    val (x, y) = room.signAt(state.along.at)
                    val fromLeft = if (isMirrored) constraints.maxWidth - x * pixels else x * pixels
                    // Whole pixels, or the letters would not be sharp.
                    translationX = (fromLeft - side / 2.0).roundToInt().toFloat()
                    translationY = (y * pixels - side / 2.0).roundToInt().toFloat()
                    val part = state.part.at.toFloat()
                    alpha = part.coerceIn(0f, 1f)
                    scaleX = GROWS_FROM + (1 - GROWS_FROM) * part
                    scaleY = scaleX
                }
            }
        }
    }

/** The middle of a sign: how far from the side, and how far from the top. Across the top they stand above the line. */
private fun NavLineRoom.signAt(along: Double): Pair<Double, Double> =
    if (shape == NavLineShape.SIDE) base to along else along to base - HEAD * grown / 2

/** From this width on, the line stands at the side. */
private const val WIDE_ENOUGH = 600.0

/** So far from the edge the line stands at the side. A finger that begins closer to the edge means "Back" for Android. */
private const val FROM_SIDE = 44.0

/** So much room beside the line belongs to it. The peak needs 27 of that. */
private const val BESIDE = 32.0

/** How high the head of a small screen is. The line is its lower edge. */
private const val HEAD = 54.0

/** A sign that comes is so small at first, as the sign in the round button of the message box. */
private const val GROWS_FROM = 0.6f

/** In something that scrolls there is no end to the room. */
private val WITHOUT_END = 640.dp
