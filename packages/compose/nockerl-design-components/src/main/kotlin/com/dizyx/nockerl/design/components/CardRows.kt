package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/**
 * Which rows of a list are there. The list finds out how many have room as soon as it knows its own height, and then it says
 * so here. A list never asks this while it finds that out.
 */
@Stable
internal class RowsThere {
    /** So many rows are made at first. Of two hundred only a few have room, and nobody has to wait for the others. */
    var made by mutableIntStateOf(AT_FIRST)
        private set

    /** So many of them have room. */
    var shown by mutableIntStateOf(Int.MAX_VALUE)
        private set

    /**
     * Of so [many] rows, these have room. When that is every one that has been made, the next ones may have some, too.
     *
     * @param hasEnd without an end to the height, all of them have.
     */
    fun haveRoom(
        shown: Int,
        many: Int,
        hasEnd: Boolean,
    ) {
        this.shown = shown
        if (shown >= made && made < many) made = if (hasEnd) minOf(2 * made, many) else many
    }

    /** A row that has no room is not there for the keyboard either. */
    fun modifierOf(row: Int): Modifier = Modifier.focusProperties { canFocus = row < shown }

    private companion object {
        const val AT_FIRST = 24
    }
}

/**
 * The rows of a list in a card. In a place that has a height, they share it: the room between two of them is the same as
 * above the first and below the last one. It belongs to the rows beside it, so a finger never hits nothing. Are there more
 * than have room, the last line says how many.
 *
 * Where nobody says how high the list is, it is as high as its rows, with enough between them for a finger.
 *
 * @param ids what the rows are, each different from all others.
 * @param more how many there are besides these.
 * @param above free room above all of them.
 * @param look how they share the height.
 * @param below what stands at the lower edge, below the list.
 * @param row one of them. It is as high as its place, and has [ROW_AROUND] of free room above and below its words.
 */
@Composable
internal fun CardRows(
    ids: List<Any>,
    modifier: Modifier = Modifier,
    more: Int = 0,
    above: Dp = 0.dp,
    look: RowsLook = RowsLook.Words,
    below: (@Composable () -> Unit)? = null,
    row: @Composable (i: Int, modifier: Modifier) -> Unit,
) {
    val there = remember { RowsThere() }
    Layout(
        contents =
            listOf(
                { for (i in 0 until minOf(ids.size, there.made)) key(ids[i]) { row(i, there.modifierOf(i)) } },
                { MoreLine(there, ids.size, more) },
                { below?.invoke() },
            ),
        modifier = modifier,
        measurePolicy = remember(ids.size, more, above, look) { CardRowsLayout(there, ids.size, more, above, look) },
    )
}

/** The last line of a list in a card, for the rows that have no room there. */
@Composable
internal fun MoreLine(
    there: RowsThere,
    many: Int,
    more: Int,
    modifier: Modifier = Modifier,
) = Box(modifier = modifier.padding(vertical = ROW_AROUND), contentAlignment = Alignment.CenterStart) {
    MoreWords(more + maxOf(0, many - there.shown))
}

/** "and 1,194 more" */
@Composable
internal fun MoreWords(more: Int) =
    Text(
        text = if (more > 0) "and ${chartNumber(more)} more" else "",
        color = LocalNockerlColors.current.onCardMuted,
        overflow = TextOverflow.Ellipsis,
        maxLines = 1,
        style = cardSmall().copy(fontWeight = NockerlLabelWeight),
    )

/** How the rows of a list in a card share its height. */
internal sealed interface RowsLook {
    /** Words stay as they are, and what is free is between them. Only a few in a tall card begin at its top. */
    data object Words : RowsLook

    /**
     * Something in each row grows with it. They begin at the top, and the free room below the words of the last one is
     * [beyond] the lower edge of the list.
     *
     * @property most how high each row may be.
     */
    data class Grows(
        val most: List<Dp>,
        val beyond: Dp,
    ) : RowsLook
}

private class CardRowsLayout(
    private val there: RowsThere,
    private val many: Int,
    private val more: Int,
    private val above: Dp,
    private val look: RowsLook,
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
        val (rows, lines, last) = parts
        val wide = if (width == Constraints.Infinity) parts.flatten().maxOf { it.wanted } else width
        val below = last.singleOrNull()?.across(wide)
        val (top, foot) = above.roundToPx() to (below?.height ?: 0)
        val beyond = (look as? RowsLook.Grows)?.beyond?.roundToPx() ?: 0
        val each = rows.map { it.heightIn(wide) }
        val line = lines.single()
        val lineHigh = line.heightIn(wide) + beyond

        val between = if (look is RowsLook.Grows) ROW_GROWS else (CardRoom.APART - CardRoom.LEAST).dp
        val free = between.toPx() * (rows.size + if (more > 0) 2 else 1)
        val wanted = top + each.sum() + (if (more > 0) lineHigh else 0) + free.toInt() - beyond + foot
        val all = wanted.coerceIn(high)

        val room = (all - top - foot + beyond).toFloat()
        val now = CardRoom.of(each.map { it / density }, lineHigh / density, room / density, wide / density, more > 0)
        val hasLine = more > 0 || now.shown < rows.size
        // Somebody may only want to know how high all of this would be. Then nothing changes.
        if (line.isReal) there.haveRoom(now.shown, many, hasEnd = high.last != Constraints.Infinity)

        val shown = rows.take(now.shown) + if (hasLine) listOf(line) else emptyList()
        val highs = (each.take(now.shown) + if (hasLine) listOf(lineHigh) else emptyList()).map(Int::toFloat)
        val places =
            when {
                look is RowsLook.Grows ->
                    RowPlaces.growing(highs, room, look.most.take(now.shown).map { it.toPx() } + lineHigh.toFloat())
                now.isFew ->
                    RowPlaces.fromTheTop(highs, CardRoom.LEAST.dp.toPx(), (CardRoom.APART - CardRoom.LEAST).dp.toPx())
                else -> RowPlaces.sharing(highs, room)
            }.map { top + it.roundToInt() }
        for ((i, part) in shown.withIndex()) {
            val end = places[i + 1] - if (part === line) beyond else 0
            part.fill(IntSize(wide, maxOf(0, end - places[i]))).at(0, places[i])
        }
        below?.at(0, all - foot)
        return IntSize(wide, all)
    }
}

/** Small words in a card, such as a second line below a name. */
@Composable
internal fun cardSmall(): TextStyle = MaterialTheme.typography.bodySmall.withFullLines()

/** The words of a card. */
@Composable
internal fun cardWords(): TextStyle = MaterialTheme.typography.bodyMedium.withFullLines()

/** So much is free above and below the words of a row, however little room there is. */
internal val ROW_AROUND = Space.space05

/** Where nobody says how high a list is, each row that grows is so much higher than it has to be. */
private val ROW_GROWS = 12.dp
