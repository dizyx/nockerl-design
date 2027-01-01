package com.dizyx.nockerl.design.components

import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/**
 * The rows of a [NockerlWidgetTable] are equally high, the head and the last line, too. Every column is as wide as its widest
 * value, and the names have the rest. When that is too little, the values share what there is.
 *
 * Its parts are the head, the ground of each row, the names, the values one row after the other, and the last line.
 *
 * @param values how many columns there are behind the names.
 */
internal class WidgetTableLayout(
    private val there: RowsThere,
    private val many: Int,
    private val more: Int,
    private val values: Int,
    private val letters: TextUnit,
    private val isLarge: Boolean = false,
) : ArrangedLayout() {
    /** What stands beside each other: the ground below it, the name, and the values. */
    private class Line(
        val ground: Part?,
        val name: Part?,
        val values: List<Part>,
    ) {
        val high: Int
            get() = (values + listOfNotNull(name)).maxOfOrNull { it.heightIn(Constraints.Infinity) } ?: 0
    }

    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        if (isLarge) return arrangeLarge(parts, width, high)
        val (heads, grounds, names, all, last) = parts
        val rows = names.mapIndexed { i, name -> Line(grounds[i], name, all.subList(i * values, (i + 1) * values)) }
        val head = if (heads.isEmpty()) emptyList() else listOf(Line(null, null, heads))
        val least = Space.space6.roundToPx()
        val each = rows.map { maxOf(least, it.high + 2 * ROW_AROUND.roundToPx()) }
        val top = ABOVE.roundToPx()

        val apart = APART.roundToPx()
        val wanted = top + each.sumOf { maxOf(it, apart) } + apart * (head.size + if (more > 0) 1 else 0)
        val tall = wanted.coerceIn(high)
        val room = (tall - top).toFloat()
        val wide = if (width == Constraints.Infinity) widthOf(head + rows) else width
        val forRows = (room - least * head.size) / density
        val now = CardRoom.of(each.map { it / density }, least / density, forRows, wide / density, more > 0)
        val line = last.single()
        if (line.isReal) there.haveRoom(now.shown, many, hasEnd = high.last != Constraints.Infinity)

        val shown = head + rows.take(now.shown)
        val hasLine = more > 0 || now.shown < rows.size
        val highs = head.map { least } + each.take(now.shown) + if (hasLine) listOf(least) else emptyList()
        // Only a few begin at the top. They are as high there as they would like to be.
        val its = if (now.isFew) minOf(room, highs.sumOf { maxOf(it, apart) }.toFloat()) else room
        val places = RowPlaces.equal(highs.map(Int::toFloat), its).map { top + it.roundToInt() }

        val gap = gapIn(wide)
        val columns = columnsOf(shown, wide, gap)
        for ((i, one) in shown.withIndex()) {
            val (from, to) = places[i] to places[i + 1]
            one.ground?.fill(IntSize(wide, to - from))?.at(0, from)
            one.name?.fit(columns.first().first.without(gap))?.let { it.at(0, (from + to - it.height) / 2) }
            for ((part, column) in one.values.zip(columns)) {
                part.fit(column.last - column.first)
                part.at(column.last - part.width, (from + to - part.height) / 2)
            }
        }
        if (hasLine) line.fill(IntSize(wide, places[shown.size + 1] - places[shown.size])).at(0, places[shown.size])
        return IntSize(wide, tall)
    }

    /** In a large card all rows are shown, with generous padding, and extra room is shared equally across rows. */
    private fun Density.arrangeLarge(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val (heads, grounds, names, all, last) = parts
        val rows = names.mapIndexed { i, name -> Line(grounds[i], name, all.subList(i * values, (i + 1) * values)) }
        val head = if (heads.isEmpty()) emptyList() else listOf(Line(null, null, heads))
        val headHigh = LARGE_HEAD.roundToPx()
        val rowMin = LARGE_ROW_MIN.roundToPx()
        val pad = LARGE_ROW_AROUND.roundToPx()
        val each = rows.map { maxOf(rowMin, it.high + 2 * pad) }
        val top = ABOVE.roundToPx()
        val hasLine = more > 0
        val line = last.single()
        if (line.isReal) there.haveRoom(rows.size, many, hasEnd = false)

        val lineHigh = if (hasLine) maxOf(rowMin, line.heightIn(width)) else 0
        val natural = top + head.size * headHigh + each.sum() + lineHigh
        val tall = natural.coerceIn(high)
        val wide = if (width == Constraints.Infinity) widthOf(head + rows) else width
        val rowRoom = maxOf(0f, (tall - top - head.size * headHigh).toFloat())
        val rowHighs = (each + if (hasLine) listOf(lineHigh) else emptyList()).map(Int::toFloat)
        val rowPlaces = RowPlaces.equal(rowHighs, rowRoom).map { top + head.size * headHigh + it.roundToInt() }

        val gap = gapIn(wide)
        val shown = head + rows
        val columns = columnsOf(shown, wide, gap)
        if (head.isNotEmpty()) {
            val from = top
            val to = top + headHigh
            for ((part, column) in head[0].values.zip(columns)) {
                part.fit(column.last - column.first)
                part.at(column.last - part.width, (from + to - part.height) / 2)
            }
        }
        for ((i, one) in rows.withIndex()) {
            val (from, to) = rowPlaces[i] to rowPlaces[i + 1]
            one.ground?.fill(IntSize(wide, to - from))?.at(0, from)
            one.name?.fit(columns.first().first.without(gap))?.let { it.at(0, (from + to - it.height) / 2) }
            for ((part, column) in one.values.zip(columns)) {
                part.fit(column.last - column.first)
                part.at(column.last - part.width, (from + to - part.height) / 2)
            }
        }
        if (hasLine) {
            val at = rows.size
            line.fill(IntSize(wide, rowPlaces[at + 1] - rowPlaces[at])).at(0, rowPlaces[at])
        }
        return IntSize(wide, tall)
    }

    /** The left and the right edge of each column of values, with a [gap] before each. */
    private fun Density.columnsOf(
        shown: List<Line>,
        wide: Int,
        gap: Int,
    ): List<IntRange> {
        val widest = widest(shown)
        val room = wide.without(NAME.roundToPx() + gap * values)
        val widths =
            if (widest.sum() <= room) {
                widest
            } else {
                RowPlaces
                    .growing(widest.map { 0f }, room.toFloat(), widest.map(Int::toFloat))
                    .zipWithNext { from, to -> (to - from).toInt() }
            }
        var end = wide
        return widths
            .asReversed()
            .map { one -> (end - one..end).also { end -= one + gap } }
            .asReversed()
    }

    private fun widest(lines: List<Line>): List<Int> =
        List(values) { i -> lines.maxOfOrNull { it.values[i].wanted } ?: 0 }

    /** Free between two columns. In the smallest card it is less, as long as the names need the room. */
    private fun Density.gapIn(wide: Int): Int =
        ((wide - NAME_LETTERS * letters.toPx()) / 3).coerceIn(LEAST_GAP.toPx(), GAP.toPx()).roundToInt()

    /** So wide would all of it like to be. */
    private fun Density.widthOf(lines: List<Line>): Int =
        (lines.maxOfOrNull { it.name?.wanted ?: 0 } ?: 0) + widest(lines).sum() + values * GAP.roundToPx()

    private companion object {
        /** Free above the first row. */
        val ABOVE = 2.dp

        /** So high is each row where there is much room, or where nobody says how high the table is. */
        val APART = 48.dp

        /** So wide is the place for the names at least. */
        val NAME = 40.dp
        val GAP = 14.dp
        val LEAST_GAP = 6.dp

        /** So many letters of a name and its values have room in the smallest card. */
        const val NAME_LETTERS = 9.9f

        /** Head height and minimum row height inside a large card. */
        val LARGE_HEAD = 28.dp
        val LARGE_ROW_MIN = 34.dp
    }
}
