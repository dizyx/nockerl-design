package com.dizyx.nockerl.design.components

import android.content.res.Configuration
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.onConsumedWindowInsetsChanged
import androidx.compose.foundation.layout.recalculateWindowInsets
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.coerceIn
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.delay

/**
 * The filter of a page: a pill in the middle of its lower edge, with how many things there are and what is chosen. A tap
 * opens it, and out of its upper edge comes a mountain that becomes a card with all projects and kinds.
 *
 * **It lies around the page.** Whatever the page is, a list or a grid or a column, it scrolls by itself, and gets the room
 * that it has to leave free at its end. When somebody scrolls down, the pill falls off the page, and scrolling up brings it
 * back.
 *
 * ```kotlin
 * NockerlFilterPill(shown.size, "widgets", value, { value = it }, kinds = kinds, groups = groups, projects = projects) { free ->
 *     LazyVerticalGrid(GridCells.Adaptive(300.dp), contentPadding = PaddingValues(bottom = free)) { … }
 * }
 * ```
 *
 * **Whoever stays on something sees it on the page,** with [onTry], and sliding goes from one to the next. Letting go keeps
 * it. A tap on what is chosen takes it away again. Holding a project takes it as well as the others.
 *
 * Inside of a [NockerlNavLine], each project has the same letters as on the line.
 *
 * @param count how many things are on the page now, also while somebody only tries something.
 * @param says what these are, for a screen reader: "widgets".
 * @param value what is chosen. An empty one is "All".
 * @param onChange called when somebody has chosen something, or has taken it away.
 * @param kinds the kinds of things there are, in the order of the app. "All" comes first by itself.
 * @param groups what the projects belong to, like organizations. Whoever takes one takes all of its projects.
 * @param projects all projects, in the order of the app.
 * @param last the ids of the ones that were used last, the newest one first. On a phone, six of them stand below "All".
 * @param onTry called when somebody rests on something and has not taken it yet, so that the page can show it already. It
 * hears `null` as soon as nobody does any more. Without it, the page only changes with a choice.
 * @param pageState what scrolls on the page. With it, the page begins at its top for something new, and goes back to where
 * it was as soon as nothing is chosen any more. Without it, the last thing of the page stays faint.
 * @param expanded whether it is open, when the app decides that.
 * @param defaultExpanded whether it is open in the beginning.
 * @param onExpandedChange called when somebody opens it, or closes it.
 * @param contentDescription what it is, for a screen reader.
 * @param insets what the system needs at the edges of the page.
 * @param page the page. It gets the room that it has to leave free at its end, and the lower one of the [insets] is a part
 * of that.
 */
@Composable
fun NockerlFilterPill(
    count: Int,
    says: String,
    value: NockerlFilterValue,
    onChange: (NockerlFilterValue) -> Unit,
    modifier: Modifier = Modifier,
    kinds: List<NockerlFilterKind> = emptyList(),
    groups: List<NockerlFilterGroup> = emptyList(),
    projects: List<NockerlFilterProject> = emptyList(),
    last: List<String> = emptyList(),
    onTry: ((NockerlFilterValue?) -> Unit)? = null,
    pageState: ScrollableState? = null,
    expanded: Boolean? = null,
    defaultExpanded: Boolean = false,
    onExpandedChange: (Boolean) -> Unit = {},
    contentDescription: String = "Filter",
    insets: WindowInsets = WindowInsets.systemBars.union(WindowInsets.displayCutout),
    page: @Composable (free: Dp) -> Unit,
) {
    val letters = LocalNavFrame.current?.letters.orEmpty()
    val state = rememberFilterState(defaultExpanded, value.group)
    state.value = value
    state.kinds = kinds
    state.groups = groups
    state.projects = remember(projects, groups, letters) { projects.seen(groups, letters) }
    state.last = last
    state.expanded = expanded
    state.onChange = onChange
    state.onTry = onTry
    state.onExpandedChange = onExpandedChange

    val holds = remember(state) { FilterMotion().let { FilterHolds(state, it, FilterFocus(state, it)) } }
    val around = remember(holds) { FilterAround(state, holds.motion) }
    val (hasReader, modes) = rememberHasReader() to LocalInputModeManager.current
    val density = LocalDensity.current
    around.density = density.density
    around.stays = { hasReader() || holds.focus.isHere && modes.inputMode == InputMode.Keyboard }

    val window = LocalWindowInfo.current.containerSize.width
    var wide by remember { mutableStateOf<Int?>(null) }
    // Whatever is around the page can have taken some of that already.
    var taken by remember { mutableStateOf(WindowInsets(0)) }
    val ime = WindowInsets.ime
    val (edges, keyboard) = remember(insets, ime) { FilterInsets(insets) { taken } to FilterInsets(ime) { taken } }
    val direction = LocalLayoutDirection.current
    // While a page slides in, that is another one in each picture. Only what is left of it counts.
    val sides by remember(edges, density, direction) {
        derivedStateOf { edges.getLeft(density, direction) + edges.getRight(density, direction) }
    }
    val below by remember(edges, density) { derivedStateOf { edges.getBottom(density) } }
    val room = roomFor(with(density) { ((wide ?: window) - sides).toDp() })
    val number = "$count $says"
    around.high = with(density) { (room.pill + room.foot).toPx() } + below
    Box(modifier.then(around.closes()).nestedScroll(around)) {
        CompositionLocalProvider(LocalLiesOverPage provides around) {
            Box(Modifier.fillMaxSize().filterFade(holds.motion, around, pageState)) {
                page(ABOVE + room.pill + room.foot + with(density) { below.toDp() })
            }
        }
        // Whatever is in here is only measured when it gets its place, and would never hear of a new size. So nothing is.
        Spacer(Modifier.matchParentSize().recalculateWindowInsets().onConsumedWindowInsetsChanged { taken = it })
        OnSolid {
            FilterStage(
                holds,
                around,
                room,
                count,
                state.seen.said(contentDescription, number, kinds, groups, state.projects),
                edges,
                keyboard,
                hasKeys = LocalConfiguration.current.hasKeyboard,
                modifier = Modifier.matchParentSize().onSizeChanged { wide = it.width },
            )
        }
        SaysNumber(number, value, isTried = state.tried != null)
    }
    MovesPage(state, around, pageState)
    FollowsBack(holds)
    LaunchedEffect(holds) { holds.motion.live() }
    LaunchedEffect(state) { state.tries() }
    LaunchedEffect(state.isOpen) { if (state.isOpen) around.comesBack() }
}

