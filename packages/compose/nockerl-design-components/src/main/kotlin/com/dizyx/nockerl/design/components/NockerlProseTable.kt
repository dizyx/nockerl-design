package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.CollectionItemInfo
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.collectionItemInfo
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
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
 * @param plain only thin lines and no box, in small letters: a few settings in a card. Its cells are in the letters for
 *   code, and gray from the third column on. It has its own look, whatever [style] says.
 */
@Composable
fun NockerlProseTable(
    head: List<CharSequence>,
    rows: List<List<CharSequence>>,
    modifier: Modifier = Modifier,
    align: List<TextAlign> = emptyList(),
    style: NockerlProseStyle = nockerlProseStyle(),
    label: String = "Table",
    plain: Boolean = false,
) {
    val look = if (plain) plainLook() else boxedLook(style)
    val hasHead = head.any { it.isNotEmpty() }
    val lines = if (hasHead) listOf(head) + rows else rows
    val columns = lines.maxOfOrNull { it.size } ?: 0
    if (columns == 0) return
    val place = remember { PlaceToScroll() }
    Layout(
        modifier =
            modifier
                .fillMaxWidth()
                .then(look.frame)
                .semantics { collectionInfo = CollectionInfo(rowCount = lines.size, columnCount = columns) }
                .scrollsSideways(rememberScrollState(), label, look.shape, if (look.isBoxed) EDGE else 0.dp, place),
        content = {
            for ((row, cells) in lines.withIndex()) {
                for (column in 0 until columns) {
                    Cell(
                        text = cells.getOrElse(column) { "" },
                        place = CollectionItemInfo(row, rowSpan = 1, column, columnSpan = 1),
                        isHead = hasHead && row == 0,
                        isLast = row == lines.lastIndex,
                        align = align.getOrElse(column) { TextAlign.Start },
                        look = look,
                    )
                }
            }
        },
        measurePolicy = remember(columns, look, place) { RowsAndColumns(columns, look.head.fontSize, place) },
    )
}

/** Shares the width among the columns, and makes each row as high as its highest cell. */
private class RowsAndColumns(
    private val columns: Int,
    private val letters: TextUnit,
    private val place: PlaceToScroll,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        // It may be wider than its place, but not narrower.
        val widths = widths(measurables, constraints.minWidth)
        val rows =
            measurables.chunked(columns).map { row ->
                val height = row.high(widths)
                row.mapIndexed { column, cell -> cell.measure(Constraints.fixed(widths[column], height)) }
            }
        return layout(widths.sum(), rows.sumOf { it.first().height }) {
            var y = 0
            for (row in rows) {
                var x = 0
                for (cell in row) {
                    cell.placeRelative(x, y)
                    x += cell.width
                }
                y += row.first().height
            }
        }
    }

    private fun Density.widths(
        cells: List<IntrinsicMeasurable>,
        space: Int,
    ): IntArray =
        columnWidths(
            cells = cells.chunked(columns),
            space = space,
            readable = (letters.toPx() * READABLE).toInt(),
            comfortable = (letters.toPx() * COMFORTABLE).toInt(),
        )

    private fun List<IntrinsicMeasurable>.high(widths: IntArray): Int =
        withIndex().maxOf { (column, cell) -> cell.minIntrinsicHeight(widths[column]) }

    private fun Density.high(cells: List<IntrinsicMeasurable>): Int {
        val widths = widths(cells, space = place.width.takeIf { it != Constraints.Infinity } ?: 0)
        return cells.chunked(columns).sumOf { it.high(widths) }
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = widths(measurables, space = 0).sum()

    /** So wide that no words have to break. A row gives it that much, or all that is left. */
    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = measurables.chunked(columns).natural().sum()

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = high(measurables)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = high(measurables)
}

/** What a table looks like. */
@Immutable
private class TableLook(
    /** Around all of it. */
    val frame: Modifier,
    val shape: Shape,
    val head: TextStyle,
    val headGround: Color,
    /** The words in the first two columns, and in the others. */
    val words: TextStyle,
    val more: TextStyle,
    val line: Color,
    /** Whether there is a line between two columns, and one below the last row. */
    val isBoxed: Boolean,
    val headRoom: PaddingValues,
    val room: PaddingValues,
)

