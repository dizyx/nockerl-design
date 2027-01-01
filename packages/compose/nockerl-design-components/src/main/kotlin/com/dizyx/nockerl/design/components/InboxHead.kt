package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.Space
import java.util.Locale
import kotlin.math.roundToInt

/** What the head of an inbox asks the app for. Whatever the app does not know has no button either. */
@Immutable
internal data class InboxHeadCalls(
    val onShow: ((NockerlInboxShow) -> Unit)?,
    val onReadAll: (() -> Unit)?,
    val onArchiveRead: (() -> Unit)?,
    val onSearch: ((String?) -> Unit)?,
    val onFilter: ((String, String?) -> Unit)?,
    val onClose: (() -> Unit)?,
)

/**
 * The upper end of the inbox: its name, how many are new, the magnifier and the three dots. The magnifier turns it into the
 * field for a search, and below that stands what somebody can search by.
 *
 * @param canRead whether there is anything to mark as read, and [canArchive] anything to archive.
 * @param isOver some rows are below it.
 */
@Composable
internal fun InboxHead(
    count: Int,
    show: NockerlInboxShow,
    search: String?,
    filters: List<NockerlInboxFilter>,
    canRead: Boolean,
    canArchive: Boolean,
    isOver: () -> Boolean,
    calls: InboxHeadCalls,
) {
    val colors = LocalNockerlColors.current
    val searching = rememberHeadSearch(search, "Search in the inbox", calls.onSearch)
    val line =
        animateFloatAsState(if (isOver()) 1f else 0f, tween(NockerlMotionDuration.fastMs), label = "nockerlInboxLine")
    val items = itemsOf(calls, count, canRead, canArchive)
    Column(
        modifier =
            Modifier
                .drawBehind {
                    val (side, high) = Space.space3.toPx() to 1.dp.toPx()
                    val area = Size(size.width - 2 * side, high)
                    drawRect(colors.cardHairline, Offset(side, size.height - high), area, alpha = line.value)
                }.padding(horizontal = Space.space3)
                .then(with(searching) { Modifier.holdsSearch() }),
    ) {
        Box(modifier = Modifier.fillMaxWidth().heightIn(min = 72.dp), contentAlignment = Alignment.CenterStart) {
            with(searching) {
                if (hasRest) Names(count, show, Modifier.leaves())
                if (hasField) Field(colors.onCard, Modifier.padding(start = 45.dp, end = HEAD_BUTTON))
                if (calls.onSearch != null) {
                    val many = listOf(true, items.isNotEmpty(), calls.onClose != null).count { it }
                    Magnifier(colors.onCardMuted, Modifier.slidesFromTheEnd(HEAD_BUTTON * many) { part })
                }
                if (items.isNotEmpty() && hasRest) {
                    val aside = if (calls.onClose == null) 0.dp else HEAD_BUTTON
                    More(items, show, calls, Modifier.align(Alignment.CenterEnd).padding(end = aside).leaves())
                }
                // The x of the inbox itself is always there. Without it, the one of the search comes and goes.
                if (calls.onClose != null || hasField) {
                    Cross(colors.onCardMuted, Modifier.align(Alignment.CenterEnd), "Close the inbox", calls.onClose)
                }
            }
        }
        Unfolds(isOpen = searching.isOn && filters.isNotEmpty()) { Filters(filters, calls.onFilter) }
    }
}

@Composable
private fun Names(
    count: Int,
    show: NockerlInboxShow,
    modifier: Modifier,
) = Row(
    modifier = modifier.padding(start = Space.space3),
    horizontalArrangement = Arrangement.spacedBy(Space.space3),
    verticalAlignment = Alignment.CenterVertically,
) {
    val colors = LocalNockerlColors.current
    val large = MaterialTheme.typography.headlineLarge
    Text(
        text = "Inbox",
        modifier = Modifier.semantics { heading() },
        style = large.copy(fontSize = 32.sp, lineHeight = 36.sp, fontWeight = FontWeight.ExtraLight).withFullLines(),
        color = colors.onCard,
        maxLines = 1,
    )
    // When it is another list than usual, that is what stands there.
    val new = if (count > 0) "%,d new".format(Locale.US, count) else ""
    Text(
        text = if (show != NockerlInboxShow.OPEN) show.label else new,
        // Without a number it stays there, too: a screen reader only tells what changes in something that was there before.
        modifier = Modifier.padding(top = Space.space2).semantics { liveRegion = LiveRegionMode.Polite },
        style = inboxSmall(),
        color = colors.onCardMuted,
        maxLines = 1,
    )
}

