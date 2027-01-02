package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.ScrollScope
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlin.coroutines.coroutineContext
import kotlin.math.roundToInt

/**
 * The sessions in a row, and the plus behind the last one. When there are more than have room, they scroll. The open one
 * always stays in view, and a hand at the edge says that somebody waits further on. One that comes grows into the row, and
 * one that goes makes room for the others.
 *
 * @param isTight whether there is little room for them.
 */
@Composable
internal fun SessionChips(
    sessions: List<NockerlSession>,
    open: String,
    onOpen: (String) -> Unit,
    onHold: ((String) -> Unit)?,
    onAdd: (() -> Unit)?,
    isTight: Boolean,
    modifier: Modifier = Modifier,
    hasPanel: Boolean = false,
    isPanelThere: Boolean = false,
    panelAbout: String? = null,
    panelProgress: () -> Float = { 0f },
    onPanelClose: (() -> Unit)? = null,
    peakTracker: SessionPeakTracker? = null,
    forkFlight: ForkFlightController? = null,
    stateHolder: ((SessionChipsState) -> Unit)? = null,
) {
    val scroll = rememberScrollState()
    val (around, sign, fadePx) =
        with(LocalDensity.current) { Triple(AROUND_CHIPS.roundToPx(), SEES_HAND.roundToPx(), FADES.roundToPx()) }
    val leastHeld = with(LocalDensity.current) { LEAST_HELD.roundToPx() }
    val state = remember(scroll, around, leastHeld) { SessionChipsState(scroll, around, leastHeld) }
    state.panelProgress = panelProgress
    stateHolder?.invoke(state)
    val row = rememberComesAndGoes(sessions, skip = { forkFlight?.isFlying(it) == true }) { it.id }
    if (forkFlight != null) {
        forkFlight.chipsState = state
        forkFlight.fadeWidthPx = fadePx
        forkFlight.currentOpenId = open
        forkFlight.currentEntryIds = row.seen.map { it.id }
    }
    val gap = if (isTight) 6.dp else Space.space2
    val asks = sessions.filter { it.state == NockerlSessionState.ASKS && it.id != open }
    // It only changes when somebody goes out of view or comes back, and not with each step of the finger.
    val waits by remember(state, asks, open, sign) { derivedStateOf { state.outOfView(asks, open, sign) } }
    // It only changes as long as the edge pushes the open one together. So the row is not measured again with each step of the finger.
    val openMaxWidth by remember(state, open, leastHeld) {
        derivedStateOf {
            val place = state.places[open] ?: return@derivedStateOf null
            val view = state.effectiveView()
            if (view.wide <= 0) return@derivedStateOf null
            val shown = place.heldWide(view, leastHeld)
            if (shown < place.wide) shown else null
        }
    }
    ComesIntoView(state, row, open, isForkFlying = { forkFlight?.isActive == true })
    BringsPanelTargetIntoView(state, open, hasPanel, panelAbout)
    if (forkFlight != null) {
        LaunchedEffect(forkFlight.finalScrollTick) {
            val target = forkFlight.pendingFinalScroll
            if (target >= 0) {
                forkFlight.clearPendingFinalScroll()
                if (scroll.value != target) scroll.scrollTo(target)
            }
        }
    }
    // Notify peak tracker whenever scroll changes while a panel is present.
    if (isPanelThere && peakTracker != null) {
        LaunchedEffect(scroll, peakTracker) {
            snapshotFlow { scroll.value }.collect { peakTracker.bump() }
        }
    }
    val hasAdd = onAdd != null
    val showAction = hasAdd || isPanelThere
    // The hand goes as soon as he comes, so it can't be the one that brings him.
    val scope = rememberCoroutineScope()
    Box(modifier) {
        val ground = LocalNockerlColors.current.chromeSurface
        Layout(
            content = {
                for (entry in row.seen) {
                    key(entry.id) {
                        row.Moves(entry)
                        if (peakTracker != null || forkFlight != null) {
                            DisposableEffect(entry.id) {
                                onDispose {
                                    peakTracker?.removeChip(entry.id)
                                    forkFlight?.removeChip(entry.id)
                                }
                            }
                        }
                        val isOpen = entry.id == open
                        val isFlying = forkFlight?.isFlying(entry.id) == true
                        // Whoever goes by behind the open one must not be seen at its round ends, nor beside it.
                        val place = if (isOpen) Modifier.coversWith(ground) else Modifier
                        val tracked =
                            if (peakTracker != null || forkFlight != null) {
                                Modifier
                                    .onPlaced { coords ->
                                        forkFlight?.putChip(entry.id, coords)
                                    }.onGloballyPositioned { coords ->
                                        peakTracker?.putChip(entry.id, coords)
                                        forkFlight?.putChip(entry.id, coords)
                                    }
                            } else {
                                Modifier
                            }
                        val hideFlying =
                            if (isFlying) {
                                Modifier.graphicsLayer { alpha = 0f }
                            } else {
                                Modifier
                            }
                        Box(
                            tracked
                                .then(hideFlying)
                                .comesAndGoes(entry, gap, AROUND_CHIPS)
                                .then(place),
                        ) {
                            val hold =
                                onHold?.let {
                                    { if (entry.isWanted && forkFlight?.isFlying(entry.id) != true) it(entry.id) }
                                }
                            val tap = { if (entry.isWanted && forkFlight?.isFlying(entry.id) != true) onOpen(entry.id) }
                            SessionChip(entry.item, isOpen, tap, Modifier, hold, isTight)
                        }
                    }
                }
                if (showAction) {
                    Box(
                        modifier =
                            Modifier
                                .then(
                                    if (peakTracker != null) {
                                        Modifier.onGloballyPositioned { peakTracker.updateAdd(it) }
                                    } else {
                                        Modifier
                                    },
                                ).drawBehind {
                                    val p = panelProgress()
                                    if (p > 0f && state.addStuck) {
                                        val aroundPx = AROUND_CHIPS.toPx()
                                        drawRect(
                                            color = ground,
                                            topLeft = Offset(-aroundPx * p, -aroundPx),
                                            size = Size(size.width + aroundPx * (1f + p), size.height + 2 * aroundPx),
                                        )
                                    }
                                },
                    ) {
                        SessionActionButton(
                            hasAdd = hasAdd,
                            hasPanel = hasPanel,
                            panelProgress = panelProgress,
                            onAdd = onAdd,
                            onPanelClose = onPanelClose,
                        )
                    }
                }
            },
            modifier =
                Modifier
                    .selectableGroup()
                    .then(
                        if (peakTracker != null || forkFlight != null) {
                            Modifier
                                .onPlaced { coords ->
                                    forkFlight?.scrollCoords = coords
                                }.onGloballyPositioned { coords ->
                                    peakTracker?.updateScroll(coords)
                                    forkFlight?.scrollCoords = coords
                                }
                        } else {
                            Modifier
                        },
                    ).graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                    .drawWithContent { drawContent().also { fadesAtEnds(state, open, waits?.end) } }
                    .horizontalScroll(scroll),
            measurePolicy =
                remember(state, row.seen, open, gap, hasAdd, showAction, panelProgress, forkFlight) {
                    SessionChipsLayout(state, row.seen, open, gap, hasAdd, showAction, panelProgress, forkFlight) {
                        openMaxWidth
                    }
                },
        )
        waits?.let { one ->
            WaitsFurtherOn(one, state.around) { scope.launch { state.bringsToMiddle(one.session.id) } }
        }
    }
}

