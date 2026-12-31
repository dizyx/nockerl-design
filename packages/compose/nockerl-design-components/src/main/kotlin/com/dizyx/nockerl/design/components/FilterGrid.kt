package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.max
import kotlin.math.min

/*
 * How the things in the open filter stand beside each other. The browser does this with its grids, and these come to the
 * same places.
 */

/**
 * Each one gets the same room at first, and what one of them does not need is for the others.
 *
 * @param wants how wide each of them would be.
 */
internal fun share(
    wants: List<Int>,
    room: Int,
): List<Int> {
    val gets = MutableList(wants.size) { 0 }
    var left = room
    val order = wants.indices.sortedBy { wants[it] }
    order.forEachIndexed { i, it ->
        gets[it] = min(wants[it], left / (order.size - i))
        left -= gets[it]
    }
    return gets
}

/** How wide the columns of a [FilterGrid] are. */
internal sealed interface GridColumns {
    /** All of them share the room. */
    data object Equal : GridColumns

    /** As wide as they have to be, from the left. */
    data object Natural : GridColumns

    /** All of them are that wide, and stand in the middle. */
    data class Fixed(
        val wide: Dp,
    ) : GridColumns
}

/** Things in rows of so many [columns]. All in one row are equally high. */
@Composable
internal fun FilterGrid(
    columns: Int,
    wide: GridColumns,
    modifier: Modifier = Modifier,
    between: Dp = 0.dp,
    content: @Composable () -> Unit,
) = Layout(content, modifier, remember(columns, wide, between) { GridLayout(columns, wide, between) })

private class GridLayout(
    private val columns: Int,
    private val wide: GridColumns,
    private val between: Dp,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val beside =
            if (wide is GridColumns.Fixed) {
                fitting(
                    measurables.size,
                    constraints,
                    wide.wide.roundToPx(),
                )
            } else {
                columns
            }
        val wants by lazy(LazyThreadSafetyMode.NONE) { measurables.wants(beside) }
        val gets =
            when {
                wide is GridColumns.Fixed -> List(beside) { wide.wide.roundToPx() }
                !constraints.hasBoundedWidth -> if (wide == GridColumns.Equal) List(beside) { wants.max() } else wants
                wide == GridColumns.Natural -> share(wants, constraints.maxWidth)
                // Together they are exactly as wide as there is room.
                else -> List(beside) { (it + 1) * constraints.maxWidth / beside - it * constraints.maxWidth / beside }
            }
        val rows = measurables.chunked(beside)
        val highs = rows.map { row -> row.mapIndexed { i, one -> one.maxIntrinsicHeight(gets[i]) }.max() }
        val all =
            rows.mapIndexed {
                y,
                row,
                ->
                row.mapIndexed { x, one -> one.measure(Constraints.fixed(gets[x], highs[y])) }
            }
        val room = if (constraints.hasBoundedWidth) constraints.maxWidth else gets.sum()
        val gap = between.roundToPx()
        val first = if (wide is GridColumns.Fixed) (room - gets.sum()) / 2 else 0
        return layout(room, highs.sum() + gap * max(0, rows.size - 1)) {
            all.forEachIndexed { y, row ->
                val top = highs.take(y).sum() + y * gap
                row.forEachIndexed { x, one -> one.placeRelative(first + gets.take(x).sum(), top) }
            }
        }
    }

    private fun fitting(
        all: Int,
        constraints: Constraints,
        wide: Int,
    ): Int = if (constraints.hasBoundedWidth) (constraints.maxWidth / wide).coerceIn(1, max(1, all)) else max(1, all)

    private fun List<IntrinsicMeasurable>.wants(beside: Int): List<Int> =
        List(beside) { x ->
            filterIndexed { i, _ -> i % beside == x }.maxOfOrNull { it.maxIntrinsicWidth(Constraints.Infinity) }
                ?: 0
        }
}

/**
 * The names of all groups on a phone. The gaps between them are equal, also the one after the last name. When not all of
 * them have room, they stand close together, and whoever holds them pushes them to the side.
 */
internal val NamesLayout =
    MeasurePolicy { measurables, constraints ->
        val all = measurables.map { it.measure(constraints.copy(minWidth = 0)) }
        val wide = all.sumOf { it.width }
        val free = max(0, constraints.minWidth - wide)
        layout(wide + free, all.maxOfOrNull { it.height } ?: 0) {
            var x = 0
            all.forEachIndexed { i, one ->
                one.placeRelative(x + free * i / all.size, 0)
                x += one.width
            }
        }
    }

/**
 * All groups beside each other, each one with its projects below its name, and the search at the end of the last one. From
 * four groups on, that stands in a row of its own.
 *
 * @property isFull there is so much room that each group is as wide as it wants, and all of them stand far apart.
 */
internal class GroupsLayout(
    private val beside: Int,
    private val isFull: Boolean,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val (names, finds, tiles) = measurables
        val free = Constraints()
        val find = finds.single().measure(free)
        val hasRow = beside > MOST_WITH_FIND
        val gap = BETWEEN_GROUPS.roundToPx()
        val (outName, outTiles) = BESIDE_NAME.roundToPx() to BESIDE_TILES.roundToPx()

        // The name of the last group leaves room for the search.
        fun taken(x: Int) = if (x == beside - 1 && !hasRow) find.width + gap else 0

        fun wants(x: Int): Int =
            names.indices.filter { it % beside == x }.maxOf {
                val name = names[it].maxIntrinsicWidth(Constraints.Infinity) - outName + taken(x)
                max(name, tiles[it].maxIntrinsicWidth(Constraints.Infinity) - 2 * outTiles)
            }
        val wide =
            if (constraints.hasBoundedWidth) {
                constraints.maxWidth
            } else {
                (0..<beside).sumOf { wants(it) + gap } -
                    gap
            }
        val room = wide - gap * (beside - 1)
        val gets = if (isFull) share(List(beside, ::wants), room) else List(beside) { room / beside }
        val more = if (isFull && beside > 1) (room - gets.sum()) / (beside - 1) else 0

        val heads =
            names.mapIndexed { i, one ->
                val x = i % beside
                one.measure(free.copy(maxWidth = max(0, gets[x] + outName - taken(x))))
            }
        val grids = tiles.mapIndexed { i, one -> one.measure(Constraints.fixedWidth(gets[i % beside] + 2 * outTiles)) }
        val highs =
            heads.zip(grids).chunked(beside).map { row ->
                row.maxOf { it.first.height } to
                    row.maxOf { it.second.height }
            }
        val below = BELOW_NAME.roundToPx()
        val first = if (hasRow) find.height else 0
        return layout(wide, first + highs.sumOf { (name, its) -> name + below + its }) {
            var y = first
            for ((row, high) in highs.withIndex()) {
                for (x in 0..<beside) {
                    val i = row * beside + x
                    val left = gets.take(x).sum() + x * (gap + more)
                    heads.getOrNull(i)?.placeRelative(left - outName, y)
                    grids.getOrNull(i)?.placeRelative(left - outTiles, y + high.first + below)
                }
                y += high.first + below + high.second
            }
            find.placeRelative(wide - find.width, 0)
        }
    }

    private companion object {
        /** Up to so many groups, the search stands beside their names. */
        const val MOST_WITH_FIND = 3
        val BETWEEN_GROUPS = 16.dp

        /** The projects begin a little before their name, because each of them has room around it. */
        val BESIDE_TILES = 8.dp
        val BELOW_NAME = 4.dp
    }
}
