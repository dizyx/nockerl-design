package com.dizyx.nockerl.design.components

import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space

/**
 * Where everything in a [NockerlWidget] stands: the title, below it the number with its sign and its words, one quiet line,
 * and then what stands in it. That has all of the height that is left, when somebody says how high the card is. Otherwise
 * the card is as high as all of it.
 *
 * Its parts are the head for a screen reader, the title, the sign, the number, its words, the quiet line, and the rest.
 *
 * @param opens the head is as large as the card, because that is a button.
 * @param isOurs what stands in it can say beforehand how high it wants to be. With something of the app, nobody knows that.
 * @param isOnPhone everything stands a little closer to the edge.
 */
internal class WidgetCardLayout(
    private val opens: Boolean,
    private val isOurs: Boolean,
    private val isOnPhone: Boolean,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val all = parts.map { it.singleOrNull() }
        val (head, title, sign, number, says) = all
        val (line, inside) = all.drop(5)
        val closer = if (isOnPhone) CLOSER else 0.dp
        val (top, side, low) = listOf(TOP, SIDE, LOW).map { (it - closer).roundToPx() }

        val before = if (sign == null) 0 else sign.wanted + AFTER_SIGN.roundToPx()
        val between = Space.space2.roundToPx()
        val room =
            if (width == Constraints.Infinity) {
                val numbers = before + (number?.wanted ?: 0) + (says?.let { it.wanted + between } ?: 0)
                maxOf(numbers, listOfNotNull(title, line, inside).maxOf { it.wanted })
            } else {
                width.without(2 * side)
            }

        title!!.across(room).at(side, top)
        var y = top + title.height
        if (number != null) {
            y += BELOW_TITLE.roundToPx()
            number.fit(room.without(before))
            says?.fit(room.without(before + number.width + between))
            val tall = maxOf(number.height, sign?.fit(room)?.height ?: 0)
            sign?.at(side, y + (tall - sign.height) / 2)
            number.at(side + before, y + (tall - number.height) / 2)
            // Both stand on the same line. A number without letters has none.
            val lower = says?.feet?.let { (number.feet ?: it) - it } ?: 0
            says?.at(side + before + number.width + between, y + (tall - number.height) / 2 + lower)
            y += tall
        }
        line?.let {
            it.across(room).at(side, y)
            y += it.height
        }
        val most = high.last.without(y + low)
        val left = (high.first - y - low).coerceIn(0, most)..most
        if (inside != null) {
            when {
                left.first == left.last -> inside.fill(IntSize(room, left.first))
                isOurs -> inside.fill(IntSize(room, inside.heightIn(room).coerceIn(left)))
                else -> inside.across(room, left)
            }
            inside.at(side, y)
        }
        val tall = (y + (inside?.height ?: 0) + low).coerceIn(high)
        val wide = room + 2 * side
        if (opens) head?.fill(IntSize(wide, tall))?.at(0, 0) else head?.fill(IntSize(room, y - top))?.at(side, top)
        return IntSize(wide, tall)
    }
}

/** Free between the edge of the card and what stands in it. */
private val TOP = 16.dp
private val SIDE = 18.dp
private val LOW = 14.dp
private val CLOSER = 2.dp

private val BELOW_TITLE = Space.space05

/** Between a sign and its number. The sign is a little smaller than its box. */
private val AFTER_SIGN = 6.dp
