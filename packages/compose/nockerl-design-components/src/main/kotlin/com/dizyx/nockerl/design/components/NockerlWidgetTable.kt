package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space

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
 * @property external it leads to another website: the name gets a small sign behind it, and what `onOpen` opens is the page of
 *   that site. Without `onOpen` it draws nothing.
 */
@Immutable
data class NockerlWidgetTableRow(
    val id: String,
    val name: String,
    val values: List<NockerlWidgetValue>,
    val says: String? = null,
    val canOpen: Boolean = true,
    val external: Boolean = false,
)

/**
 * A small table in a card: a name at the left, and a few values at the right. For servers, domains and versions. For a table
 * in a text there is [NockerlProseTable].
 *
 * Its head has only signs, and a screen reader says what they mean. All rows are equally high. With a height, such as the one
 * of a card, they share it. Are there more than have room, the last line says how many.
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
 * @param modifier for the table. It is as wide as its place. In a card, `Modifier.fillMaxHeight()` gives it all of the height.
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
    val isLarge = LocalWidgetIsLarge.current
    val made = if (isLarge) rows else rows.take(there.made)
    val values = maxOf(1, columns.size, made.maxOfOrNull { it.values.size } ?: 0)
    val hasHead = columns.isNotEmpty()
    val words = widgetWords()
    val letters = words.fontSize
    val lineAbove = Modifier.glideFadeOnly().line(LocalNockerlColors.current.cardHairline, atTop = true)
    Layout(
        contents =
            listOf(
                { if (hasHead) for (i in 0 until values) HeadCell(columns.getOrNull(i), i) },
                {
                    for ((i, row) in made.withIndex()) {
                        key(row.id) {
                            val line = if (i > 0 || hasHead) lineAbove else Modifier
                            val opens = onOpen?.takeIf { row.canOpen }
                            val focusMod = if (isLarge) Modifier else there.modifierOf(i)
                            val said = row.said(columns, outside = row.goesOut(onOpen))
                            Spacer(focusMod.then(line).opensWhole(row.id, opens, said))
                        }
                    }
                },
                { for (row in made) key(row.id) { NameCell(row, words, outside = row.goesOut(onOpen)) } },
                {
                    for (row in made) {
                        key(row.id) { for (i in 0 until values) ValueCell(row, i, row.values.getOrNull(i), words) }
                    }
                },
                { MoreLine(there, rows.size, more, lineAbove, isLarge = isLarge) },
            ),
        modifier = modifier.listOf(contentDescription),
        measurePolicy =
            remember(rows.size, more, values, letters, isLarge) {
                WidgetTableLayout(there, rows.size, more, values, letters, isLarge)
            },
    )
}

/** "website, Load: 41 %, Memory: 18 GB" */
private fun NockerlWidgetTableRow.said(
    columns: List<NockerlWidgetColumn>,
    outside: Boolean = false,
): String {
    val its =
        values.mapIndexedNotNull { i, value ->
            val words = listOfNotNull(value.text?.takeIf { it.isNotEmpty() }, value.state?.said).joinToString()
            val label = columns.getOrNull(i)?.label.orEmpty()
            if (words.isEmpty() || label.isEmpty()) words.ifEmpty { null } else "$label: $words"
        }
    return (listOfNotNull(name, says) + its + listOfNotNull(OUTSIDE_WORDS.takeIf { outside })).joinToString()
}

/** Without anything that opens, there is no other page, so the sign would say something that is not true. */
private fun NockerlWidgetTableRow.goesOut(onOpen: ((String) -> Unit)?): Boolean = external && canOpen && onOpen != null

@Composable
private fun HeadCell(
    column: NockerlWidgetColumn?,
    index: Int,
) = Row(modifier = Unsaid) {
    val ink = LocalNockerlColors.current.onCardMuted
    val sign = column?.sign.known()
    val label = column?.label.orEmpty()
    if (sign != null) {
        Row(Modifier.glideSign("head $label ${sign.glideKey()}", slot = "head:$index")) {
            WidgetSign(sign, ink, icon = 16.dp)
        }
    } else if (label.isNotEmpty()) {
        val style = cardSmall().copy(fontWeight = NockerlLabelWeight)
        Text(
            text = label,
            modifier = Modifier.glideWord("word $label", slot = "head:$index", fontSize = style.fontSize, cut = true),
            color = ink,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
            style = style,
        )
    }
}

/** The name of a row, cut off at the end of the room that is left. */
@Composable
private fun NameWord(
    row: NockerlWidgetTableRow,
    words: TextStyle,
    modifier: Modifier = Modifier,
) = Text(
    text = row.name,
    modifier =
        modifier.glideWord(
            "word ${row.name}",
            row = row.name,
            slot = "${row.id}:name",
            fontSize = words.fontSize,
            cut = true,
        ),
    color = LocalNockerlColors.current.onCard,
    overflow = TextOverflow.Ellipsis,
    maxLines = 1,
    style = words,
)

@Composable
private fun NameCell(
    row: NockerlWidgetTableRow,
    words: TextStyle,
    outside: Boolean,
) = Column(modifier = Unsaid) {
    val colors = LocalNockerlColors.current
    if (outside) {
        // The name gives way first, and the sign behind it is never cut off.
        Row(verticalAlignment = Alignment.CenterVertically) {
            NameWord(row, words, Modifier.weight(1f, fill = false))
            Spacer(Modifier.width(OUTSIDE_ROOM))
            Icon(OutsideSign, contentDescription = null, Modifier.size(OUTSIDE_SIGN_SIZE), tint = colors.onCardMuted)
        }
    } else {
        NameWord(row, words)
    }
    row.says?.let {
        val small = cardSmall()
        Text(
            text = it,
            modifier =
                Modifier.glideWord(
                    "word $it",
                    row = row.name,
                    slot = "${row.id}:says",
                    fontSize = small.fontSize,
                    cut = true,
                ),
            color = colors.onCardMuted,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
            style = small,
        )
    }
}

@Composable
private fun ValueCell(
    row: NockerlWidgetTableRow,
    colIndex: Int,
    value: NockerlWidgetValue?,
    words: TextStyle,
) = Row(
    modifier = Unsaid,
    horizontalArrangement = Arrangement.spacedBy(6.dp),
    verticalAlignment = Alignment.CenterVertically,
) {
    val colors = LocalNockerlColors.current
    val text = value?.text?.takeIf { it.isNotEmpty() }
    value?.state?.let { state ->
        Row(Modifier.glideSign("state ${state.said}", row = row.name, slot = "${row.id}:v$colIndex:state")) {
            StateSign(state, (if (text == null) 16.dp else 14.dp).grownWith(words.fontSize), SignLine.THIN)
        }
    }
    if (text != null) {
        Text(
            text = text,
            modifier =
                Modifier
                    .weight(1f, fill = false)
                    .glideWord(
                        "word $text",
                        row = row.name,
                        slot = "${row.id}:v$colIndex",
                        fontSize = words.fontSize,
                        cut = true,
                    ),
            color = value.state?.wordsInk(colors) ?: colors.onCardMuted,
            overflow = TextOverflow.Ellipsis,
            maxLines = 1,
            // All digits are equally wide, so numbers below each other can be compared.
            style = words.copy(fontFeatureSettings = "tnum"),
        )
    }
}

/** Room between a name and the sign that it leads out, and how large that sign is. */
private val OUTSIDE_ROOM = Space.space2 - Space.spacePx
private val OUTSIDE_SIGN_SIZE = 14.dp