/** How large everything is on a page that is so [wide]. */
@Composable
private fun roomFor(wide: Dp): FilterRoom {
    val isWide = wide >= WIDE
    // In a pane that only just opens, there is no room at all.
    val card = (wide - (if (isWide) 20.dp else 12.dp) * 2).coerceIn(0.dp, WIDEST)
    val layout =
        when {
            !isWide -> FilterLayout.PHONE
            card > FULL -> FilterLayout.FULL
            else -> FilterLayout.WIDE
        }
    val (pill, foot) = PILL_HIGH.dp.grownWith(30.sp) to if (isWide) 20.dp else 16.dp
    return remember(layout, card, pill, foot) { FilterRoom(layout, card, pill, foot) }
}

/** "Back" closes it, or first the search in it. On its way, the card already goes down a little. */
@Composable
private fun FollowsBack(holds: FilterHolds) {
    if (LocalOnBackPressedDispatcherOwner.current == null) return
    val (state, motion) = holds.state to holds.motion
    PredictiveBackHandler(state.isOpen) { progress ->
        val isLast = !state.isSearching
        try {
            progress.collect { if (isLast) motion.pullTo(it.progress * PEEKS) }
        } catch (stopped: CancellationException) {
            if (isLast) motion.letGo()
            throw stopped
        }
        if (isLast) motion.letGo()
        goBack(state)
    }
}

/** A screen reader hears the new number as soon as it has settled. */
@Composable
private fun SaysNumber(
    number: String,
    value: NockerlFilterValue,
    isTried: Boolean,
) {
    var saidFor by remember { mutableStateOf(value) }
    var said by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(number, value, isTried) {
        if (isTried || value.isSame(saidFor)) return@LaunchedEffect
        delay(SAYS_AFTER)
        saidFor = value
        said = number
    }
    // Without any size, no screen reader would find it.
    Spacer(
        Modifier.size(1.dp).semantics {
            liveRegion = LiveRegionMode.Polite
            said?.let { contentDescription = it }
        },
    )
}

/** Somebody can type without the keyboard of the phone. */
private val Configuration.hasKeyboard: Boolean
    get() = keyboard != Configuration.KEYBOARD_NOKEYS && hardKeyboardHidden == Configuration.HARDKEYBOARDHIDDEN_NO

/** From here on, all projects stand beside each other. */
private val WIDE = 620.dp

/** The card is never wider than this. From the second number on, its groups are as wide as they want. */
private val WIDEST = 1000.dp
private val FULL = 960.dp

/** What stays free above the pill at the end of the page. */
private val ABOVE = 28.dp

/** So far down the card goes while somebody is still on his way back. */
private const val PEEKS = 60.0
private const val SAYS_AFTER = 300L
