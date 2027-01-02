package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space

/**
 * **The page of one project:** the chat with its open session, all of its sessions in a pill above that, and beside it a
 * pane with what belongs to the whole project, like its tasks and its files.
 *
 * It knows which of them has room. In a window from 1240dp on, the tasks stand in the pane, and in a smaller one a tap in
 * the pill brings the same from below. So they never stand in both. Below 600dp, the pill is there at the newest message,
 * and makes room while somebody reads what came before it.
 *
 * It takes all the room that it gets, also behind the bars of the system. In a [NockerlNavLine] it goes by the whole window
 * and not by what the names of that leave, so nothing disappears when somebody brings those out.
 *
 * @param name the name of the project. It stands in the upper edge of the pill, unless all names of the line stand beside
 *   the page.
 * @param sessions all sessions of the project, in the order in which they stand in the pill.
 * @param open the `id` of the open one.
 * @param onOpen somebody goes to a session, with its `id`. Also to the open one.
 * @param modifier outer modifier.
 * @param onAdd the plus behind the last session, for a new one. Without it, there is none.
 * @param onHold what can be done with a session, with its `id`: a long press on it.
 * @param tools what belongs to the whole project, like its tasks and its files.
 * @param tool the `id` of the open one of them. A window without room for the pane shows it only when somebody asks for it:
 *   not in the beginning, and not when a window gets smaller.
 * @param onTool somebody wants to see this one. Without an `id` he has put it away.
 * @param toolPage what stands in the pane, for the `id` of a tool, and how much has to be free at its `end`, as in a
 *   [NockerlPane].
 * @param back something of the open tool is open itself, like one task. This word stands in the head of the pane then, and
 *   leads back: "Tasks".
 * @param onBack a tap on that word, and "Back" of the system.
 * @param actions more buttons in the head of the pane, like a plus for a new task.
 * @param messages the list in the chat, like its `LazyListState`. Then only that one makes the pill go away, and not a box
 *   in a message that scrolls, too. And the pill also comes back when the app brings the chat to the newest message.
 * @param below what stands below the pill, for the `id` of a session, like how its chat is doing. It lies above the messages,
 *   too, as wide as it wants to be and at most as wide as the page, with the same room at its sides as the pill. Two things
 *   stand below each other, and one that has nothing to say takes no room. When the pill goes away, all of it goes up into
 *   its place.
 * @param insets what the system needs at the edges, like the clock at the top. None of it is left for the page when the app
 *   keeps that free itself.
 * @param panel what opens out of the pill below its row, like a [NockerlSessionPanel]. As long as it is there, the pill
 *   stays visible on a phone too, and opening it brings the pill back.
 * @param panelAbout the `id` of the session the panel is about, or `"new"` for the plus. A small peak points there.
 * @param onPanelClose called when somebody closes the panel with the x, Back, or Escape.
 * @param panelFreeBelow space left free below the open panel in its room, for the message box. Defaults to 96dp.
 * @param defaultToolOpen opens [tool] in the beginning also where it comes from below, as for an address that leads right to a tool.
 * @param chat the chat with a session, for its `id`. When another one opens, the old one goes first, and the new one comes
 *   after it. `top` is how much room the clock, the pill and what stands [below] it take, so that the first message can begin
 *   there. It stays the same while the pill is away, so no message jumps.
 */
