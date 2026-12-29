package com.dizyx.nockerl.design.components

import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.LayoutModifier
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp

/**
 * Not wider than [most], like `widthIn(max = most)`. That one asks for the height in the whole room there is. So in a row
 * with `IntrinsicSize.Min` on a wide screen, the words need more lines than it said, and the last ones are cut off. This
 * one asks for the width that it is going to have.
 *
 * Something around it can still make it wider, like `fillMaxWidth()`. Then the answer is rather too high than too low.
 */
internal fun Modifier.atMostWide(most: Dp): Modifier = then(AtMostWide(most))

private data class AtMostWide(
    private val most: Dp,
) : LayoutModifier {
    override fun MeasureScope.measure(
        measurable: Measurable,
        constraints: Constraints,
    ): MeasureResult {
        val widest = most.roundToPx().coerceIn(constraints.minWidth, constraints.maxWidth)
        val all = measurable.measure(constraints.copy(maxWidth = widest))
        return layout(all.width, all.height) { all.placeRelative(0, 0) }
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurable: IntrinsicMeasurable,
        height: Int,
    ): Int = minOf(measurable.minIntrinsicWidth(height), most.roundToPx())

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurable: IntrinsicMeasurable,
        height: Int,
    ): Int = minOf(measurable.maxIntrinsicWidth(height), most.roundToPx())

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = measurable.minIntrinsicHeight(minOf(width, most.roundToPx()))

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = measurable.maxIntrinsicHeight(minOf(width, most.roundToPx()))
}

/**
 * How wide the place is of something that scrolls sideways. A scroll never says that to what is in it when somebody asks
 * beforehand how high it will be: in there, the room has no end. So it is written down on the way in.
 */
internal class PlaceToScroll {
    var width = Constraints.Infinity
        private set

    /** Belongs right in front of the scroll. */
    val modifier: Modifier =
        object : LayoutModifier {
            override fun MeasureScope.measure(
                measurable: Measurable,
                constraints: Constraints,
            ): MeasureResult {
                val all = measurable.measure(constraints)
                return layout(all.width, all.height) { all.placeRelative(0, 0) }
            }

            override fun IntrinsicMeasureScope.minIntrinsicHeight(
                measurable: IntrinsicMeasurable,
                width: Int,
            ): Int {
                this@PlaceToScroll.width = width
                return measurable.minIntrinsicHeight(width)
            }

            override fun IntrinsicMeasureScope.maxIntrinsicHeight(
                measurable: IntrinsicMeasurable,
                width: Int,
            ): Int {
                this@PlaceToScroll.width = width
                return measurable.maxIntrinsicHeight(width)
            }
        }
}
