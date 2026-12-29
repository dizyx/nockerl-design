package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animate
import androidx.compose.animation.core.spring
import androidx.compose.foundation.ScrollState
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
import androidx.compose.runtime.withFrameNanos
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
import androidx.compose.ui.layout.Placeable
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

/** What a row of sessions knows about itself. */
@Stable
internal class SessionChipsState(
    val scroll: ScrollState,
    /** So many pixels are free around the chips, for the ring of the keyboard and for their shadow. */
    val around: Int,
) {
    /** Where each one would stand, if there was room for all of them. */
    var places by mutableStateOf<Map<String, RowPiece>>(emptyMap())

    /** The same, when everybody has come who comes, and has gone who goes. */
    var later by mutableStateOf<Map<String, RowPiece>>(emptyMap())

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
) {
    val scroll = rememberScrollState()
    val (around, sign) = with(LocalDensity.current) { AROUND_CHIPS.roundToPx() to SEES_HAND.roundToPx() }
    val state = remember(scroll, around) { SessionChipsState(scroll, around) }
    val row = rememberComesAndGoes(sessions) { it.id }
    val gap = if (isTight) 6.dp else Space.space2
    val asks = sessions.filter { it.state == NockerlSessionState.ASKS && it.id != open }
    // It only changes when somebody goes out of view or comes back, and not with each step of the finger.
    val waits by remember(state, asks, open, sign) { derivedStateOf { state.outOfView(asks, open, sign) } }
    ComesIntoView(state, row, open)
    // The hand goes as soon as he comes, so it can't be the one that brings him.
    val scope = rememberCoroutineScope()
    Box(modifier) {
        val ground = LocalNockerlColors.current.chromeSurface
        Layout(
            content = {
                for (entry in row.seen) {
                    key(entry.id) {
                        row.Moves(entry)
                        val isOpen = entry.id == open
                        // Whoever goes by behind the open one must not be seen at its round ends, nor beside it.
                        val place = if (isOpen) Modifier.coversWith(ground) else Modifier
                        Box(Modifier.comesAndGoes(entry, gap, AROUND_CHIPS).then(place)) {
                            val hold = onHold?.let { { if (entry.isWanted) it(entry.id) } }
                            val tap = { if (entry.isWanted) onOpen(entry.id) }
                            SessionChip(entry.item, isOpen, tap, Modifier, hold, isTight)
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
                remember(state, row.seen, open, gap) { SessionChipsLayout(state, row.seen, open, gap) },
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
    private val entries: List<RowEntry<*>>,
    private val open: String,
    private val gap: Dp,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val all = measurables.map { it.measure(Constraints()) }
        val high = all.maxOfOrNull { it.height } ?: 0
        val row = rowOf(all) { it.part }
        val places = row.places
        val around = state.around
        return layout((row.long + 2 * around).coerceAtLeast(constraints.minWidth), high + 2 * around) {
            val now = named(places)
            if (state.places != now) state.places = now
            val later = named(rowOf(all) { it.goal }.places)
            if (state.later != later) state.later = later
            // It reads how far the row is scrolled, so only this runs again while a finger scrolls.
            val seen = state.seen
            for ((i, one) in all.withIndex()) {
                val isOpen = entries.getOrNull(i)?.id == open
                val at = if (isOpen) places[i].staysIn(seen) else places[i]
                one.placeRelative(around + at.from, around + (high - one.height) / 2, zIndex = if (isOpen) 1f else 0f)
            }
        }
    }

    /** Behind the last session stands the plus, and that one has all of its room. */
    private fun MeasureScope.rowOf(
        all: List<Placeable>,
        part: (RowEntry<*>) -> Float,
    ) = inARow(all.map { it.width }, all.indices.map { i -> entries.getOrNull(i)?.let(part) ?: 1f }, gap.roundToPx())

    private fun named(places: List<RowPiece>) = entries.map { it.id }.zip(places).toMap()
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
    row: ComesAndGoes<*>,
    open: String,
) {
    val beside = with(LocalDensity.current) { FADES.roundToPx() }
    var isFirst by remember { mutableStateOf(true) }
    LaunchedEffect(state, row, open) {
        val scroll = state.scroll
        snapshotFlow { open in state.later && scroll.viewportSize > 0 }.first { it }
        val from = scroll.value

        fun ScrollScope.goes(part: Float) {
            val to = state.later[open]?.comesInto(state.seen, beside) ?: return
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

/** Around the chips, in the row: the ring of the keyboard has room there, and the shadow. */
internal val AROUND_CHIPS = 4.dp