/** In a frame, with lines between all cells. */
@Composable
private fun boxedLook(style: NockerlProseStyle): TableLook {
    val colors = LocalNockerlColors.current
    return remember(style, colors) {
        val frame = Modifier.clip(NockerlPanelShape).border(width = EDGE, color = style.line, shape = NockerlPanelShape)
        TableLook(
            frame = frame,
            shape = NockerlPanelShape,
            head = style.tableHead,
            headGround = colors.cardSurface3,
            words = style.table,
            more = style.table,
            line = style.line,
            isBoxed = true,
            headRoom = style.cell,
            room = style.cell,
        )
    }
}

/** Only a thin line below each row. */
@Composable
private fun plainLook(): TableLook {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.bodySmall
    return remember(small, colors) {
        val style = small.copy(lineHeight = 18.sp).withFullLines()
        val code = style.nockerlMono()
        TableLook(
            frame = Modifier,
            shape = RectangleShape,
            head = style.copy(fontWeight = NockerlLabelWeight, color = colors.onCardMuted),
            headGround = Color.Transparent,
            words = code.copy(color = colors.onCard),
            more = code.copy(color = colors.onCardMuted),
            line = colors.cardHairline,
            isBoxed = false,
            headRoom = PaddingValues(top = Space.space1, end = Space.space2, bottom = Space.space1),
            room = PaddingValues(top = 5.dp, end = Space.space2, bottom = 5.dp),
        )
    }
}

@Composable
private fun Cell(
    text: CharSequence,
    place: CollectionItemInfo,
    isHead: Boolean,
    isLast: Boolean,
    align: TextAlign,
    look: TableLook,
) {
    val words = if (place.columnIndex < 2) look.words else look.more
    val atStart = look.isBoxed && place.columnIndex > 0
    val below = !look.isBoxed || !isLast
    Box(
        modifier =
            Modifier
                .background(if (isHead) look.headGround else Color.Transparent)
                .edges(look.line, atStart, below)
                .semantics(mergeDescendants = true) {
                    collectionItemInfo = place
                    if (isHead) heading()
                }.padding((if (isHead) look.headRoom else look.room).withLines(atStart, below)),
    ) {
        NockerlProseText(
            text = text as? AnnotatedString ?: AnnotatedString(text.toString()),
            modifier = Modifier.fillMaxWidth(),
            style = (if (isHead) look.head else words).copy(textAlign = align),
        )
    }
}

/** What is free around the words in a cell, and the lines between the cells have some room, too. */
@Composable
private fun PaddingValues.withLines(
    atStart: Boolean,
    below: Boolean,
): PaddingValues {
    val direction = LocalLayoutDirection.current
    return PaddingValues(
        start = calculateStartPadding(direction) + if (atStart) EDGE else 0.dp,
        top = calculateTopPadding(),
        end = calculateEndPadding(direction),
        bottom = calculateBottomPadding() + if (below) EDGE else 0.dp,
    )
}

/** The lines between the cells. The outer ones belong to the frame. */
private fun Modifier.edges(
    color: Color,
    atStart: Boolean,
    below: Boolean,
): Modifier =
    drawBehind {
        val line = EDGE.toPx()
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
    val longestWord = columns.map { column -> cells.maxOf { it[column].minIntrinsicWidth(Constraints.Infinity) } }
    return shareWidth(cells.natural(), longestWord, space, readable, comfortable)
}

/** How wide each column is when no words in it break. */
private fun List<List<IntrinsicMeasurable>>.natural(): List<Int> =
    first().indices.map { column -> maxOf { it[column].maxIntrinsicWidth(Constraints.Infinity) } }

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

/** About 11 letters, with the room around them. A column of text is hard to read when it is narrower. */
private const val READABLE = 7.3f

/** About 28 letters. */
private const val COMFORTABLE = 16f