private fun Modifier.coversWith(ground: Color): Modifier =
    drawBehind {
        // Also their shadow, below it.
        val around = AROUND_CHIPS.toPx()
        drawRect(ground, Offset(-around, -around), Size(size.width + 2 * around, size.height + 2 * around))
    }

private class SessionChipsLayout(
    private val state: SessionChipsState,
    private val entries: List<RowEntry<*>>,
    private val open: String,
    private val gap: Dp,
    private val hasAdd: Boolean,
    private val showAction: Boolean,
    private val panelProgress: () -> Float,
    private val forkFlight: ForkFlightController?,
    private val openMaxWidth: () -> Int?,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val limit = openMaxWidth()
        val natural = mutableListOf<Int>()
        val all =
            measurables.mapIndexed { i, measurable ->
                val isOpen = entries.getOrNull(i)?.id == open
                if (isOpen && limit != null) {
                    natural += measurable.maxIntrinsicWidth(Constraints.Infinity)
                    measurable.measure(Constraints(maxWidth = limit))
                } else {
                    measurable.measure(Constraints()).also { natural += it.width }
                }
            }
        // Never lower than a chip, so that a row that holds nothing does not make the pill lower until they come.
        val high = maxOf(all.maxOfOrNull { it.height } ?: 0, LEAST_CHIP.roundToPx())
        val gapPx = gap.roundToPx()
        val flight = forkFlight?.takeIf { it.isActive }
        val flightX = flight?.progress ?: 1f
        val partOf: (RowEntry<*>) -> Float = { entry ->
            if (flight != null && flight.isFlying(entry.id)) flightX else entry.part
        }
        val row = rowOf(natural, gapPx, partOf)
        val places = row.places
        val around = state.around
        val hasActionPlaceable = showAction && all.size > entries.size
        val addW = if (hasActionPlaceable) natural.last() else 0
        val closedPart: (RowEntry<*>) -> Float =
            if (flight != null) { entry -> entry.goal } else partOf
        val closedLong =
            if (!hasAdd && hasActionPlaceable) {
                rowOf(natural.dropLast(1), gapPx, closedPart).long
            } else {
                rowOf(natural, gapPx, closedPart).long
            }
        state.addWidthPx = addW
        state.gapPx = gapPx
        state.naturalClosedWidthPx = closedLong + 2 * around
        return layout((row.long + 2 * around).coerceAtLeast(constraints.minWidth), high + 2 * around) {
            val now = named(places)
            if (state.places != now) state.places = now
            val later = named(rowOf(natural, gapPx) { it.goal }.places)
            if (state.later != later) state.later = later
            // It reads how far the row is scrolled and open progress, so only placement runs while scrolling/animating.
            val p = panelProgress().coerceIn(0f, 1f)
            val seen = state.seen
            val view = state.effectiveView(p)
            var foundOpenStart: Float? = null
            var foundOpenWidth = 0f
            var stuck = false
            for ((i, one) in all.withIndex()) {
                val isAction = hasActionPlaceable && i == all.lastIndex
                if (isAction) {
                    val naturalFrom = places[i].from
                    val actual =
                        if (p > 0f && state.scroll.viewportSize > 0) {
                            val maxFrom = (seen.to + around - (addW + around) * p).roundToInt()
                            minOf(naturalFrom, maxFrom).coerceAtLeast(seen.from)
                        } else {
                            naturalFrom
                        }
                    stuck = p > 0f && actual < naturalFrom
                    one.placeRelative(around + actual, around + (high - one.height) / 2, zIndex = 2f)
                } else {
                    val isOpen = entries.getOrNull(i)?.id == open
                    val at = if (isOpen) places[i].staysIn(view, state.leastHeld) else places[i]
                    val placedFrom =
                        if (isOpen && places[i].isHeldAt(view) == RowEnd.END) {
                            at.to - one.width
                        } else {
                            at.from
                        }
                    if (isOpen) {
                        foundOpenStart = (around + placedFrom - state.scroll.value).toFloat()
                        foundOpenWidth = one.width.toFloat()
                    }
                    one.placeRelative(
                        around + placedFrom,
                        around + (high - one.height) / 2,
                        zIndex = if (isOpen) 1f else 0f,
                    )
                }
            }
            if (state.addStuck != stuck) state.addStuck = stuck
            state.openPlacedStartPx = foundOpenStart
            state.openPlacedWidthPx = foundOpenWidth
        }
    }

    /** Behind the last session stands the plus/x, and that one has all of its room. */
    private fun rowOf(
        widths: List<Int>,
        gapPx: Int,
        part: (RowEntry<*>) -> Float,
    ) = inARow(widths, widths.indices.map { i -> entries.getOrNull(i)?.let(part) ?: 1f }, gapPx)

    private fun named(places: List<RowPiece>) = entries.map { it.id }.zip(places).toMap()
}

