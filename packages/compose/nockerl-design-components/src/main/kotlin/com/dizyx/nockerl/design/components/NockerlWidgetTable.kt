package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight

/**
 * One column of a [NockerlWidgetTable], behind the one with the names.
 *
 * @property label what it means. A screen reader says it before each value.
 * @property sign an icon, 16 large. Without it, the [label] stands there.
 */
@Immutable
data class NockerlWidgetColumn(
    val label: String,
    val sign: NockerlWidgetSign? = null,
)

/**
 * What stands in a cell of a [NockerlWidgetTable]: a text such as "41 %", a state, or a text with the sign and the color of
 * its state. No other value has a color.
 */
@Immutable
data class NockerlWidgetValue(
    val text: String? = null,
    val state: NockerlWidgetState? = null,
)

/**
 * One row of a [NockerlWidgetTable].
 *
 * @property id what it is, different from all others.
 * @property name what it is called. A long name ends with three dots.
 * @property values what stands behind the name, from left to right. A row may have fewer than the others.
 * @property says a second line below the name, small and gray, for a card with much room.
 * @property canOpen with `false` it leads nowhere, and is no button when all others are.
 */
@Immutable
data class NockerlWidgetTableRow(
    val id: String,
    val name: String,
    val values: List<NockerlWidgetValue>,
    val says: String? = null,
    val canOpen: Boolean = true,
)

/**
 * A small table in a card: a name at the left, and a few values at the right. For servers, domains and versions. For a table
 * in a text there is [NockerlProseTable].
 *
 * Its head has only signs, and a screen reader says what they mean. All rows are equally high. In a place that has a height,
 * such as a card of a grid, they share it. Are there more than have room, the last line says how many.
 *
 * ```
 * NockerlWidgetTable(
 *     rows = listOf(
 *         NockerlWidgetTableRow("web", "website", listOf(NockerlWidgetValue("41 %"))),
 *         NockerlWidgetTableRow("mail", "mail", listOf(NockerlWidgetValue("91 %", NockerlWidgetState.WAITS))),
 *     ),
 *     columns = listOf(NockerlWidgetColumn("Load", NockerlWidgetSign.Icon(cpu))),
 *     contentDescription = "Servers",
 * )
 * ```
 *
 * @param rows from the top to the bottom.
 * @param modifier for the table. It is as wide as its place.
 * @param columns the head: one sign above each column of values. Without it, there is none.
 * @param more how many rows there are besides these. The last line counts them with the ones that have no room.
 * @param onOpen makes every row a button, and is called with the [id][NockerlWidgetTableRow.id] of the one that somebody has
 *   tapped.
 * @param contentDescription what a screen reader calls the table, such as "Servers".
 */
@Composable
fun NockerlWidgetTable(
    rows: List<NockerlWidgetTableRow>,
    modifier: Modifier = Modifier,
    columns: List<NockerlWidgetColumn> = emptyList(),
    more: Int = 0,
    onOpen: ((id: String) -> Unit)? = null,
    contentDescription: String? = null,
) {
    val there = remember { RowsThere() }
    val made = rows.take(there.made)
    val values = maxOf(1, columns.size, made.maxOfOrNull { it.values.size } ?: 0)
    val hasHead = columns.isNotEmpty()
    val words = cardWords()
    val letters = words.fontSize
    val lineAbove = Modifier.line(LocalNockerlColors.current.cardHairline, atTop = true)
    Layout(
        contents =
            listOf(
                { if (hasHead) for (i in 0 until values) HeadCell(columns.getOrNull(i)) },
                {
                    for ((i, row) in made.withIndex()) {
                        key(row.id) {
                            val line = if (i > 0 || hasHead) lineAbove else Modifier
                            val opens = onOpen?.takeIf { row.canOpen }
                            Spacer(there.modifierOf(i).then(line).opensWhole(row.id, opens, row.said(columns)))
                        }
                    }
                },
                { for (row in made) key(row.id) { NameCell(row, words) } },
                {
                    for (row in made) {
                        key(
                            row.id,
                        ) { for (i in 0 until values) ValueCell(row.values.getOrNull(i), words) }
                    }
                },
                { MoreLine(there, rows.size, more, lineAbove) },
            ),
        modifier = modifier.listOf(contentDescription),
        measurePolicy =
            remember(rows.size, more, values, letters) { WidgetTableLayout(there, rows.size, more, values, letters) },
    )
}

/** "website, Load: 41 %, Memory: 18 GB" */
private fun NockerlWidgetTableRow.said(columns: List<NockerlWidgetColumn>): String {
    val its =
        values.mapIndexedNotNull { i, value ->
            val words = listOfNotNull(value.text?.takeIf { it.isNotEmpty() }, value.state?.said).joinToString()
            val label = columns.getOrNull(i)?.label.orEmpty()
            if (words.isEmpty() || label.isEmpty()) words.ifEmpty { null } else "$label: $words"
        }
    return (listOfNotNull(name, says) + its).joinToString()
}

/** What stands in a cell is only for the eye. The row says all of it. */
private val Unsaid = Modifier.clearAndSetSemantics { }

@Composable
private fun HeadCell(column: NockerlWidgetColumn?) =
    Row(modifier = Unsaid) {
        val ink = LocalNockerlColors.current.onCardMuted
        val sign = column?.sign
        if (sign != null) {
            WidgetSign(sign, ink, icon = 16.dp)
        } else {
            Text(
                text = column?.label.orEmpty(),
                color = ink,
                overflow = TextOverflow.Ellipsis,
                maxLines = 1,
                style = cardSmall().copy(fontWeight = NockerlLabelWeight),
            )
        }
    }

@Composable
private fun NameCell(
    row: NockerlWidgetTableRow,
    words: TextStyle,
) = Column(modifier = Unsaid) {
    val colors = LocalNockerlColors.current
    Text(row.name, color = colors.onCard, overflow = TextOverflow.Ellipsis, maxLines = 1, style = words)
    row.says?.let {
        Text(it, color = colors.onCardMuted, overflow = TextOverflow.Ellipsis, maxLines = 1, style = cardSmall())
    }
}

@Composable
private fun ValueCell(
    value: NockerlWidgetValue?,
    words: TextStyle,
) = Row(
    modifier = Unsaid,
    horizontalArrangement = Arrangement.spacedBy(6.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    val colors = LocalNockerlColors.current
    val text = value?.text?.takeIf { it.isNotEmpty() }
    value?.state?.let { StateSign(it, (if (text == null) 16.dp else 14.dp).grownWith(words.fontSize), isSmall = true) }
    if (text != null) {
        Text(
            text = text,
            modifier = Modifier.weight(1f, fill = false),
            color = value.state?.wordsInk(colors) ?: colors.onCardMuted,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
            // All digits are equally wide, so numbers below each other can be compared.
            style = words.copy(fontFeatureSettings = "tnum"),
        )
    }
}
