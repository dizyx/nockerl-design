package com.dizyx.nockerl.design.components

import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.dp

/**
 * Puts the [cards] of a page with widgets where they belong. How high the page is does not hang on them, so it is known
 * before any of them exists. Behind them comes the column of the [WidgetGridScroll].
 *
 * @property cards the ones that are made, in the order that one sees. The keyboard goes from one to the next along it.
 * @param isOnPhone the cards have been made for a phone.
 * @param least so high is a row at least, in pixels.
 */
internal class WidgetGridLayout(
    private val motion: WidgetGridMotion,
    val cards: List<GridCard>,
    private val isOnPhone: Boolean,
    private val least: Float,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val wide = if (constraints.hasBoundedWidth) constraints.maxWidth else wanted()
        val isSeen = motion.fit(GridSize(wide, least, density), isOnPhone)
        val real =
            cards.mapIndexed { i, card ->
                measurables[i].measure(Constraints.fixed(card.box.width, card.box.height))
            }
        val says = measurables[cards.size].measure(Constraints.fixed(1, 1))
        val column = measurables.last().measure(Constraints.fixed(1, WidgetGridScroll.FAR))
        return layout(wide, constraints.constrainHeight(motion.highNow())) {
            motion.placements
            if (isSeen) cards.forEachIndexed { i, card -> put(real[i], card, wide, layoutDirection) }
            says.place(0, 0)
            column.place(0, -WidgetGridScroll.FAR / 2)
        }
    }

    private fun Placeable.PlacementScope.put(
        real: Placeable,
        card: GridCard,
        wide: Int,
        direction: LayoutDirection,
    ) = real.placeWithLayer(
        x = 0,
        y = 0,
        zIndex =
            when {
                card.isGone -> -1f
                card.id == motion.heldId -> 2f
                card.isAbove -> 1f
                else -> 0f
            },
    ) {
        motion.frame
        val left =
            if (direction == LayoutDirection.Rtl) {
                wide - card.box.left - real.width - card.x.at
            } else {
                card.box.left + card.x.at
            }
        translationX = left.toFloat()
        translationY = (card.box.top + card.y.at).toFloat()
        scaleX = card.large.toFloat()
        scaleY = scaleX
    }

    private fun Density.wanted(): Int = wideFor(2).dp.roundToPx()

    private fun Density.highIn(wide: Int): Int {
        val takes = motion.cells.orEmpty().map(GridCell::takes)
        val size = GridSize(if (wide == Constraints.Infinity) wanted() else wide, least, density)
        return size.highOf(rowsFor(takes, size.many))
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = wanted()

    /** It takes all of the room that there is. */
    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = wideFor(MOST_BESIDE).dp.roundToPx()

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = highIn(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = highIn(width)
}
