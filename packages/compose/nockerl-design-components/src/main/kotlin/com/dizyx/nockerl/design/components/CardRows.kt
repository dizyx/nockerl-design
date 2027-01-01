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

    /** Whether this one has room. As long as the list has not found that out, none has. */
    fun hasRoom(row: Int): Boolean = shown != Int.MAX_VALUE && row < shown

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
 * @param there finds out which of them have room.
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
    there: RowsThere = remember { RowsThere() },
    isLarge: Boolean = LocalWidgetIsLarge.current,
    row: @Composable (i: Int, modifier: Modifier) -> Unit,
) = Layout(
    contents =
        listOf(
            {
                val limit = if (isLarge) ids.size else minOf(ids.size, there.made)
                for (i in 0 until limit) key(ids[i]) { row(i, if (isLarge) Modifier else there.modifierOf(i)) }
            },
            { MoreLine(there, ids.size, more, isLarge = isLarge) },
            { below?.invoke() },
        ),
    modifier = modifier,
    measurePolicy =
        remember(ids.size, more, above, look, isLarge) {
            CardRowsLayout(there, ids.size, more, above, look, isLarge)
        },
)

/** The last line of a list in a card, for the rows that have no room there. */
@Composable
internal fun MoreLine(
    there: RowsThere,
    many: Int,
    more: Int,
    modifier: Modifier = Modifier,
    isLarge: Boolean = LocalWidgetIsLarge.current,
) = Box(
    modifier = modifier.padding(vertical = if (isLarge) LARGE_ROW_AROUND else ROW_AROUND),
    contentAlignment = Alignment.CenterStart,
) {
    val hidden = if (isLarge) 0 else maxOf(0, many - there.shown)
    MoreWords(more + hidden)
}

/** "and 1,194 more" */
@Composable
internal fun MoreWords(more: Int) {
    val words = if (more > 0) "and ${chartNumber(more)} more" else ""
    Text(
        text = words,
        modifier =
            if (words.isNotEmpty()) {
                Modifier.glideWord(
                    "word $words",
                    slot = "more",
                    fontSize = cardSmall().fontSize,
                )
            } else {
                Modifier
            },
        color = LocalNockerlColors.current.onCardMuted,
        overflow = TextOverflow.Ellipsis,
        maxLines = 1,
        style = cardSmall().copy(fontWeight = NockerlLabelWeight),
    )
}

/** How the rows of a list in a card share its height. */
internal sealed interface RowsLook {
    /** So far is the free room below the words of the last one beyond the lower edge of the list. */
    val beyond: Dp

    /** Between two of them it is so much more than it has to be, where nobody says how high the list is. */
    val between: Dp

    /** Words stay as they are, and what is free is between them. Only a few in a tall card begin at its top. */
    data object Words : RowsLook {
        override val beyond = 0.dp
        override val between = (CardRoom.APART - CardRoom.LEAST).dp
    }

    /**
     * Something in each row grows with it. They begin at the top.
     *
     * @property most how high each row may be.
     */
    data class Grows(
        val most: List<Dp>,
        override val beyond: Dp,
    ) : RowsLook {
        override val between = 12.dp
    }

    /** The first one stands at the top and the last one at the lower edge. Each is only as high as its words. */
    data object Apart : RowsLook {
        override val beyond = ROW_AROUND
        override val between = Words.between
    }
}

