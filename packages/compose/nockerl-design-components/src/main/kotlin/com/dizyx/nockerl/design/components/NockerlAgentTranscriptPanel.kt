package com.dizyx.nockerl.design.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.KeyboardArrowDown
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlinx.coroutines.launch

/**
 * One row of a [NockerlAgentTranscriptPanel]. It goes with 3.0, together with the panel.
 *
 * @param key what this row is called in the list. It has to stay the same, so never its place in the list.
 * @param epochMillis when it was. A line stands between two rows of different days (UTC). `null` leaves it out of that.
 * @param content the row: a message, a tool card, a card for a subagent.
 */
data class NockerlTranscriptItem(
    val key: String,
    val epochMillis: Long? = null,
    val content: @Composable () -> Unit,
)

/**
 * A list for a whole chat. **Deprecated:** an app that shows a chat has more to do than this list can, so build one of
 * your own with a `LazyColumn`, and put [NockerlMessage], [NockerlToolCard] and [NockerlSubagentCard] into it.
 *
 * It goes to a new row as long as somebody is at the bottom. It does not follow a row that grows, like a reply that is
 * still being written. Whoever has scrolled up stays where he is, and a round button brings him back.
 *
 * @param items the rows, in order.
 * @param modifier outer modifier. Give the panel a limited height.
 * @param listState the scroll state. Pass your own to read or restore the position, or to load older rows.
 * @param autoFollow goes to a new row while somebody is at the bottom.
 * @param dayLabel turns the first moment of a day into the words on the line between two days.
 * @param contentPadding the padding around the rows.
 * @param jumpToLatestLabel what a screen reader says for the round button.
 */
@Deprecated("Put NockerlMessage and the cards into a LazyColumn of your own. This one goes with 3.0.")
@Composable
fun NockerlAgentTranscriptPanel(
    items: List<NockerlTranscriptItem>,
    modifier: Modifier = Modifier,
    listState: LazyListState = rememberLazyListState(),
    autoFollow: Boolean = true,
    dayLabel: (Long) -> String = { "Day ${it / DAY_MILLIS}" },
    contentPadding: PaddingValues = PaddingValues(vertical = 12.dp),
    jumpToLatestLabel: String = "Jump to latest",
) {
    // Rows + day markers, resolved once per items change.
    val rows =
        remember(items) {
            buildList {
                var lastDay: Long? = null
                items.forEach { item ->
                    val day = item.epochMillis?.let { it / DAY_MILLIS }
                    if (day != null && lastDay != null && day != lastDay) {
                        add(TranscriptRow.DayMarker(dayStartMillis = day * DAY_MILLIS))
                    }
                    if (day != null) lastDay = day
                    add(TranscriptRow.Entry(item))
                }
            }
        }

    // At-bottom = the last row is visible; scrolling away suspends following.
    val atBottom by remember {
        derivedStateOf {
            val info = listState.layoutInfo
            val last = info.visibleItemsInfo.lastOrNull()?.index ?: -1
            last >= info.totalItemsCount - 1
        }
    }

    LaunchedEffect(rows.size) {
        if (autoFollow && rows.isNotEmpty() && atBottom) {
            listState.animateScrollToItem(rows.lastIndex)
        }
    }

    Box(modifier = modifier) {
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = contentPadding,
        ) {
            rows.forEachIndexed { index, row ->
                when (row) {
                    is TranscriptRow.DayMarker ->
                        item(key = "day-${row.dayStartMillis}") {
                            DayMarkerRow(label = dayLabel(row.dayStartMillis))
                        }
                    is TranscriptRow.Entry ->
                        item(key = row.item.key) {
                            Box(
                                modifier =
                                    Modifier
                                        .fillMaxWidth()
                                        .padding(
                                            top = if (index == 0) 0.dp else 4.dp,
                                            bottom = 4.dp,
                                        ),
                            ) {
                                row.item.content()
                            }
                        }
                }
            }
        }

        // It goes as soon as one sees the last row, and that is before the list is there.
        val scope = rememberCoroutineScope()
        LeadsBack(
            isThere = !atBottom && rows.isNotEmpty(),
            label = jumpToLatestLabel,
            modifier = Modifier.align(Alignment.BottomCenter),
            onClick = { scope.launch { listState.animateScrollToItem(rows.lastIndex) } },
        )
    }
}

/** The round button, only while somebody has scrolled away. It comes up from the chat, and goes back down there. */
@Composable
private fun LeadsBack(
    isThere: Boolean,
    label: String,
    modifier: Modifier,
    onClick: () -> Unit,
) {
    val lift = with(LocalDensity.current) { 8.dp.roundToPx() }
    val moves = tween<IntOffset>(SMALL_WINDOW.durationMillis, easing = SMALL_WINDOW.easing)
    AnimatedVisibility(
        visible = isThere,
        modifier = modifier,
        enter = fadeIn(SMALL_WINDOW) + scaleIn(SMALL_WINDOW, SMALLER) + slideInVertically(moves) { lift },
        exit = fadeOut(SMALL_WINDOW) + scaleOut(SMALL_WINDOW, SMALLER) + slideOutVertically(moves) { lift },
    ) {
        NockerlIconButton(
            icon = Icons.Filled.KeyboardArrowDown,
            contentDescription = label,
            onClick = onClick,
            // The space around it belongs to what fades, so that its shadow does, too.
            modifier = Modifier.padding(8.dp).size(40.dp),
            style = NockerlIconButtonStyle.FILLED_CIRCLE,
            accent = LocalNockerlColors.current.accentPrimary,
        )
    }
}

/** The shell's internal row model: an entry or a day boundary. */
private sealed interface TranscriptRow {
    data class Entry(
        val item: NockerlTranscriptItem,
    ) : TranscriptRow

    data class DayMarker(
        val dayStartMillis: Long,
    ) : TranscriptRow
}

/** A day boundary: a muted label flanked by hairlines. */
@Composable
private fun DayMarkerRow(label: String) {
    val colors = LocalNockerlColors.current
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier =
                Modifier
                    .weight(1f)
                    .height(1.dp)
                    .background(colors.cardHairline),
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            color = colors.onCanvasMuted,
            modifier = Modifier.padding(horizontal = 10.dp),
        )
        Box(
            modifier =
                Modifier
                    .weight(1f)
                    .height(1.dp)
                    .background(colors.cardHairline),
        )
    }
}

/** One UTC day in millis: the day-marker bucket size. */
private const val DAY_MILLIS = 86_400_000L

/** How much smaller the round button is in the moment when it comes. */
private const val SMALLER = 0.8f
