package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlSurfaceGradient
import kotlinx.coroutines.delay

/**
 * What somebody has to know or to answer, one row for each message: the ones that wait first, then the new ones, and below
 * them in gray what has been read. One at a time opens in its place. It brings its own card along, as high as what is in it
 * and never higher than its room. Then the rows scroll, and the head stays.
 *
 * The app says what there is, in which order it stands, and what a button does. What is open and what moves is up to the
 * inbox. A row that has been read keeps its place while somebody looks at it, and goes to the other gray ones when nobody
 * does.
 *
 * @param entries the messages, in the order in which they should stand: what waits, what is new, what has been read.
 * @param modifier outer modifier.
 * @param count how many wait or are new, also the ones that [entries] does not have. Without it, the inbox counts the ones
 *   that it has.
 * @param show which ones they are.
 * @param onShow called when somebody chooses something else behind the three dots.
 * @param onOpen called with the `id` of the message that somebody has opened, so that the app marks it as read. Not for the
 *   one that is open by itself.
 * @param onOpenEach called with the `id` of a row for several messages, and with the one of the message in it that somebody
 *   has opened, so that the app loads its words.
 * @param onRead called with "Mark as read", which a new message has.
 * @param onArchive called with "Archive". The row folds up as soon as [entries] has the message no more.
 * @param onReadAll called with "Mark all as read", behind the three dots.
 * @param onArchiveRead called with "Archive all that is read", behind the three dots.
 * @param search what somebody searches for. An empty text is the empty field, and without it nobody searches.
 * @param onSearch called with each letter, and with nothing when the search is over. With it, there is a magnifier.
 * @param filters what somebody can search by, below the field.
 * @param onFilter called with the `id` of a filter and the one of a choice, or without a choice when somebody takes it away.
 * @param more there are more than these.
 * @param onMore called before somebody reaches the last one of them.
 * @param isLoading the app is still asking. The rows that are there stay, and without any there are gray ones after a moment.
 * @param hasFailed the app has no answer. That stands above the rows.
 * @param onRetry called with "Try again".
 * @param firstOpen the `id` of the message that is open at the beginning, like the one that a notification has led to.
 *   Without it, the first one that waits is.
 * @param onClose called with the x in the head. Without it, there is none.
 */
