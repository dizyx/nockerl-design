package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/**
 * One row of a [NockerlWidgetRows].
 *
 * Where the color of its [state] stands depends on what else is there. A row without a sign of its own begins with the one of
 * its state, one with a sign ends with it, and one that has a sign and an [end] gives both the color.
 *
 * @property id what it is, different from all others.
 * @property name what it is called. A long name ends with three dots.
 * @property sign what stands in front of it.
 * @property says a second line below the name, small and gray: where it belongs, or when it was.
 * @property end what stands at its end, small and gray, such as "4 min".
 * @property state how it is doing.
 * @property values small mountains, one for each number, from left to right. Behind a sign they take the place of the words, and
 *   only a screen reader hears the name. Without a sign they stand below the name.
 * @property canOpen with `false` it leads nowhere, and is no button when all others are.
 * @property external it leads to another website: the name gets a small sign behind it, and what `onOpen` opens is the page of
 *   that site. Without `onOpen` it draws nothing.
 */
@Immutable
data class NockerlWidgetRow(
    val id: String,
    val name: String,
    val sign: NockerlWidgetSign? = null,
    val says: String? = null,
    val end: String? = null,
    val state: NockerlWidgetState? = null,
    val values: List<Number>? = null,
    val canOpen: Boolean = true,
    val external: Boolean = false,
)

/**
 * A short list in a card: a sign, a name, and what stands at its end. For who works, for what waits, for services, keys and
 * pull requests.
 *
 * With a height, such as the one of a card, the rows share it. Are there more than have room, the last line says how many, so
 * none is ever cut off. In a tall card with fewer than five, they begin at the top. Without a height, the list is as high as
 * its rows.
 *
 * ```
 * NockerlWidgetRows(
 *     rows = listOf(
 *         NockerlWidgetRow("web", "Website", state = NockerlWidgetState.DONE, end = "5 hours"),
 *         NockerlWidgetRow("mail", "Mail", state = NockerlWidgetState.FAILED, end = "4 min"),
 *     ),
 *     contentDescription = "Services",
 * )
 * ```
 *
 * @param rows from the top to the bottom.
 * @param modifier for the list. It is as wide as its place. In a card, `Modifier.fillMaxHeight()` gives it all of the height.
 * @param lines with 2, a name may take two lines.
 * @param more how many there are besides these. The last line counts them with the ones that have no room.
 * @param onOpen makes every row a button, and is called with the [id][NockerlWidgetRow.id] of the one that somebody has tapped.
 * @param contentDescription what a screen reader calls the list, such as "Who works right now".
 */
@Composable
fun NockerlWidgetRows(
    rows: List<NockerlWidgetRow>,
    modifier: Modifier = Modifier,
    lines: Int = 1,
    more: Int = 0,
    onOpen: ((id: String) -> Unit)? = null,
    contentDescription: String? = null,
) {
    val its = rows.map { if (it.sign is NockerlWidgetSign.Word) it.copy(sign = it.sign.known()) else it }
    val hasValues = rows.any { it.values != null }
    val isLarge = LocalWidgetIsLarge.current
    // With a second line below a name, or with mountains, everything is a little further apart.
    val isWide = hasValues || rows.any { it.says != null }
    CardRows(
        ids = rows.map { it.id },
        modifier = modifier.listOf(contentDescription),
        more = more,
        above = if (hasValues) ABOVE_VALUES else ABOVE,
        look = if (hasValues) RowsLook.Grows(its.map { it.most() }, beyond = VALUES_AROUND) else RowsLook.Words,
    ) { i, place ->
        WidgetRow(
            row = its[i],
            lines = lines,
            hasValues = hasValues,
            isWide = isWide,
            isLarge = isLarge,
            hasHairline = isLarge && i > 0,
            onOpen = onOpen?.takeIf { rows[i].canOpen },
            modifier = place,
        )
    }
}

/** What a screen reader calls a list, before it comes to what is in it. */
internal fun Modifier.listOf(name: String?): Modifier =
    semantics {
        isTraversalGroup = true
        if (name != null) contentDescription = name
    }

/** How high a row with mountains may be. Below a name they need more room. */
private fun NockerlWidgetRow.most() = if (values != null && sign == null) 96.dp else 76.dp

/** Free above the first row. The mountains have the room around them already. */
private val ABOVE = 6.dp
private val ABOVE_VALUES = 2.dp