/** How wide the fade at one end is: none when nothing stands behind it, full from its full width on, and growing in between. */
internal fun sessionFadeWidth(
    more: Float,
    full: Float,
    hasHand: Boolean,
): Float =
    when {
        more <= 0f -> 0f
        hasHand -> full
        else -> minOf(full, more)
    }

/** Where the row goes on, its end fades. Beside an open one or held x, it begins after them and never cuts through the open session. */
private fun ContentDrawScope.fadesAtEnds(
    state: SessionChipsState,
    open: String,
    waits: RowEnd?,
) {
    val isMirrored = layoutDirection == LayoutDirection.Rtl
    val p = state.panelProgress().coerceIn(0f, 1f)
    val view = state.effectiveView(p)
    val heldSide = state.places[open]?.isHeldAt(view)
    val openStart = state.openPlacedStartPx
    val openWidth = state.openPlacedWidthPx
    for (end in RowEnd.entries) {
        val goesOn = if (end == RowEnd.START) state.scroll.canScrollBackward else state.scroll.canScrollForward
        if (!goesOn) continue
        val more =
            if (end == RowEnd.START) {
                state.scroll.value.toFloat()
            } else {
                (state.scroll.maxValue - state.scroll.value).toFloat()
            }
        var wide = sessionFadeWidth(more, (if (waits == end) FADES_AT_HAND else FADES).toPx(), waits == end)
        val held = state.heldAt(end, open)
        var from = if (held > 0) (state.around + held).toFloat() else 0f
        if (openStart != null && openWidth > 0f && size.width > 0f) {
            if (end == RowEnd.START) {
                if (heldSide == RowEnd.START) {
                    from = maxOf(from, openStart + openWidth)
                } else if (openStart < from + wide && openStart + openWidth > from) {
                    wide = (openStart - from).coerceAtLeast(0f)
                }
            } else {
                val openEndEdge = size.width - (openStart + openWidth)
                if (heldSide == RowEnd.END) {
                    from = maxOf(from, openEndEdge + openWidth)
                } else if (openEndEdge < from + wide && openEndEdge + openWidth > from) {
                    wide = (openEndEdge - from).coerceAtLeast(0f)
                }
            }
        }
        if (wide <= 0.5f) continue
        val isLeft = (end == RowEnd.START) != isMirrored
        val left = if (isLeft) from else size.width - from - wide
        val (first, last) = if (isLeft) left to left + wide else left + wide to left
        drawRect(
            brush = Brush.horizontalGradient(0f to Color.Transparent, 1f to Color.Black, startX = first, endX = last),
            topLeft = Offset(left, 0f),
            size = Size(wide, size.height),
            blendMode = BlendMode.DstIn,
        )
    }
}

