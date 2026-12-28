package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import kotlin.math.max
import kotlin.math.min

/**
 * A **table** in a formatted text. It is as wide as the text around it. Each column gets as much of
 * that as its words need, and the words break. Where there are too many columns for that, the table
 * scrolls sideways, also with the arrow keys. So nothing is cut off.
 *
 * @param head the first row, which says what is in the columns. Without words in it, there is none.
 * @param rows the other rows, from the top to the bottom. A cell is a text, or an [AnnotatedString]
 *   with bold words, links and code in it. A row that is too short is filled up.
 * @param modifier outer modifier.
 * @param align where the words of each column stand. A column without a value has them at its start.
 * @param style the style of the text around it.
 * @param label what a screen reader calls the table when the keyboard stops at it.
 */
@Composable
fun NockerlProseTable(
    head: List<CharSequence>,
    rows: List<List<CharSequence>>,
    modifier: Modifier = Modifier,
    align: List<TextAlign> = emptyList(),
    style: NockerlProseStyle = nockerlProseStyle(),
    label: String = "Table",
) {
    val hasHead = head.any { it.isNotEmpty() }
    val lines = if (hasHead) listOf(head) + rows else rows
    val columns = lines.maxOfOrNull { it.size } ?: 0
    if (columns == 0) return
    Layout(
        modifier =
            modifier
                .fillMaxWidth()
                .clip(NockerlPanelShape)
                .border(width = 1.dp, color = style.line, shape = NockerlPanelShape)
                .semantics { collectionInfo = CollectionInfo(rowCount = lines.size, columnCount = columns) }
                .scrollsSideways(rememberScrollState(), label, NockerlPanelShape),
        content = {
            for ((row, cells) in lines.withIndex()) {
                for (column in 0 until columns) {
                    Cell(
                        text = cells.getOrElse(column) { "" },
                        place = CollectionItemInfo(row, rowSpan = 1, column, columnSpan = 1),
                        isHead = hasHead && row == 0,
                        isLast = row == lines.lastIndex,
                        align = align.getOrElse(column) { TextAlign.Start },
                        style = style,
                    )
                }
            }
        },
    ) { cells, space ->
        val letters = style.table.fontSize.toPx()
        val widths =
            columnWidths(
                cells = cells.chunked(columns),
                // It may be wider than its place, but not narrower.
                space = space.minWidth,
                readable = (letters * READABLE).toInt(),
                comfortable = (letters * COMFORTABLE).toInt(),
            )
        val placed =
            cells.chunked(columns).map { row ->
                val height = row.withIndex().maxOf { (column, cell) -> cell.minIntrinsicHeight(widths[column]) }
                row.mapIndexed { column, cell -> cell.measure(Constraints.fixed(widths[column], height)) }
            }
        layout(widths.sum(), placed.sumOf { it.first().height }) {
            var y = 0
            for (line in placed) {
                var x = 0
                for (cell in line) {
                    cell.placeRelative(x, y)
                    x += cell.width
                }
                y += line.first().height
            }
        }
    }
}

@Composable
private fun Cell(
    text: CharSequence,
    place: CollectionItemInfo,
    isHead: Boolean,
    isLast: Boolean,
    align: TextAlign,
    style: NockerlProseStyle,
) {
    val ground = if (isHead) LocalNockerlColors.current.cardSurface3 else Color.Transparent
    Box(
        modifier =
            Modifier
                .background(ground)
                .edges(style.line, atStart = place.columnIndex > 0, below = !isLast)
                .semantics(mergeDescendants = true) {
                    collectionItemInfo = place
                    if (isHead) heading()
                }.padding(style.cell),
    ) {
        NockerlProseText(
            text = text as? AnnotatedString ?: AnnotatedString(text.toString()),
            modifier = Modifier.fillMaxWidth(),
            style = (if (isHead) style.tableHead else style.table).copy(textAlign = align),
        )
    }
}

/** The lines between the cells. The outer ones belong to the frame. */
private fun Modifier.edges(
    color: Color,
    atStart: Boolean,
    below: Boolean,
): Modifier =
    drawBehind {
        val line = 1.dp.toPx()
        val start = if (layoutDirection == LayoutDirection.Ltr) 0f else size.width - line
        if (atStart) drawRect(color, topLeft = Offset(start, 0f), size = Size(line, size.height))
        if (below) drawRect(color, topLeft = Offset(0f, size.height - line), size = Size(size.width, line))
    }

private fun columnWidths(
    cells: List<List<IntrinsicMeasurable>>,
    space: Int,
    readable: Int,
    comfortable: Int,
): IntArray {
    val columns = cells.first().indices
    val natural = columns.map { column -> cells.maxOf { it[column].maxIntrinsicWidth(Constraints.Infinity) } }
    val longestWord = columns.map { column -> cells.maxOf { it[column].minIntrinsicWidth(Constraints.Infinity) } }
    return shareWidth(natural, longestWord, space, readable, comfortable)
}

/**
 * How wide each column is, in a table with room for [space].
 *
 * When all words fit into one line, the columns share what is left. When they don't, each column gives
 * away a part of what it would like to have, but keeps its longest word and a [readable] width. When
 * that is still too wide, the table scrolls, and there is no need to be narrow any more: then a column
 * is as wide as its words, up to a [comfortable] width.
 */
internal fun shareWidth(
    natural: List<Int>,
    longestWord: List<Int>,
    space: Int,
    readable: Int,
    comfortable: Int,
): IntArray {
    val least = natural.indices.map { max(min(longestWord[it], comfortable), min(natural[it], readable)) }
    val widths =
        when {
            natural.sum() <= space -> natural.map { it + (space - natural.sum()) * it / max(1, natural.sum()) }
            least.sum() <= space -> {
                val (left, wanted) = space - least.sum() to natural.sum() - least.sum()
                least.indices.map { least[it] + (left.toLong() * (natural[it] - least[it]) / wanted).toInt() }
            }
            else -> return IntArray(natural.size) { max(least[it], min(natural[it], comfortable)) }
        }.toIntArray()
    // What rounding has left over goes to the last column, so that the table fills its place.
    widths[widths.lastIndex] += space - widths.sum()
    return widths
}

/** About 12 letters, with the room around them. A column of text is hard to read when it is narrower. */
private const val READABLE = 7.3f

/** About 30 letters. */
private const val COMFORTABLE = 16f
