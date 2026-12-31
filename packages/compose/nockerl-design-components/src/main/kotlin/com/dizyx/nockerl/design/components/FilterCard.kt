package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationVector1D
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selectableGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.Velocity
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlin.math.max
import kotlin.math.min

/** How the things in the card stand there, as wide as it is. */
internal enum class FilterLayout {
    /** The projects of one group at a time, below the names of all groups. */
    PHONE,

    /** All groups beside each other. */
    WIDE,

    /** The same, and each of them is as wide as it wants. */
    FULL,
}

/**
 * Everything in the open filter of a page: the groups, the projects, a search in them, and the kinds. [FilterMotion] says how
 * much one sees of it and where the two cyan outlines are, and [FilterHands] hears the finger.
 *
 * @param below the room for the pill, which stays where it was.
 * @param hasKeys somebody has a keyboard, and can type without the search.
 */
@Composable
internal fun FilterCard(
    holds: FilterHolds,
    layout: FilterLayout,
    below: Dp,
    hasKeys: Boolean,
    modifier: Modifier = Modifier,
) {
    val (state, motion) = holds.state to holds.motion
    val scroll = rememberScrollState()
    val canScroll by remember(scroll) { derivedStateOf { scroll.isNeeded } }
    val cyan = LocalNockerlColors.current.accentPrimary
    DisposableEffect(motion, scroll) {
        motion.scroll = scroll
        onDispose { motion.losesCard() }
    }
    ShowsChosen(holds, scroll)
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    SideEffect {
        holds.focus.isMirrored = isMirrored
        holds.focus.order = state.picks(isPhone = layout == FilterLayout.PHONE)
    }
    Column(modifier.nestedScroll(StaysInCard)) {
        Column(
            Modifier
                .weight(1f, fill = false)
                .verticalScroll(scroll, overscrollEffect = null, enabled = canScroll)
                .onPlaced {
                    motion.inCard = it
                    motion.moved()
                }.drawBehind {
                    for (outline in listOf(motion.whose, motion.kind)) {
                        val (box, alpha) = motion.boxOf(outline) ?: continue
                        val left = size.width / 2 + ((box.x - box.wide / 2) * density).toFloat()
                        val top = ((motion.cardHigh - box.y - box.high) * density).toFloat()
                        val large = Size((box.wide * density).toFloat(), (box.high * density).toFloat())
                        outline(cyan, Offset(left, top), large, alpha.toFloat())
                    }
                }.padding(horizontal = layout.beside)
                .padding(top = layout.above),
        ) {
            when {
                state.projects.isEmpty() -> Unit
                layout == FilterLayout.PHONE -> OneGroup(holds)
                else -> FilterGroups(holds, layout == FilterLayout.FULL, hasKeys)
            }
            if (state.kinds.isNotEmpty()) Kinds(holds, layout == FilterLayout.PHONE)
        }
        Spacer(Modifier.height(below))
    }
}

/** On a page that is not high enough for all of it, one sees at least what is chosen. */
@Composable
private fun ShowsChosen(
    holds: FilterHolds,
    scroll: ScrollState,
) {
    LaunchedEffect(holds.state.isOpen) {
        if (!holds.state.isOpen) return@LaunchedEffect
        // By then everything has its place.
        withFrameNanos {}
        val item = holds.state.chosenPicks().firstNotNullOfOrNull(holds.motion::itemOf) ?: return@LaunchedEffect
        val (inside, its) = (holds.motion.inCard ?: return@LaunchedEffect) to (item.touch ?: return@LaunchedEffect)
        if (!scroll.isNeeded || !inside.isAttached || !its.isAttached) return@LaunchedEffect
        val lowest = inside.localPositionOf(its, Offset.Zero).y + 2 * its.size.height
        scroll.scrollTo((lowest - scroll.viewportSize).toInt())
    }
}

