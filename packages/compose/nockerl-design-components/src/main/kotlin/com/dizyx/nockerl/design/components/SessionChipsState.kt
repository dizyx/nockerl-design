package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.inkOn
import kotlin.math.roundToInt

/** What a row of sessions knows about itself. */
@Stable
internal class SessionChipsState(
    val scroll: ScrollState,
    /** So many pixels are free around the chips, for the ring of the keyboard and for their shadow. */
    val around: Int,
    /** So many pixels the open one keeps at an edge, whatever room there is. */
    val leastHeld: Int,
) {
    /** Where each one would stand, if there was room for all of them. */
    var places by mutableStateOf<Map<String, RowPiece>>(emptyMap())

    /** The same, when everybody has come who comes, and has gone who goes. */
    var later by mutableStateOf<Map<String, RowPiece>>(emptyMap())

    /** Width of the action button (+/x) and gap in pixels, for held-end calculations. */
    var addWidthPx: Int = 0
    var gapPx: Int = 0

    /** Natural width of the row when closed (excluding an x button that only exists while open). */
    var naturalClosedWidthPx: Int = 0

    /** True when the action button is held at the end of the row rather than sitting at its natural place. */
    var addStuck: Boolean = false

    /** Rendered bounds of the open chip in scroll-viewport start-relative coordinates, so fades never cut through it. */
    var openPlacedStartPx: Float? = null
    var openPlacedWidthPx: Float = 0f

    /** Current open progress of the panel (0 = closed, 1 = open). */
    var panelProgress: () -> Float = { 0f }

    /** What one sees of the row. */
    val seen: RowPiece get() = RowPiece(scroll.value, scroll.value + scroll.viewportSize - 2 * around)

    /** Visible range left for session chips once the held x button takes its space at the end. */
    fun effectiveView(p: Float = panelProgress()): RowPiece {
        val s = seen
        val endTake = if (addWidthPx > 0 && p > 0f) ((addWidthPx + gapPx) * p).roundToInt() else 0
        return if (endTake > 0) RowPiece(s.from, maxOf(s.from, s.to - endTake)) else s
    }

    /** At which edge the [open] one is held, and how much of the row it takes there. */
    fun heldAt(
        end: RowEnd,
        open: String,
    ): Int {
        val p = panelProgress()
        val view = effectiveView(p)
        val openHeld = places[open]?.takeIf { it.isHeldAt(view) == end }?.heldWide(view, leastHeld) ?: 0
        if (end == RowEnd.START) return openHeld
        val endTake = if (addWidthPx > 0 && p > 0f) ((addWidthPx + gapPx) * p).roundToInt() else 0
        return when {
            openHeld > 0 -> openHeld + endTake
            addStuck && p > 0f -> (((around + addWidthPx) * p) - around).roundToInt().coerceAtLeast(0)
            else -> 0
        }
    }

    /** Whoever of these is out of view. When somebody is at both edges, the one further on, and of many the closest one. */
    fun outOfView(
        these: List<NockerlSession>,
        open: String,
        sign: Int,
    ): OutOfView? {
        val view = effectiveView()
        val out =
            these.mapNotNull { one ->
                val end = places[one.id]?.isOutOfView(places[open], view, sign, leastHeld) ?: return@mapNotNull null
                OutOfView(one, end, heldAt(end, open))
            }
        return out.firstOrNull { it.end == RowEnd.END } ?: out.lastOrNull()
    }

    suspend fun bringsToMiddle(id: String) {
        val place = places[id] ?: return
        val view = effectiveView()
        scroll.animateScrollTo((place.from + place.wide / 2 - view.wide / 2).coerceAtLeast(0))
    }

    /** Computes the scroll target to bring [id] into view without stealing focus, respecting the held open chip and x. */
    fun scrollTargetFor(
        id: String,
        open: String,
        beside: Int,
        p: Float,
    ): Int? {
        val place = later[id] ?: places[id] ?: return null
        val view = effectiveView(p)
        val openOne = later[open] ?: places[open]
        val held = if (openOne != null && id != open) openOne.isHeldAt(view) else null
        val takes = if (held != null) openOne!!.heldWide(view, leastHeld) else 0
        val first = if (held == RowEnd.START) takes else 0
        val free = RowPiece(view.from + first, maxOf(view.from + first, view.to - takes + first))
        return (place.comesInto(free, beside) - first).coerceAtLeast(0)
    }
}

/** A session that one does not see, at which edge it is, and how much the open one takes there. */
internal data class OutOfView(
    val session: NockerlSession,
    val end: RowEnd,
    val open: Int,
)

/**
 * The single button at the end of the session row: a cyan plus when closed, turning smoothly by 45 degrees into a
 * plain gray x ("Close") when a panel opens. When [hasAdd] is false, it fades in as a plain gray x only while open.
 */
@Composable
internal fun SessionActionButton(
    hasAdd: Boolean,
    hasPanel: Boolean,
    panelProgress: () -> Float,
    onAdd: (() -> Unit)?,
    onPanelClose: (() -> Unit)?,
) {
    val colors = LocalNockerlColors.current
    val onClick = { if (hasPanel) onPanelClose?.invoke() ?: Unit else onAdd?.invoke() ?: Unit }
    val label = if (hasPanel) "Close" else "New session"
    val closedAccent = colors.sessionChipActive
    val closedInk = colors.inkOn(closedAccent)
    val openInk = colors.onChromeMuted
    val painter = rememberVectorPainter(PlusSign)
    NockerlControlContainer(
        onClick = onClick,
        fill = Color.Transparent,
        shape = CircleShape,
        minWidth = Space.space10,
        minHeight = Space.space10,
        modifier =
            Modifier
                .size(Space.space10)
                .clip(CircleShape)
                .semantics { contentDescription = label }
                .drawBehind {
                    if (hasAdd) {
                        val a = 1f - panelProgress().coerceIn(0f, 1f)
                        if (a > 0.001f) drawCircle(closedAccent.copy(alpha = closedAccent.alpha * a))
                    }
                },
    ) {
        Box(
            modifier =
                Modifier
                    .size(Space.space5)
                    .drawBehind {
                        val now = panelProgress().coerceIn(0f, 1f)
                        val angle = if (hasAdd) plusAngle(now.toDouble()).toFloat() else 45f
                        val alpha = if (hasAdd) 1f else now
                        if (alpha <= 0.001f) return@drawBehind
                        val ink = if (hasAdd) lerp(closedInk, openInk, now) else openInk
                        withTransform({ rotate(angle, center) }) {
                            with(painter) {
                                draw(size, alpha = alpha, colorFilter = ColorFilter.tint(ink))
                            }
                        }
                    },
        )
    }
}
