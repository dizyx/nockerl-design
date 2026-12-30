package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.AlignmentLine
import androidx.compose.ui.layout.FirstBaseline
import androidx.compose.ui.layout.HorizontalAlignmentLine
import androidx.compose.ui.layout.LastBaseline
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.layout.VerticalAlignmentLine
import androidx.compose.ui.layout.layout
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.isSpecified
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Finds where the first lines of anything end, also of a text with lists, tables and code in it. Each text in it
 * [says where its own are][saysItsLines], in the same moment in which all of it gets its size. So nothing jumps.
 *
 * A text that an app draws by itself says nothing. Then it is only known where the first and the last line of all of it
 * stand.
 *
 * @param most so many lines are the first ones.
 */
@Stable
internal class FirstLines(
    private val most: Int,
) {
    /**
     * One text in it. Compose hands [place] on to whatever is around it, and there it says where the text stands.
     *
     * @param high how high one of its lines is.
     */
    class Known(
        var lines: () -> Lines?,
        var high: Dp,
    ) {
        private val top = HorizontalAlignmentLine { one, other -> minOf(one, other) }
        private val left = VerticalAlignmentLine { one, other -> minOf(one, other) }
        val place: Map<AlignmentLine, Int> = mapOf(top to 0, left to 0)

        /** `null` for something without a place, which nobody sees. */
        fun placeIn(all: Placeable): IntOffset? {
            val (x, y) = all[left] to all[top]
            return if (x == AlignmentLine.Unspecified || y == AlignmentLine.Unspecified) null else IntOffset(x, y)
        }
    }

    /** How the last line shows that there is more. */
    enum class Look { DOTS, FADES_TO_ITS_END, FADES_DOWN }

    /** The last of the first lines. */
    data class End(
        /** Where it begins, in pixels from the top of all of it. */
        val from: Int,
        /** Where it ends. */
        val at: Int,
        val look: Look,
        /** The text that it belongs to, when that one is known. */
        val text: Known? = null,
        /** Where that text stands, and which of its lines this is. */
        val place: IntOffset = IntOffset.Zero,
        val line: Int = 0,
    )

    private class Row(
        val from: Float,
        val at: Float,
        val text: Known,
        val place: IntOffset,
        val line: Int,
        val isPlain: Boolean,
    ) {
        /** Whether nothing else stands beside it. */
        var isAlone = true
        val middle get() = (from + at) / 2
    }

    private val texts = mutableListOf<Known>()

    /** Where they end, when there is more than that. */
    var end by mutableStateOf<End?>(null)
        private set

    /** How high a line of the first text in it is, also before anybody has [looked][look]. */
    val high: Dp? get() = texts.firstOrNull()?.high?.takeIf { it.isSpecified }

    /** So high was [all of it][look] when somebody looked the last time. */
    var whole = 0
        private set

    fun add(text: Known) {
        texts += text
    }

    fun forget(text: Known) {
        texts -= text
    }

    /**
     * @param line how high a line is in a text that is not known.
     * @param least what would hide no more than this is shown whole.
     */
    fun look(
        all: Placeable,
        line: Float,
        least: Int,
    ) {
        whole = all.height
        end = find(all, line)?.takeIf { all.height - it.at > least }
    }

    private fun find(
        all: Placeable,
        line: Float,
    ): End? {
        val (first, last) = all[FirstBaseline] to all[LastBaseline]
        // There are no words in it.
        if (first == AlignmentLine.Unspecified) return null
        val rows = rowsIn(all)
        val isKnown = rows.isNotEmpty() && first.toFloat() in rows.first().from..rows.first().at
        if (!isKnown || (rows.size <= most && last > rows.last().at)) return guess(all.height, first, last, line)
        if (rows.size <= most) return null
        val row = rows[most - 1]
        val look = if (row.isPlain && row.isAlone) Look.DOTS else Look.FADES_TO_ITS_END
        return End(row.from.roundToInt(), row.at.roundToInt(), look, row.text, row.place, row.line)
    }

    /** What one sees as lines. A row of a table is one of them. */
    private fun rowsIn(all: Placeable): List<Row> {
        val lines =
            texts.flatMap { text ->
                val place = text.placeIn(all) ?: return@flatMap emptyList()
                // When this changes, the text gets another size, and somebody looks again.
                val said = Snapshot.withoutReadObservation { text.lines() } ?: return@flatMap emptyList()
                said.first(most + 1).map { (line, area) ->
                    Row(place.y + area.start, place.y + area.endInclusive, text, place, line, said is TextLines)
                }
            }
        val rows = mutableListOf<Row>()
        for (line in lines.sortedBy { it.middle }) {
            val before = rows.lastOrNull()
            // What is not lower than the one before belongs to it, like the next cell of a table.
            if (before == null || line.middle >= before.at) rows += line else before.isAlone = false
        }
        return rows
    }

    /**
     * For a text that says nothing. When it has one line below the other, all of them equally high, it is known where the
     * last one ends, only not how far it goes. Otherwise that may go through the middle of some letters, so it fades out.
     */
    private fun guess(
        height: Int,
        first: Int,
        last: Int,
        line: Float,
    ): End {
        val count = (height / line).roundToInt().coerceAtLeast(1)
        val each = height / count.toFloat()
        if (first < each && abs(last - first - (count - 1) * each) <= 1f) {
            val (from, at) = (each * (most - 1)).roundToInt() to (each * most).roundToInt()
            return End(from, at, Look.FADES_TO_ITS_END)
        }
        // Something else stands above the first words, when they are so far down.
        val top = if (first < line) 0f else first - line * FEET
        val at = (top + line * most).roundToInt()
        return End(at - line.roundToInt(), at, Look.FADES_DOWN)
    }
}

/** Only what shows the first lines of something asks for them. */
internal val LocalFirstLines = compositionLocalOf<FirstLines?> { null }

@Composable
internal fun Modifier.saysItsFirstLines(
    high: Dp,
    lines: () -> Lines?,
): Modifier {
    val first = LocalFirstLines.current ?: return this
    val text = remember { FirstLines.Known(lines, high) }
    SideEffect {
        text.lines = lines
        text.high = high
    }
    DisposableEffect(first, text) {
        first.add(text)
        onDispose { first.forget(text) }
    }
    return layout { measurable, space ->
        val all = measurable.measure(space)
        layout(all.width, all.height, text.place) { all.place(0, 0) }
    }
}

/** How far down in a line the feet of its letters stand. */
private const val FEET = 0.76f