/** On a phone: the names of all groups, and the projects of one of them. */
@Composable
private fun OneGroup(holds: FilterHolds) {
    val state = holds.state
    val names = remember { FilterRow(turn = 3.0, isAlong = true) }
    Row(
        Modifier.fillMaxWidth().heightIn(min = 52.dp).asRow(names, holds.motion),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (state.isSearching) {
            FindField(holds, "Find a project", isAlone = true, modifier = Modifier.weight(1f).padding(start = 10.dp))
        } else {
            Names(holds, names, Modifier.weight(1f))
        }
        FindButton(state.isSearching) { if (state.isSearching) state.search(null) else holds.focus.find() }
    }
    val shown = remember { TilesSoFar() }
    key(if (state.words.isNullOrBlank()) state.tab else FOUND) {
        val row = remember { FilterRow(turn = 1.6) }
        val comes = rememberComes(shown)
        if (state.tiles.isEmpty()) Nobody(Modifier.asRow(row, holds.motion)) else Tiles(holds, row) { comes.value }
    }
}

/** @param comes how long they are there, in thousandths of a second. */
@Composable
private fun Tiles(
    holds: FilterHolds,
    row: FilterRow,
    comes: () -> Float,
) = FilterGrid(
    columns = columnsNow(),
    wide = GridColumns.Equal,
    modifier =
        Modifier
            .fillMaxWidth()
            .asRow(row, holds.motion)
            .padding(top = 2.dp, bottom = 8.dp)
            .semantics { contentDescription = "Projects" },
    between = 2.dp,
) {
    holds.state.tiles.forEachIndexed { i, project ->
        key(project.id) {
            val item = remember(row) { FilterItem(FilterPick(FilterWhat.PROJECT, project.id), row) }
            FilterTile(project, item, holds) { SOFT.transform(((comes() - i * 9) / 240).coerceIn(0f, 1f)) }
        }
    }
}

/** When not all of them have room, they can be pushed to the side, and each outline goes along with its name. */
@Composable
private fun Names(
    holds: FilterHolds,
    row: FilterRow,
    modifier: Modifier = Modifier,
) {
    val (state, colors) = holds.state to LocalNockerlColors.current
    val scroll = rememberScrollState()
    val isTooWide by remember(scroll) { derivedStateOf { scroll.isNeeded } }
    val picks = listOf(null to "All") + state.groups.map { it.id to it.label }
    val items =
        remember(row, picks) {
            picks.map { (id) ->
                FilterItem(FilterPick(FilterWhat.GROUP, id), row) { !scroll.isNeeded }
            }
        }
    // One outline can go from name to name as long as none of them can be pushed.
    LaunchedEffect(isTooWide) { holds.motion.changes() }
    val seen =
        items.indexOfFirst { it.pick == state.marked.pickOfWhose }.takeIf { it >= 0 }
            ?: picks.indexOfFirst { it.first == state.tab }
    LaunchedEffect(seen, isTooWide) {
        withFrameNanos {}
        val its = items.getOrNull(seen)?.touch?.takeIf { it.isAttached && isTooWide } ?: return@LaunchedEffect
        val row = its.parentLayoutCoordinates ?: return@LaunchedEffect
        val at = row.localPositionOf(its, Offset.Zero).x.toInt()
        val last = at + its.size.width - scroll.viewportSize
        scroll.animateScrollTo(min(at, max(scroll.value, last)))
    }
    Layout(
        content = {
            items.forEachIndexed { i, item ->
                val color = if (item.pick.id == state.tab) colors.onChrome else colors.onChromeMuted
                key(item.pick.id) { FilterName(picks[i].second, item, holds, lightStyle(18.sp, 38.sp), color) }
            }
        },
        modifier =
            modifier
                .fillMaxWidth()
                .horizontalScroll(scroll, overscrollEffect = null, enabled = isTooWide)
                .semantics {
                    selectableGroup()
                    contentDescription = "Organizations"
                },
        measurePolicy = NamesLayout,
    )
}

/** Whether other projects take the place of the ones that were there before. */
private class TilesSoFar {
    private var hadSome = false

    fun isNext(): Boolean = hadSome.also { hadSome = true }
}