@Composable
fun NockerlProjectPage(
    name: String,
    sessions: List<NockerlSession>,
    open: String,
    onOpen: (String) -> Unit,
    modifier: Modifier = Modifier,
    onAdd: (() -> Unit)? = null,
    onHold: ((String) -> Unit)? = null,
    tools: List<NockerlTool> = emptyList(),
    tool: String? = null,
    onTool: (String?) -> Unit = {},
    toolPage: @Composable (id: String, end: Dp) -> Unit = { _, _ -> },
    back: String? = null,
    onBack: (() -> Unit)? = null,
    actions: (@Composable RowScope.() -> Unit)? = null,
    messages: ScrollableState? = null,
    below: @Composable (session: String) -> Unit = {},
    insets: WindowInsets = WindowInsets.systemBars.union(WindowInsets.displayCutout),
    panel: (@Composable () -> Unit)? = null,
    panelAbout: String? = null,
    onPanelClose: (() -> Unit)? = null,
    panelFreeBelow: Dp = 96.dp,
    defaultToolOpen: Boolean = false,
    chat: @Composable (session: String, top: Dp) -> Unit,
) {
    val frame = LocalNavFrame.current
    val isAcross = frame != null && frame.isAcross ?: isWindowNarrow()
    val room = PageRoom.of(frame?.width ?: windowWidth(), isAcross)
    val hasPane = room.pane != null
    val its = tools.firstOrNull { it.id == tool }?.id
    val fromBelow = rememberToolFromBelow(its, hasPane, defaultToolOpen)
    val isInPane = hasPane && its != null
    val isInSheet = !hasPane && its != null && fromBelow.isAsked
    // What says what the project is. It has no sign in the pill: a tap on the name opens it.
    val about = tools.firstOrNull { it.isAbout }
    val aboutId = about?.id
    val aboutLabel = about?.label
    val pillTools = remember(tools, about) { if (about == null) tools else tools.filter { !it.isAbout } }
    val isAboutOpen = aboutId != null && its == aboutId && (isInPane || isInSheet)
    val keys = rememberKeysOfPane(isInPane, its, aboutId, frame)
    val onToolNow by rememberUpdatedState(onTool)
    val puts =
        remember(keys, fromBelow) {
            { id: String? ->
                keys.willMove()
                fromBelow.isAsked = id != null
                onToolNow(id)
            }
        }
    val dismiss = remember(puts) { { puts(null) } }
    // The line does the same with the open name while the names stand beside the page.
    val toggleAbout by rememberUpdatedState { puts(if (isAboutOpen) null else aboutId) }
    val onTitle = remember(aboutId) { if (aboutId != null) ({ toggleAbout() }) else null }
    DisposableEffect(frame, aboutId, aboutLabel, isAboutOpen) {
        val mine = aboutLabel?.let { NavAbout(isAboutOpen, it) { toggleAbout() } }
        if (mine != null) frame?.setsAbout(mine)
        onDispose { if (mine != null) frame?.takesBackAbout(mine) }
    }
    // While it goes, it still shows what it had.
    val shown = remember { LastTool() }.of(its)
    val pane = rememberComingPane(isInPane, isKnown = frame == null || frame.width != null)
    val keyboard = WindowInsets.ime
    val hasPanel = panel != null
    val reads = rememberReadsOn(room == PageRoom.SMALL && !hasPanel, messages, sessions, open)
    LaunchedEffect(reads, hasPanel) { if (hasPanel) reads.comesBack() }
    Layout(
        contents =
            listOf(
                {
                    ChatBelowPill(
                        reads = reads,
                        // Below a line, and on a card, the page does not begin at the edge of the window.
                        clock = if (isAcross || frame?.isSecond == true) NONE else insets,
                        runsOn = sessions.firstOrNull { it.id == open }?.runsOn,
                        open = open,
                        isSmall = room == PageRoom.SMALL,
                        chat = chat,
                        below = below,
                    ) {
                        CompositionLocalProvider(LocalToolKeys provides keys.tools) {
                            NockerlSessionChipsBar(
                                sessions = sessions,
                                open = open,
                                onOpen = onOpen,
                                title = name,
                                onTitle = onTitle,
                                onAdd = onAdd,
                                onHold = onHold,
                                tools = if (isInPane) emptyList() else pillTools,
                                tool = its.takeIf { isInSheet },
                                onTool = puts,
                                panel = panel,
                                panelAbout = panelAbout,
                                onPanelClose = onPanelClose,
                                panelFreeBelow = panelFreeBelow,
                            )
                        }
                    }
                },
                {
                    if (shown != null && (isInPane || pane.isSeen)) {
                        Box(if (isInPane) Modifier else Modifier.isGone()) {
                            CardOfPane(tools, shown, puts, dismiss, back, onBack, actions, toolPage, keys.pane)
                        }
                    }
                },
            ),
        // The pane comes from beyond the edge, and the pill goes there.
        modifier = modifier.clipToBounds(),
        measurePolicy =
            remember(pane, room, insets, keyboard) { ProjectPageFrame(pane, room.pane, insets, keyboard) },
    )
    if (shown != null && !hasPane) {
        ToolSheet(isInSheet, onDismiss = dismiss, tools, shown, puts, back, onBack, actions, toolPage)
    }
}

