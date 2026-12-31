package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlInbox
import com.dizyx.nockerl.design.components.NockerlInboxEntry
import com.dizyx.nockerl.design.components.NockerlInboxShow

@Composable
private fun HutInboxWith(
    entries: List<NockerlInboxEntry>,
    firstOpen: String? = null,
    show: NockerlInboxShow = NockerlInboxShow.OPEN,
    count: Int = 4,
    search: String? = null,
    hasFailed: Boolean = false,
) = NockerlInbox(
    entries = entries,
    count = count,
    show = show,
    onShow = {},
    onRead = {},
    onArchive = {},
    onReadAll = {},
    onArchiveRead = {},
    search = search,
    onSearch = {},
    filters = HutInbox.filters,
    hasFailed = hasFailed,
    onRetry = {},
    firstOpen = firstOpen,
)

/** An inbox where it stands in the app: right on the triangles. */
@Composable
private fun InboxPage(content: @Composable () -> Unit) =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        Box(modifier = Modifier.padding(horizontal = 8.dp, vertical = 16.dp)) { content() }
    }

/** What waits, what is new, and what has been read. The first one that waits is open. */
@ShowkaseComposable(name = "Inbox", group = GROUP, heightDp = 960)
@Preview(heightDp = 960)
@Composable
fun GalleryInbox() = InboxPage { HutInboxWith(HutInbox.messages) }

/** One is open, and all of it can be read there. */
@ShowkaseComposable(name = "Inbox · One is open", group = GROUP, heightDp = 1060)
@Preview(heightDp = 1060)
@Composable
fun GalleryInboxOpen() = InboxPage { HutInboxWith(HutInbox.messages.take(5), firstOpen = "snow") }

/** The same on an open Fold. */
@ShowkaseComposable(name = "Inbox · One is open 850dp", group = GROUP, widthDp = FOLDABLE, heightDp = 880)
@Preview(widthDp = FOLDABLE, heightDp = 880)
@Composable
fun GalleryInboxOpenFoldable() = GalleryInboxOpen()

/** A row that stands for several messages: the last day as a line, and below it each of them. */
@ShowkaseComposable(name = "Inbox · A row for several messages", group = GROUP)
@Preview
@Composable
fun GalleryInboxEach() =
    InboxPage { HutInboxWith(listOf(HutInbox.failed) + HutInbox.messages.slice(3..4), firstOpen = "reports") }

/** The magnifier has turned the head into a field, and what somebody searches for is cyan. */
@ShowkaseComposable(name = "Inbox · Somebody searches", group = GROUP)
@Preview
@Composable
fun GalleryInboxSearch() = InboxPage { HutInboxWith(HutInbox.found, search = "snow") }

/** Every sign that a row can have. */
@ShowkaseComposable(name = "Inbox · Every sign", group = GROUP)
@Preview
@Composable
fun GalleryInboxSigns() =
    InboxPage { HutInboxWith(HutInbox.signs, show = NockerlInboxShow.ALL, firstOpen = HutInbox.signs[4].id) }

/** Nothing is there, nothing was found, and the app could not load it. */
@ShowkaseComposable(name = "Inbox · With nothing to show", group = GROUP)
@Preview
@Composable
fun GalleryInboxNothing() =
    InboxPage {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            HutInboxWith(emptyList(), count = 0)
            HutInboxWith(emptyList(), count = 0, search = "stairs")
            HutInboxWith(HutInbox.signs.slice(3..3), count = 1, hasFailed = true)
        }
    }

/** With larger letters, everything grows along. */
@ShowkaseComposable(name = "Inbox · Large font", group = GROUP, heightDp = 1280)
@Preview(heightDp = 1280)
@Composable
fun GalleryInboxLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 1.3f)) {
        InboxPage { HutInboxWith(HutInbox.messages.take(5)) }
    }