/** The projects of another group come one after the other. When the card opens, all of them are simply there. */
@Composable
private fun rememberComes(changes: TilesSoFar): Animatable<Float, AnimationVector1D> {
    val time = remember { Animatable(if (changes.isNext()) 0f else ALL_THERE) }
    LaunchedEffect(time) { time.animateTo(ALL_THERE, tween(ALL_THERE.toInt(), easing = LinearEasing)) }
    return time
}

/** Nobody is called that. A screen reader says it as soon as it stands there. */
@Composable
private fun Nobody(modifier: Modifier = Modifier) {
    val muted = rememberUpdatedState(LocalNockerlColors.current.onChromeMuted)
    Box(
        modifier.fillMaxWidth().heightIn(min = 86.dp).semantics { liveRegion = LiveRegionMode.Polite },
        contentAlignment = Alignment.Center,
    ) { FilterWords("No project is called that", lightStyle(14.sp, 20.sp), muted, maxLines = 2) }
}

@Composable
private fun Kinds(
    holds: FilterHolds,
    isPhone: Boolean,
) {
    val (state, line) = holds.state to LocalNockerlColors.current.divider
    val row = remember(isPhone) { FilterRow(turn = 0.0, apart = if (isPhone) 30.0 else 44.0) }
    val all = listOf(null) + state.kinds
    val hasAbove = state.projects.isNotEmpty()
    FilterGrid(
        columns = min(all.size, columnsNow()),
        wide = if (isPhone) GridColumns.Equal else GridColumns.Fixed(KIND_WIDE.grownWith(12.sp)),
        modifier =
            Modifier
                .fillMaxWidth()
                .asRow(row, holds.motion)
                .drawBehind {
                    val thin = Size(size.width, 1.dp.toPx())
                    if (hasAbove) drawRect(line, size = thin)
                    drawRect(line, Offset(0f, size.height - thin.height), thin)
                }.padding(top = if (hasAbove) 10.dp else 9.dp, bottom = 9.dp)
                .semantics {
                    selectableGroup()
                    contentDescription = "Kinds"
                },
    ) {
        for (kind in all) {
            key(kind?.id) {
                val item = remember(row) { FilterItem(FilterPick(FilterWhat.KIND, kind?.id), row) }
                val label = kind?.label ?: "All"
                FilterKindThing(
                    label = if (isPhone) kind?.short ?: label else label,
                    says = if (kind?.isEmpty == true) "$label, nothing there" else label,
                    icon = kind?.icon ?: AllSign,
                    isEmpty = kind?.isEmpty == true,
                    item = item,
                    holds = holds,
                )
            }
        }
    }
}

/** Letters that are much larger need more room, and then there are only half as many beside each other. */
@Composable
internal fun columnsNow(): Int = if (1.dp.grownWith(12.sp) > LARGE) COLUMNS / 2 else COLUMNS

private val FilterLayout.beside: Dp
    get() =
        when (this) {
            FilterLayout.PHONE -> 12.dp
            FilterLayout.WIDE -> 20.dp
            FilterLayout.FULL -> 24.dp
        }
private val FilterLayout.above: Dp
    get() =
        when (this) {
            FilterLayout.PHONE -> 10.dp
            FilterLayout.WIDE -> 12.dp
            FilterLayout.FULL -> 16.dp
        }

/** Before it has been measured, nobody knows. */
private val ScrollState.isNeeded: Boolean get() = maxValue in 1..<Int.MAX_VALUE

/** Whoever pushes the card does not push the page below it. */
private object StaysInCard : NestedScrollConnection {
    override fun onPostScroll(
        consumed: Offset,
        available: Offset,
        source: NestedScrollSource,
    ): Offset = available

    override suspend fun onPostFling(
        consumed: Velocity,
        available: Velocity,
    ): Velocity = available
}

/** So many columns of projects there are at most beside each other. */
internal const val COLUMNS = 6
private const val FOUND = "\u0000found"
private val KIND_WIDE = 96.dp

/** After so many thousandths of a second, all projects of a group are there. */
private const val ALL_THERE = 1000f
private val LARGE = 1.3.dp
