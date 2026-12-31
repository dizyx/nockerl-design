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
import kotlin.math.max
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
        val (signs, heads, ends, lists, projects) = measurables
        val (rows, hints, words) = measurables.drop(FIVE)

        fun List<Measurable>.fill(
            wide: Double,
            high: Double,
        ) = map { it.measure(Constraints.fixed(wide.dp.roundToPx(), high.dp.roundToPx())) }
        val (screen, isSide) = room.screen to (room.shape == NavLineShape.SIDE)
        val side = (NAV_PITCH * screen.grown).dp.roundToPx()
        // With its name beside it, a finger can hit that as well.
        val withName = (room.outBase - room.base).dp.roundToPx() + side / 2
        val wide = if (isSide && model.isOut && !model.isAll) withName else side
        val placed = signs.map { it.layoutId as NavSignState to it.measure(Constraints.fixed(wide, side)) }
        val head = heads.fill(room.outBase - NAMES, NAV_PITCH)
        val end = ends.map { it.layoutId as NavSignState to it.measure(Constraints(maxHeight = side)) }
        val list = lists.fill(screen.width, model.listHigh)
        // All projects stand beside the signs, and across the top in the place of the names.
        val beside = if (isSide) NAV_ALL_FROM else 0.0
        val (across, down) = if (isSide) room.allBase - beside to screen.height else screen.width to room.allBase
        val all = projects.fill(across, down)
        val row = rows.map { it.measure(Constraints.fixed(constraints.maxWidth, constraints.maxHeight)) }
        val (hint, word) = listOf(hints, words).map { some -> some.map { it.measure(Constraints()) } }

        // The signs have a density of their own, so this is the one of the line.
        val pixels = density
        val isMirrored = layoutDirection == LayoutDirection.Rtl

        fun GraphicsLayerScope.stand(state: NavSignState) {
            model.frame
            val (x, y) = room.signAt(state)
            // Whole pixels, or the letters would not be sharp.
            val fromStart = (x * pixels - side / 2.0).roundToInt()
            translationX = (if (isMirrored) constraints.maxWidth - fromStart - wide else fromStart).toFloat()
            translationY = (y * pixels - side / 2.0).roundToInt().toFloat()
            val middle = side / 2f / wide
            transformOrigin = TransformOrigin(if (isMirrored) 1 - middle else middle, 0.5f)
            val part = state.part.at.toFloat()
            alpha = state.seenPart() * if (isSide) 1f else seen { acrossSeen }
            scaleX = (GROWS_FROM + (1 - GROWS_FROM) * part) * (model.sizeAt(state.along.at) * state.grows).toFloat()
            scaleY = scaleX
        }
        return layout(constraints.maxWidth, constraints.maxHeight) {
            for ((state, sign) in placed) if (state.isSeen) sign.placeWithLayer(0, 0, state.above()) { stand(state) }
            val firstRow = (screen.top + NAV_FIRST - NAV_PITCH / 2).dp.roundToPx()
            // The name of the app goes with its logo, when a short line has no room for that.
            for (one in head) {
                val logo = placed.firstOrNull { (state) -> state.sign.kind == NavSignKind.LOGO }?.first ?: break
                one.placeRelativeWithLayer(NAMES.dp.roundToPx(), firstRow) {
                    alpha = seen { namesSeen } * logo.seenPart()
                }
            }
            for ((state, one) in end) {
                val x = (room.outBase - BESIDE_LINE).dp.roundToPx() - one.width
                one.placeRelativeWithLayer(x, 0, state.above()) {
                    translationY = (state.along.at * pixels - one.height / 2.0).roundToInt().toFloat()
                    alpha = seen { namesSeen } * state.seenPart()
                }
            }
            for (one in list) one.placeRelativeWithLayer(0, 0) { alpha = seen { namesSeen } }
            for (one in all) one.placeRelativeWithLayer(beside.dp.roundToPx(), 0) { alpha = seen { allSeen } }
            for (one in row) one.place(0, 0, zIndex = ROW)
            for (one in hint) {
                one.placeWithLayer(0, 0, zIndex = IN_HAND) {
                    model.frame
                    val (wide, high) =
                        one.width
                            .toDp()
                            .value
                            .toDouble() to
                            one.height
                                .toDp()
                                .value
                                .toDouble()
                    val (x, y) = room.hintAt(model.hold.hint, wide, high)
                    translationX = ((if (isMirrored) screen.width - x - wide else x) * pixels).roundToInt().toFloat()
                    translationY = (y * pixels).roundToInt().toFloat()
                }
            }
            for (one in word) one.place(0, 0, zIndex = IN_HAND)
        }
    }

    /** How much one sees of something right now. */
    private fun seen(of: NavLineNow.() -> Double): Float {
        model.frame
        return model.room?.let { model.now(it).of() }?.toFloat() ?: 0f
    }
}

/** How much of a sign is there, when it comes or goes. */
private fun NavSignState.seenPart(): Float = part.at.toFloat().coerceIn(0f, 1f)

/** The middle of a sign: how far from the side, and how far from the top. */
private fun NavLineRoom.signAt(state: NavSignState): Pair<Double, Double> {
    val (along, away) = state.along.at to base + besideLine + state.away.at
    return if (shape == NavLineShape.SIDE) away to along else along to away
}

/** Where the hint begins that letting go takes a sign off: beside that, or below it, and there never outside of the screen. */
private fun NavLineRoom.hintAt(
    sign: NavLinePoint,
    wide: Double,
    high: Double,
): Pair<Double, Double> {
    val away = base + besideLine + sign.away
    if (shape == NavLineShape.SIDE) return away + BESIDE_SIGN to sign.along - high / 2
    val last = max(BESIDE_EDGE, screen.width - wide - BESIDE_EDGE)
    return (sign.along - wide / 2).coerceIn(BESIDE_EDGE, last) to away + BELOW_SIGN
}

/** A sign in somebody's hand lies above all others. A row also has its card between itself and those. */
private fun NavSignState.above(): Float =
    if (!isAbove) {
        0f
    } else if (isRow) {
        IN_HAND
    } else {
        ROW
    }

/** What goes on in a project stands at the end of its row, so far from the line. */
private const val BESIDE_LINE = 12.0

/** A sign that comes is so small at first, as the sign in the round button of the message box. */
private const val GROWS_FROM = 0.6f

/** The card of a row lies above all others, and what stands on it lies above that. */
private const val ROW = 1f
private const val IN_HAND = 2f

/** The hint begins so far from the middle of its sign, beside it or below it, and stays so far from the edge of the screen. */
private const val BESIDE_SIGN = 48.0
private const val BELOW_SIGN = 44.0
private const val BESIDE_EDGE = 8.0

/** So many parts stand in the strip without a hand: the signs, the head, the ends of the rows, and the two lists. */
private const val FIVE = 5
