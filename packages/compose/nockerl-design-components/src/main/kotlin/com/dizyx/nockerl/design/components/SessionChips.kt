package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.clickable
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
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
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
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

/** What a row of sessions knows about itself. */
@Stable
internal class SessionChipsState(
    val scroll: ScrollState,
    /** So many pixels are free around the chips, for the ring of the keyboard and for their shadow. */
    val around: Int,
) {
    /** Where each one would stand, if there was room for all of them. */
    var places by mutableStateOf<Map<String, RowPiece>>(emptyMap())

    /** What one sees of the row. */
    val seen: RowPiece get() = RowPiece(scroll.value, scroll.value + scroll.viewportSize - 2 * around)

    /** At which edge the [open] one is held, and how much of the row it takes there. */
    fun heldAt(
        end: RowEnd,
        open: String,
    ): Int = places[open]?.takeIf { it.isHeldAt(seen) == end }?.wide ?: 0

    /** Whoever of these is out of view. When somebody is at both edges, the one further on, and of many the closest one. */
    fun outOfView(
        these: List<NockerlSession>,
        open: String,
        sign: Int,
    ): OutOfView? {
        val out =
            these.mapNotNull { one ->
                val end = places[one.id]?.isOutOfView(places[open], seen, sign) ?: return@mapNotNull null
                OutOfView(one, end, heldAt(end, open))
            }
        return out.firstOrNull { it.end == RowEnd.END } ?: out.lastOrNull()
    }

    suspend fun bringsToMiddle(id: String) {
        val place = places[id] ?: return
        scroll.animateScrollTo(place.from + place.wide / 2 - seen.wide / 2)
    }
}

/** A session that one does not see, at which edge it is, and how much the open one takes there. */
internal data class OutOfView(
    val session: NockerlSession,
    val end: RowEnd,
    val open: Int,
)

/**
 * The sessions in a row, and the plus behind the last one. When there are more than have room, they scroll. The open one
 * always stays in view, and a hand at the edge says that somebody waits further on.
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
) {
    val scroll = rememberScrollState()
    val (around, sign) = with(LocalDensity.current) { AROUND_CHIPS.roundToPx() to SEES_HAND.roundToPx() }
    val state = remember(scroll, around) { SessionChipsState(scroll, around) }
    val asks = sessions.filter { it.state == NockerlSessionState.ASKS && it.id != open }
    // It only changes when somebody goes out of view or comes back, and not with each step of the finger.
    val waits by remember(state, asks, open, sign) { derivedStateOf { state.outOfView(asks, open, sign) } }
    ComesIntoView(state, open)
    // The hand goes as soon as he comes, so it can't be the one that brings him.
    val scope = rememberCoroutineScope()
    Box(modifier) {
        val ground = LocalNockerlColors.current.chromeSurface
        Layout(
            content = {
                for (session in sessions) {
                    key(session.id) {
                        val isOpen = session.id == open
                        // Whoever goes by behind the open one must not be seen at its round ends, nor beside it.
                        val place = if (isOpen) Modifier.coversWith(ground) else Modifier
                        Box(place) {
                            val hold = onHold?.let { { it(session.id) } }
                            SessionChip(session, isOpen, { onOpen(session.id) }, Modifier, hold, isTight)
                        }
                    }
                }
                if (onAdd != null) AddSession(onAdd)
            },
            modifier =
                Modifier
                    .selectableGroup()
                    .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
                    .drawWithContent { drawContent().also { fadesAtEnds(state, open, waits?.end) } }
                    .horizontalScroll(scroll),
            measurePolicy =
                remember(state, sessions, open, isTight) {
                    SessionChipsLayout(state, sessions.map { it.id }, open, gap = if (isTight) 6.dp else Space.space2)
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

@Composable
private fun AddSession(onAdd: () -> Unit) =
    NockerlIconButton(
        icon = PlusSign,
        contentDescription = "New session",
        onClick = onAdd,
        // The row gives it its room, so it is as large as it looks.
        modifier = Modifier.size(Space.space10),
        style = NockerlIconButtonStyle.FILLED_CIRCLE,
        accent = LocalNockerlColors.current.sessionChipActive,
        size = Space.space10,
        iconSize = Space.space5,
    )

private class SessionChipsLayout(
    private val state: SessionChipsState,
    private val ids: List<String>,
    private val open: String,
    private val gap: Dp,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val all = measurables.map { it.measure(Constraints()) }
        val high = all.maxOfOrNull { it.height } ?: 0
        var next = 0
        val places = all.map { one -> RowPiece(next, next + one.width).also { next = it.to + gap.roundToPx() } }
        val around = state.around
        val wide = (places.lastOrNull()?.to ?: 0) + 2 * around
        return layout(wide.coerceAtLeast(constraints.minWidth), high + 2 * around) {
            val named = ids.zip(places).toMap()
            if (state.places != named) state.places = named
            // It reads how far the row is scrolled, so only this runs again while a finger scrolls.
            val seen = state.seen
            for ((i, one) in all.withIndex()) {
                val isOpen = ids.getOrNull(i) == open
                val at = if (isOpen) places[i].staysIn(seen) else places[i]
                one.placeRelative(around + at.from, around + (high - one.height) / 2, zIndex = if (isOpen) 1f else 0f)
            }
        }
    }
}

/** Where the row goes on, its end fades. Beside an open one that is held there, it begins at that one. */
private fun ContentDrawScope.fadesAtEnds(
    state: SessionChipsState,
    open: String,
    waits: RowEnd?,
) {
    val isMirrored = layoutDirection == LayoutDirection.Rtl
    for (end in RowEnd.entries) {
        val goesOn = if (end == RowEnd.START) state.scroll.canScrollBackward else state.scroll.canScrollForward
        if (!goesOn) continue
        val wide = (if (waits == end) FADES_AT_HAND else FADES).toPx()
        val held = state.heldAt(end, open)
        val from = if (held > 0) (state.around + held).toFloat() else 0f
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
    open: String,
) {
    val beside = with(LocalDensity.current) { FADES.roundToPx() }
    var isFirst by remember { mutableStateOf(true) }
    LaunchedEffect(state, open) {
        val place = snapshotFlow { state.places[open].takeIf { state.scroll.viewportSize > 0 } }.filterNotNull().first()
        val to = place.comesInto(state.seen, beside)
        if (isFirst) state.scroll.scrollTo(to) else state.scroll.animateScrollTo(to)
        isFirst = false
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

/** So far the row fades where it goes on, and so far when a hand stands there. */
private val FADES = 30.dp
private val FADES_AT_HAND = 64.dp

/** The hand at the edge, and the room for a finger. Below it, everything fades, so nobody misses a session there. */
private val HAND = 18.dp
private val HAND_BUTTON = 40.dp

/** So much of a chip has to be in view that one sees the hand in it. */
private val SEES_HAND = 28.dp

/** Around the chips, in the row: the ring of the keyboard has room there, and the shadow. */
internal val AROUND_CHIPS = 4.dp