private class CardRowsLayout(
    private val there: RowsThere,
    private val many: Int,
    private val more: Int,
    private val above: Dp,
    private val look: RowsLook,
    private val isLarge: Boolean,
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
        if (isLarge) return arrangeLarge(parts, width, high)
        val (rows, lines, last) = parts
        val wide = if (width == Constraints.Infinity) parts.flatten().maxOf { it.wanted } else width
        val below = last.singleOrNull()?.across(wide)
        val (top, foot) = above.roundToPx() to (below?.height ?: 0)
        val beyond = look.beyond.roundToPx()
        val each = rows.map { it.heightIn(wide) }
        val line = lines.single()
        val lineHigh = line.heightIn(wide) + beyond

        val places = rows.size + if (more > 0) 1 else 0
        val free = look.between.toPx() * if (look == RowsLook.Apart) maxOf(0, places - 1) else places + 1
        val wanted = top + each.sum() + (if (more > 0) lineHigh else 0) + free.toInt() - beyond + foot
        val all = wanted.coerceIn(high)

        val room = (all - top - foot + beyond).toFloat()
        val now = CardRoom.of(each.map { it / density }, lineHigh / density, room / density, wide / density, more > 0)
        val hasLine = more > 0 || now.shown < rows.size
        // Somebody may only want to know how high all of this would be. Then nothing changes.
        if (line.isReal) there.haveRoom(now.shown, many, hasEnd = high.last != Constraints.Infinity)

        val shown = rows.take(now.shown) + if (hasLine) listOf(line) else emptyList()
        val highs = (each.take(now.shown) + if (hasLine) listOf(lineHigh) else emptyList()).map(Int::toFloat)
        val tops = placesOf(highs, room, now).map { top + it.roundToInt() }
        for ((i, part) in shown.withIndex()) {
            val its = if (look == RowsLook.Apart) highs[i].toInt() else tops[i + 1] - tops[i]
            part.fill(IntSize(wide, maxOf(0, its - if (part === line) beyond else 0))).at(0, tops[i])
        }
        below?.at(0, all - foot)
        return IntSize(wide, all)
    }

    /** In a large card every row is shown; the scroll area around it scrolls when there are more than fit. */
    private fun Density.arrangeLarge(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val (rows, lines, last) = parts
        val wide = if (width == Constraints.Infinity) parts.flatten().maxOf { it.wanted } else width
        val below = last.singleOrNull()?.across(wide)
        val (top, foot) = above.roundToPx() to (below?.height ?: 0)
        val line = lines.single()
        val hasLine = more > 0
        if (line.isReal) there.haveRoom(rows.size, many, hasEnd = false)
        val minRow = if (look is RowsLook.Grows) LARGE_GROWS_MIN.roundToPx() else 0
        val each = rows.map { maxOf(minRow, it.heightIn(wide)) }
        val lineHigh = if (hasLine) line.heightIn(wide) else 0
        val shown = rows + if (hasLine) listOf(line) else emptyList()
        val highs = (each + if (hasLine) listOf(lineHigh) else emptyList()).map(Int::toFloat)

        if (look == RowsLook.Apart) {
            val gap = LARGE_LOG_GAP.roundToPx()
            val wanted = top + each.sum() + lineHigh + gap * maxOf(0, shown.size - 1) + foot
            val all = wanted.coerceIn(high)
            var y = top
            for ((i, part) in shown.withIndex()) {
                part.fill(IntSize(wide, highs[i].toInt())).at(0, y)
                y += highs[i].toInt() + gap
            }
            below?.at(0, all - foot)
            return IntSize(wide, all)
        }

        val natural = top + each.sum() + lineHigh + foot
        val all = natural.coerceIn(high)
        val room = maxOf(highs.sum(), (all - top - foot).toFloat())
        val tops =
            when (look) {
                is RowsLook.Grows ->
                    RowPlaces.growing(
                        highs,
                        room,
                        look.most.map { it.toPx() } + if (hasLine) listOf(lineHigh.toFloat()) else emptyList(),
                    )
                else -> {
                    val extra = if (shown.isEmpty()) 0f else maxOf(0f, room - highs.sum()) / shown.size
                    highs.runningFold(0f) { at, h -> at + h + extra }
                }
            }.map { top + it.roundToInt() }
        for ((i, part) in shown.withIndex()) {
            part.fill(IntSize(wide, maxOf(0, tops[i + 1] - tops[i]))).at(0, tops[i])
        }
        below?.at(0, all - foot)
        return IntSize(wide, all)
    }

    /** Where each of them begins that has room, with its line. */
    private fun Density.placesOf(
        highs: List<Float>,
        room: Float,
        now: CardRoom,
    ): List<Float> {
        val between = look.between.toPx()
        return when (look) {
            is RowsLook.Grows ->
                RowPlaces.growing(highs, room, look.most.take(now.shown).map { it.toPx() } + highs.drop(now.shown))
            RowsLook.Apart ->
                RowPlaces.apart(highs, if (now.isFew) highs.sum() + between * (highs.size - 1) else room)
            RowsLook.Words ->
                if (now.isFew) {
                    RowPlaces.fromTheTop(highs, CardRoom.LEAST.dp.toPx(), between)
                } else {
                    RowPlaces.sharing(highs, room)
                }
        }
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

/** Vertical padding around a row inside a large card. */
internal val LARGE_ROW_AROUND = 6.dp

/** Gap between log lines inside a large card. */
private val LARGE_LOG_GAP = 18.dp

/** Minimum height of a row with small mountains inside a large card. */
private val LARGE_GROWS_MIN = 50.dp