/** The chat, and above it the [pill]. On a phone that goes away while somebody reads what came before. */
@Composable
private fun ChatBelowPill(
    reads: ReadsOn,
    clock: WindowInsets,
    runsOn: NockerlRunsOn?,
    open: String,
    isSmall: Boolean,
    chat: @Composable (session: String, top: Dp) -> Unit,
    below: @Composable (session: String) -> Unit,
    pill: @Composable () -> Unit,
) {
    val (peak, beside) = if (isSmall) BELOW_PEAK to Space.space3 else BELOW_CLOCK to Space.space4
    val above = with(LocalDensity.current) { clock.getTop(this).toDp() } + peak
    val high = sessionBarHeight(runsOn)
    val moves = tween<Float>(NockerlMotionDuration.slowMs, easing = NockerlMotionEasing.standard)
    val away by animateFloatAsState(if (reads.isAway) 1f else 0f, moves, label = "away")
    val chats =
        rememberNavLinePages { session ->
            ChatWithWords(
                pill = above + high,
                goesUp = { (high + BETWEEN) * away },
                beside = beside,
                reads = reads,
                words = { below(session) },
            ) { chat(session, it) }
        }
    Box {
        // A keyboard and a screen reader come to the pill first, and then to the chat. So it stands here first.
        Box(
            modifier =
                Modifier
                    .zIndex(1f)
                    .align(Alignment.TopCenter)
                    .padding(top = above, start = beside, end = beside)
                    .semantics {
                        isTraversalGroup = true
                        traversalIndex = -1f
                    }
                    // Somebody goes through the app with the keys of a keyboard.
                    .onFocusChanged { if (it.hasFocus) reads.comesBack() }
                    // It goes up behind the line, where the page ends, and its shadow with it. It comes from there, too.
                    .graphicsLayer { translationY = -away * (size.height + (above + FOR_SHADOW).toPx()) },
        ) {
            pill()
        }
        Box(Modifier.fillMaxSize(), propagateMinConstraints = true) { NavLinePage(open, chats) { true } }
    }
}

/**
 * The chat with a session, and above its messages the [words] that stand below the pill. They go up in one movement with
 * that, into its place. The room at the top of the chat stays the same meanwhile.
 *
 * @param pill so far down the pill reaches.
 * @param goesUp how far the words have gone up.
 */
@Composable
private fun ChatWithWords(
    pill: Dp,
    goesUp: () -> Dp,
    beside: Dp,
    reads: ReadsOn,
    words: @Composable () -> Unit,
    chat: @Composable (top: Dp) -> Unit,
) {
    // Whoever comes back to a session finds his place at once.
    var high by rememberSaveable { mutableIntStateOf(0) }
    val room = with(LocalDensity.current) { high.toDp() }
    Box(Modifier.fillMaxSize()) {
        // After the pill, and before the messages.
        Layout(
            content = words,
            modifier =
                Modifier
                    .zIndex(1f)
                    .align(Alignment.TopCenter)
                    .padding(top = pill + BETWEEN, start = beside, end = beside)
                    .semantics {
                        isTraversalGroup = true
                        traversalIndex = -0.5f
                    }.graphicsLayer { translationY = -goesUp().toPx() }
                    .onSizeChanged { high = it.height },
            measurePolicy = OneBelowTheOther,
        )
        Box(Modifier.fillMaxSize().onSizeChanged { reads.high = it.height }.nestedScroll(reads)) {
            chat(pill + BELOW_PILL + if (high > 0) BETWEEN + room else 0.dp)
        }
    }
}

/** In the middle, one below the other. What has nothing to say takes no room, and leaves no gap. */
private val OneBelowTheOther =
    MeasurePolicy { measurables, space ->
        val gap = BETWEEN.roundToPx()
        val all = measurables.map { it.measure(space.copy(minWidth = 0, minHeight = 0)) }.filter { it.height > 0 }
        val width = all.maxOfOrNull { it.width } ?: 0
        layout(width, all.sumOf { it.height + gap } - if (all.isEmpty()) 0 else gap) {
            all.fold(0) { y, it ->
                it.placeRelative((width - it.width) / 2, y)
                y + it.height + gap
            }
        }
    }

/**
 * So far below the clock the name in the edge of the pill begins, and below a line across the top. The peak of that is 27
 * deep and points at the name, and 6 are free between the two.
 */
private val BELOW_CLOCK = 15.dp
private val BELOW_PEAK = 33.dp

/** What the shadow of the pill needs below it. */
private val FOR_SHADOW = Space.space3

/** Between the last thing at the top and the first message. */
private val BELOW_PILL = Space.space4

/** Between the pill and what stands below it. */
private val BETWEEN = 6.dp

private val NONE = WindowInsets(0)
