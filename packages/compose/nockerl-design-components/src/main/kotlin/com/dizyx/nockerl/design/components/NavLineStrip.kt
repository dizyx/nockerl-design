package com.dizyx.nockerl.design.components

import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt

/**
 * The strip that belongs to the line. It puts each sign on it. Whoever has no room has no place, so neither a finger nor a
 * screen reader finds him. When the line stays pulled out, the names and the list of all projects stand in here, too.
 */
internal class NavLineStrip(
    private val model: NavLineModel,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val room = model.room ?: return layout(constraints.maxWidth, constraints.maxHeight) {}
        val isSide = room.shape == NavLineShape.SIDE
        val (signs, heads, lists, projects) = measurables

        fun List<Measurable>.fill(
            wide: Double,
            high: Double,
        ) = map { it.measure(Constraints.fixed(wide.dp.roundToPx(), high.dp.roundToPx())) }
        val side = (NAV_PITCH * room.grown).dp.roundToPx()
        // With its name beside it, a finger can hit that as well.
        val withName = (room.outBase - room.base).dp.roundToPx() + side / 2
        val wide = if (isSide && model.isOut && !model.isAll) withName else side
        val placed = signs.map { it.layoutId as NavSignState to it.measure(Constraints.fixed(wide, side)) }
        val head = heads.fill(room.outBase - NAMES, NAV_PITCH)
        val list = lists.fill(room.width, room.outBase)
        val all =
            if (isSide) {
                projects.fill(
                    room.allBase - NAV_ALL_FROM,
                    room.height,
                )
            } else {
                projects.fill(room.width, room.allBase)
            }

        // The signs have a density of their own, so this is the one of the line.
        val pixels = density
        val isMirrored = layoutDirection == LayoutDirection.Rtl

        fun GraphicsLayerScope.stand(state: NavSignState) {
            model.frame
            val (x, y) = room.signAt(state.along.at)
            // Whole pixels, or the letters would not be sharp.
            val fromStart = (x * pixels - side / 2.0).roundToInt()
            translationX = (if (isMirrored) constraints.maxWidth - fromStart - wide else fromStart).toFloat()
            translationY = (y * pixels - side / 2.0).roundToInt().toFloat()
            val middle = side / 2f / wide
            transformOrigin = TransformOrigin(if (isMirrored) 1 - middle else middle, 0.5f)
            val part = state.part.at.toFloat()
            alpha = part.coerceIn(0f, 1f) * if (isSide) 1f else model.now(room).acrossSeen
            scaleX = GROWS_FROM + (1 - GROWS_FROM) * part
            scaleY = scaleX
        }
        return layout(constraints.maxWidth, constraints.maxHeight) {
            for ((state, sign) in placed) if (state.isSeen) sign.placeWithLayer(0, 0) { stand(state) }
            val firstRow = (room.top + NAV_FIRST - NAV_PITCH / 2).dp.roundToPx()
            for (one in head) one.placeRelativeWithLayer(NAMES.dp.roundToPx(), firstRow) { alpha = seen { namesSeen } }
            for (one in list) one.placeRelativeWithLayer(0, 0) { alpha = seen { namesSeen } }
            for (one in all) {
                one.placeRelativeWithLayer(if (isSide) NAV_ALL_FROM.dp.roundToPx() else 0, 0) {
                    alpha =
                        seen { allSeen }
                }
            }
        }
    }

    private fun seen(of: NavLineNow.() -> Float): Float =
        model.room?.let { model.frame.run { model.now(it).of() } } ?: 0f
}

/** The middle of a sign: how far from the side, and how far from the top. Across the top they stand above the line. */
private fun NavLineRoom.signAt(along: Double): Pair<Double, Double> =
    if (shape == NavLineShape.SIDE) base to along else along to base - NAV_HEAD * grown / 2

/** So far from the side the list of all projects begins, beside the signs. */
internal const val NAV_ALL_FROM = 82.0

/** A sign that comes is so small at first, as the sign in the round button of the message box. */
private const val GROWS_FROM = 0.6f
