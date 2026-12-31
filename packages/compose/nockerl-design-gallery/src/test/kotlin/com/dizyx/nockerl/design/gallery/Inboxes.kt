package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlInbox
import com.dizyx.nockerl.design.components.NockerlInboxEntry
import com.dizyx.nockerl.design.components.NockerlInboxFilter
import com.dizyx.nockerl.design.components.NockerlInboxKind
import com.dizyx.nockerl.design.components.NockerlInboxShow
import com.dizyx.nockerl.design.components.NockerlInboxState
import com.dizyx.nockerl.design.tokens.NockerlTheme

/**
 * "*wood" is a new message with the name "The wood", "?" waits, "-" is read, "=" lies in the archive, and "!" is one that has
 * failed and is new.
 */
internal fun messages(short: String): List<NockerlInboxEntry> =
    short.split(' ').filter { it.isNotEmpty() }.map { one ->
        val id = one.drop(1)
        NockerlInboxEntry(
            id = id,
            name = "The $id",
            state = SIGNS.getValue(one[0]),
            from = "Mountain hut",
            ago = "3 hours",
            at = "Today, 11:48 AM",
            kind = NockerlInboxKind.FAILED.takeIf { one[0] == '!' },
            words = { Text("What there is to say about the $id.") },
        )
    }

private val SIGNS =
    mapOf(
        '?' to NockerlInboxState.WAITS,
        '*' to NockerlInboxState.NEW,
        '!' to NockerlInboxState.NEW,
        '-' to NockerlInboxState.READ,
        '=' to NockerlInboxState.ARCHIVED,
    )

/** An inbox as an app has it: it keeps what there is, and writes down what it has been asked for. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
internal class InboxApp(
    first: String = "",
) {
    var entries by mutableStateOf(messages(first))
    var count by mutableStateOf<Int?>(null)
    var show by mutableStateOf(NockerlInboxShow.OPEN)
    var search by mutableStateOf<String?>(null)
    var filters by mutableStateOf(emptyList<NockerlInboxFilter>())
    var more by mutableStateOf(false)
    var isLoading by mutableStateOf(false)
    var hasFailed by mutableStateOf(false)
    var firstOpen by mutableStateOf<String?>(null)
    val asked = mutableListOf<String>()
    lateinit var back: OnBackPressedDispatcher
        private set

    /** The app has these from now on. */
    fun ComposeUiTest.comes(short: String) {
        entries = messages(short)
        waitForIdle()
    }

    /** One of them is another one now. */
    fun change(
        id: String,
        to: (NockerlInboxEntry) -> NockerlInboxEntry,
    ) {
        entries = entries.map { if (it.id == id) to(it) else it }
    }

    @Composable
    fun Inbox(modifier: Modifier = Modifier) =
        NockerlInbox(
            entries = entries,
            modifier = modifier,
            count = count ?: entries.count { it.state == NockerlInboxState.WAITS || it.state == NockerlInboxState.NEW },
            show = show,
            onShow = {
                asked += "show ${it.label}"
                show = it
            },
            onOpen = { asked += "open $it" },
            onOpenEach = { id, one -> asked += "open $one of $id" },
            onRead = { asked += "read $it" },
            onArchive = { asked += "archive $it" },
            onReadAll = { asked += "read all" },
            onArchiveRead = { asked += "archive what is read" },
            search = search,
            onSearch = { search = it },
            filters = filters,
            onFilter = { filter, choice -> asked += "$filter: $choice" },
            more = more,
            onMore = { asked += "more" },
            isLoading = isLoading,
            hasFailed = hasFailed,
            onRetry = { asked += "try again" },
            firstOpen = firstOpen,
        )

    fun shown(
        wide: Int = 443,
        high: Int = 900,
        density: Float = 1f,
        fontScale: Float = 1f,
        system: AnimationScale = AnimationScale(1f),
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest(effectContext = system) {
        setContent {
            back = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
            NockerlTheme {
                CompositionLocalProvider(LocalDensity provides Density(density, fontScale)) {
                    Box(Modifier.size(wide.dp, high.dp)) { Inbox() }
                }
            }
        }
        waitForIdle()
        then()
    }
}

/** The head of a row, whether it is open or closed. Its name is not the last word there. */
internal fun row(id: String): SemanticsMatcher =
    hasContentDescription("The $id,", substring = true) and
        SemanticsMatcher.keyIsDefined(SemanticsProperties.StateDescription)

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.tap(what: SemanticsMatcher): SemanticsNodeInteraction =
    onNode(what).performTouchInput { click() }.also { waitForIdle() }

/** What a screen reader says about each row, from above to below. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.rowsSaid(): List<String> =
    onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.StateDescription))
        .fetchSemanticsNodes()
        .filter { it.layoutInfo.isPlaced }
        .sortedBy { it.positionInRoot.y }
        .map { node ->
            val open = node.config[SemanticsProperties.StateDescription]
            "${node.config.getOrNull(SemanticsProperties.ContentDescription)?.single()}, $open"
        }.filterNot { it.startsWith("Show ") }

/** The rows from above to below: "stove wood". The open one stands in brackets. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.order(): String =
    rowsSaid().joinToString(" ") { said ->
        val id = said.substringAfter("The ").substringBefore(",")
        if (said.endsWith("Expanded")) "[$id]" else id
    }

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.topOf(id: String): Float = onNode(row(id)).fetchSemanticsNode().place.top