@Composable
fun NockerlInbox(
    entries: List<NockerlInboxEntry>,
    modifier: Modifier = Modifier,
    count: Int = entries.count { !it.isQuiet },
    show: NockerlInboxShow = NockerlInboxShow.OPEN,
    onShow: ((NockerlInboxShow) -> Unit)? = null,
    onOpen: ((id: String) -> Unit)? = null,
    onOpenEach: ((id: String, one: String) -> Unit)? = null,
    onRead: ((id: String) -> Unit)? = null,
    onArchive: ((id: String) -> Unit)? = null,
    onReadAll: (() -> Unit)? = null,
    onArchiveRead: (() -> Unit)? = null,
    search: String? = null,
    onSearch: ((String?) -> Unit)? = null,
    filters: List<NockerlInboxFilter> = emptyList(),
    onFilter: ((filter: String, choice: String?) -> Unit)? = null,
    more: Boolean = false,
    onMore: (() -> Unit)? = null,
    isLoading: Boolean = false,
    hasFailed: Boolean = false,
    onRetry: (() -> Unit)? = null,
    firstOpen: String? = null,
    onClose: (() -> Unit)? = null,
) {
    var view by rememberSaveable(stateSaver = InboxView.Saved) { mutableStateOf(InboxView()) }
    val list = rememberSaveable(view.turn, saver = HeldListState.Saved) { HeldListState() }
    val wanted = InboxList.of(show, search, filters)
    // Without an answer of the app, everything stays as it is for a moment.
    val isEmptyYet = isLoading && entries.isEmpty()
    if (!isEmptyYet && view.isOther(entries, firstOpen)) {
        view = view.arrives(entries, wanted, firstOpen, isScrolled = list.isScrolled)
    }
    // What a notification has led to is in view, wherever it stands. So is the open one, when the screen was made anew.
    remember(list, view.led) { view.led?.also { list.leadTo(it.id, it.part) } }
    // Nobody looks at it any more.
    LifecycleEventEffect(Lifecycle.Event.ON_STOP) { view = view.released() }
    // A row that is open stays where it is. As soon as none is, new ones push the others down again.
    LaunchedEffect(list, view.open) {
        if (view.open != null) return@LaunchedEffect
        delay(1000)
        list.letGo()
    }

    val asks by rememberUpdatedState(Asks(onOpen, onOpenEach, onRead, onArchive))
    val calls =
        remember(list) {
            object : InboxCalls {
                override fun onToggle(id: String) {
                    list.hold(id)
                    val opens = view.open != id
                    view = view.opens(id.takeIf { opens })
                    if (opens) asks.onOpen?.invoke(id)
                }

                override fun onLater(id: String) {
                    view = view.opens(null)
                }

                override fun onRead(id: String) {
                    view = view.reads(listOf(id))
                    asks.onRead?.invoke(id)
                }

                override fun onArchive(id: String) {
                    view = view.archives(listOf(id))
                    asks.onArchive?.invoke(id)
                }

                override fun onToggleEach(
                    id: String,
                    one: String,
                    line: HeldLine,
                    opens: Boolean,
                ) {
                    list.hold(id, line)
                    if (opens) asks.onOpenEach?.invoke(id, one)
                }
            }
        }
    val head =
        InboxHeadCalls(
            onShow = onShow,
            onReadAll =
                onReadAll?.let {
                    {
                        view = view.reads(view.idsOf(NockerlInboxState.NEW))
                        it()
                    }
                },
            onArchiveRead =
                onArchiveRead?.let {
                    {
                        view = view.archives(view.idsOf(NockerlInboxState.READ))
                        it()
                    }
                },
            onSearch = onSearch,
            onFilter = onFilter,
            onClose = onClose,
        )
    val shown = view.shown
    val isGray = isLong(isEmptyYet)
    val closesSearch =
        Modifier.onKeyEvent {
            val closes = search != null && it.key == Key.Escape
            if (closes && it.type == KeyEventType.KeyDown) onSearch?.invoke(null)
            closes
        }
    NockerlSurface(
        modifier = modifier.then(closesSearch),
        gradient = nockerlSurfaceGradient(),
        border = LocalNockerlColors.current.cardHairline,
    ) {
        Column {
            InboxHead(
                count = count,
                show = show,
                search = search,
                filters = filters,
                canRead = shown.any { it.state == NockerlInboxState.NEW } || count > shown.count { !it.isQuiet },
                canArchive = shown.any { it.state == NockerlInboxState.READ } || more || show.hidesRead,
                isOver = { list.isScrolled },
                calls = head,
            )
            when {
                isGray -> GrayRows()
                view.entries != null ->
                    key(view.turn) {
                        Rows(
                            view = view,
                            list = list,
                            words = wordsOf(search),
                            can = InboxCan(read = onRead != null, archive = onArchive != null),
                            calls = calls,
                            failed = if (hasFailed) onRetry ?: {} else null,
                            canRetry = onRetry != null,
                            nothing = nothingOf(show, search),
                        )
                    }
            }
        }
    }
    val near = with(LocalDensity.current) { NEAR.toPx() }
    val isNearEnd by remember(list, near) { derivedStateOf { list.below()?.let { it < near } ?: false } }
    val asksForMore by rememberUpdatedState(onMore)
    val wantsMore = more && !isLoading && isNearEnd
    LaunchedEffect(wantsMore, view.entries) { if (wantsMore) asksForMore?.invoke() }
}

private class Asks(
    val onOpen: ((String) -> Unit)?,
    val onOpenEach: ((String, String) -> Unit)?,
    val onRead: ((String) -> Unit)?,
    val onArchive: ((String) -> Unit)?,
)

private fun InboxView.idsOf(state: NockerlInboxState): List<String> = shown.filter { it.state == state }.map { it.id }

/** Whether there can be read ones that nobody sees. */
private val NockerlInboxShow.hidesRead: Boolean
    get() = this == NockerlInboxShow.NEW || this == NockerlInboxShow.ARCHIVED

/** Whether something takes longer than a moment. */
@Composable
private fun isLong(isRunning: Boolean): Boolean {
    var isLong by remember(isRunning) { mutableStateOf(false) }
    LaunchedEffect(isRunning) {
        if (!isRunning) return@LaunchedEffect
        delay(300)
        isLong = true
    }
    return isRunning && isLong
}