private const val READ_ALL = "read all"
private const val ARCHIVE_READ = "archive read"

private fun itemsOf(
    calls: InboxHeadCalls,
    count: Int,
    canRead: Boolean,
    canArchive: Boolean,
): List<NockerlMenuItem> {
    val lists =
        NockerlInboxShow.entries
            .filter { calls.onShow != null }
            .map {
                val many = count.takeIf { many -> it == NockerlInboxShow.NEW && many > 0 }
                NockerlMenuItem(it.name, it.label, kind = NockerlMenuItemKind.RADIO, count = many)
            }
    val read = NockerlMenuItem(READ_ALL, "Mark all as read", TwoChecksSign, enabled = canRead)
    val archive = NockerlMenuItem(ARCHIVE_READ, "Archive all that is read", ArchiveSign, enabled = canArchive)
    val all = listOfNotNull(read.takeIf { calls.onReadAll != null }, archive.takeIf { calls.onArchiveRead != null })
    val hasLine = lists.isNotEmpty()
    return lists + all.mapIndexed { at, one -> one.copy(dividerAbove = hasLine && at == 0) }
}

/** The three dots. */
@Composable
private fun More(
    items: List<NockerlMenuItem>,
    show: NockerlInboxShow,
    calls: InboxHeadCalls,
    modifier: Modifier,
) {
    var isOpen by remember { mutableStateOf(false) }
    CompositionLocalProvider(LocalOneColumn provides true) {
        NockerlMenu(
            expanded = isOpen,
            onDismissRequest = { isOpen = false },
            items = items,
            onActivate = {
                isOpen = false
                when (it.id) {
                    READ_ALL -> calls.onReadAll?.invoke()
                    ARCHIVE_READ -> calls.onArchiveRead?.invoke()
                    else -> calls.onShow?.invoke(NockerlInboxShow.valueOf(it.id))
                }
            },
            modifier = modifier,
            radio = show.name,
        ) { SearchButton(DotsSign, "More", size = 22.dp) { isOpen = !isOpen } }
    }
}

/** One thing to search by each. A tap opens its choices, and the next one takes the chosen one away. */
@Composable
private fun Filters(
    filters: List<NockerlInboxFilter>,
    onFilter: ((String, String?) -> Unit)?,
) = InRows(FilterRows, modifier = Modifier.padding(start = Space.space3, end = Space.space3, bottom = Space.space3)) {
    for (filter in filters) {
        val its = filter.choices.firstOrNull { it.id == filter.chosen }?.name
        var isOpen by remember(filter.id) { mutableStateOf(false) }
        NockerlMenu(
            expanded = isOpen,
            onDismissRequest = { isOpen = false },
            items = filter.choices.map { NockerlMenuItem(it.id, it.name) },
            onActivate = {
                isOpen = false
                onFilter?.invoke(filter.id, it.id)
            },
        ) {
            FilterButton(filter.name, its) { if (its == null) isOpen = !isOpen else onFilter?.invoke(filter.id, null) }
        }
    }
}

private val FilterRows = RowsLayout(gap = Space.space5, betweenRows = Space.space2)

@Composable
private fun FilterButton(
    name: String,
    chosen: String?,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val ink = if (chosen == null) colors.onCardMuted else colors.accentPrimary
    Row(
        modifier =
            Modifier
                .hitsAFinger(high = 20.dp)
                .semantics { if (chosen != null) contentDescription = "$name: $chosen. Take it away" }
                .clickable(role = Role.Button, onClick = onClick),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val words = Modifier.weight(1f, fill = false)
        Text(chosen ?: name, words, ink, style = inboxSmall(), overflow = TextOverflow.Ellipsis, maxLines = 1)
        val sign = if (chosen == null) ThinChevronSign else ThinCrossSign
        Icon(sign, contentDescription = null, Modifier.size(if (chosen == null) 16.dp else 15.dp), ink)
    }
}

/** From the end of the head, where it has its place [beside] the other signs, to its beginning. */
private fun Modifier.slidesFromTheEnd(
    beside: Dp,
    part: () -> Float,
): Modifier =
    layout { measurable, space ->
        val sign = measurable.measure(space.copy(minWidth = 0, minHeight = 0))
        // Whoever asks beforehand how wide it would like to be has no end yet.
        val wide = if (space.hasBoundedWidth) space.maxWidth else sign.width
        val from = maxOf(0, wide - beside.roundToPx())
        layout(wide, sign.height) { sign.placeRelative(((1 - part()) * from).roundToInt(), 0) }
    }