/** Whoever gets opened comes into view by itself. The first one is there at once. */
@Composable
private fun ComesIntoView(
    state: SessionChipsState,
    row: ComesAndGoes<*>,
    open: String,
    isForkFlying: () -> Boolean = { false },
) {
    val beside = with(LocalDensity.current) { FADES.roundToPx() }
    var isFirst by remember { mutableStateOf(true) }
    LaunchedEffect(state, row, open) {
        val scroll = state.scroll
        snapshotFlow { !isForkFlying() && open in state.later && scroll.viewportSize > 0 }.first { it }
        val from = scroll.value

        fun ScrollScope.goes(part: Float) {
            val to = state.later[open]?.comesInto(state.effectiveView(), beside) ?: return
            scrollBy(from + (to - from) * part - scroll.value)
        }
        scroll.scroll {
            if (!isFirst) animate(0f, 1f, animationSpec = COMES_INTO_VIEW) { part, _ -> goes(part) }
            isFirst = false
            goes(part = 1f)
            // As long as somebody still grows, the row is not as long yet as it has to be for that.
            while (row.isMoving) withFrameNanos { goes(part = 1f) }
        }
    }
}

/**
 * Brings the session that the panel is about into view once when the panel opens or switches to another session.
 * Afterwards the row stays wherever the user scrolled it, including while typing inside the panel.
 */
@Composable
private fun BringsPanelTargetIntoView(
    state: SessionChipsState,
    open: String,
    hasPanel: Boolean,
    panelAbout: String?,
) {
    val beside = with(LocalDensity.current) { FADES.roundToPx() }
    var isFirst by remember { mutableStateOf(true) }
    LaunchedEffect(hasPanel, panelAbout) {
        val first = isFirst
        isFirst = false
        if (!hasPanel || panelAbout == null || panelAbout == "new") return@LaunchedEffect
        val scroll = state.scroll
        snapshotFlow { panelAbout in state.later && scroll.viewportSize > 0 }.first { it }
        val target = state.scrollTargetFor(panelAbout, open, beside, p = 1f) ?: return@LaunchedEffect
        val speed = coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f
        if (first || speed == 0f) {
            scroll.scrollTo(target)
        } else if (target != scroll.value) {
            scroll.animateScrollTo(target, COMES_INTO_VIEW)
        }
    }
}

/** Somebody waits for an answer who is out of view. A tap on the hand brings him to the middle. */
@Composable
private fun BoxScope.WaitsFurtherOn(
    waits: OutOfView,
    around: Int,
    onClick: () -> Unit,
) {
    val beside = with(LocalDensity.current) { (around + waits.open).toDp() }
    val isAtStart = waits.end == RowEnd.START
    Box(
        modifier =
            Modifier
                .align(if (isAtStart) Alignment.CenterStart else Alignment.CenterEnd)
                .padding(start = if (isAtStart) beside else 0.dp, end = if (isAtStart) 0.dp else beside)
                .size(HAND_BUTTON)
                .clip(CircleShape)
                .semantics { contentDescription = "${waits.session.name} waits for an answer" }
                .clickable(role = Role.Button, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(HandSign, null, Modifier.size(HAND), tint = LocalNockerlColors.current.statusWarning)
    }
}

/** The last step of it is less than a pixel. */
private val COMES_INTO_VIEW = spring(visibilityThreshold = 0.0005f)

/** So far the row fades where it goes on, and so far when a hand stands there. */
private val FADES = 30.dp
private val FADES_AT_HAND = 64.dp

/** The hand at the edge, and the room for a finger. Below it, everything fades, so nobody misses a session there. */
private val HAND = 18.dp
private val HAND_BUTTON = 40.dp

/** So much of a chip has to be in view that one sees the hand in it. */
private val SEES_HAND = 28.dp

/** How narrow the open one can get at an edge. */
private val LEAST_HELD = 72.dp

/** Around the chips, in the row: the ring of the keyboard has room there, and the shadow. */
internal val AROUND_CHIPS = 4.dp

/** The least height of a chip, and so of the row. It is the `minHeight` of `SessionChipContent`. */
private val LEAST_CHIP = Space.space10