@Composable
private fun Rows(
    view: InboxView,
    list: HeldListState,
    words: List<String>,
    can: InboxCan,
    calls: InboxCalls,
    failed: (() -> Unit)?,
    canRetry: Boolean,
    nothing: String,
) {
    val rows = rememberComesAndGoes(view.shown, most = 10) { it.id }
    // Also the ones that are too far away to exist in the list.
    for (row in rows.seen) if (row.isMoving || !row.isWanted) key(row.id) { rows.Moves(row) }
    HeldList(
        state = list,
        rows = rows.seen,
        idOf = { it.id },
        guess = 75.dp,
        modifier = Modifier.padding(horizontal = Space.space3),
        above = { Unfolds(isOpen = failed != null) { Failed(failed.takeIf { canRetry }) } },
        below = {
            Column {
                Unfolds(isOpen = view.shown.isEmpty() && failed == null) { Nothing(nothing) }
                if (rows.seen.isNotEmpty()) Spacer(Modifier.size(Space.space3))
            }
        },
    ) { row, isFirst ->
        InboxRow(
            entry = row.item,
            words = words,
            isOpen = row.id == view.open,
            isFirst = isFirst,
            news = view.news[row.id] ?: 0,
            can = can,
            calls = calls,
            modifier = Modifier.comesDown(row),
        )
    }
}

/** The app has no answer. The rows that it had stay below that. */
@Composable
private fun Failed(onRetry: (() -> Unit)?) {
    val colors = LocalNockerlColors.current
    Row(
        modifier =
            Modifier
                .fillMaxWidth()
                .semantics { liveRegion = LiveRegionMode.Assertive }
                .drawBehind {
                    val high = 1.dp.toPx()
                    val top = Offset(0f, size.height - high)
                    drawRect(colors.cardHairline, top, Size(size.width, high))
                }.padding(start = Space.space3, top = Space.space2, end = Space.space3, bottom = Space.space3),
        horizontalArrangement = Arrangement.spacedBy(Space.space3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(24.dp), contentAlignment = Alignment.Center) {
            Icon(ThinCrossSign, contentDescription = null, Modifier.size(20.dp), tint = colors.statusError)
        }
        Text("Could not load the inbox", Modifier.weight(1f), style = inboxName(), color = colors.onCard)
        if (onRetry != null) {
            NockerlButton("Try again", onRetry, variant = NockerlButtonVariant.GHOST, size = NockerlButtonSize.SM)
        }
    }
}

/** A small sign and one thin line. */
@Composable
private fun Nothing(words: String) =
    Column(
        modifier = Modifier.fillMaxWidth().padding(Space.space4, Space.space6, Space.space4, Space.space10),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Space.space4),
    ) {
        InsetIcon(TraySign, contentDescription = null, NockerlInsetIconTone.NEUTRAL, size = 48.dp)
        val ink = LocalNockerlColors.current.onCard
        Text(words, style = inboxName(), color = ink, textAlign = TextAlign.Center)
    }

/** Five gray rows, while the app asks for the first time. */
@Composable
private fun GrayRows() {
    val line = LocalNockerlColors.current.cardHairline
    Column(
        modifier =
            Modifier
                .padding(start = Space.space3, end = Space.space3, bottom = Space.space3)
                .clearAndSetSemantics { contentDescription = "Loading the inbox" },
    ) {
        for ((at, wide) in GRAY.withIndex()) {
            Row(
                modifier =
                    Modifier
                        .drawBehind { if (at > 0) drawRect(line, size = Size(size.width, 1.dp.toPx())) }
                        .padding(horizontal = Space.space3, vertical = Space.space4),
                horizontalArrangement = Arrangement.spacedBy(Space.space3),
            ) {
                Box(Modifier.size(24.dp), contentAlignment = Alignment.Center) { GrayDot() }
                Column(
                    modifier = Modifier.weight(1f).padding(vertical = Space.space1),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) { for (one in listOf(wide.first, wide.second)) GrayLine(Modifier.fillMaxWidth(one)) }
            }
        }
    }
}

/** How wide the names and the small lines of the gray rows are. */
private val GRAY = listOf(0.64f to 0.34f, 0.82f to 0.42f, 0.56f to 0.3f, 0.74f to 0.38f, 0.48f to 0.28f)

/** So near its end, the app gets more of them in time. */
private val NEAR = 600.dp
