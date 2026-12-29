package com.dizyx.nockerl.design.components

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ime
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import kotlin.math.max
import kotlin.math.min

/**
 * The message row, and around it the box that opens. It is always only as high as the row: what stands above that is
 * drawn there, over the chat. So nothing moves when it opens, but nothing around it may cut it off either.
 *
 * As long as nothing runs, it draws nothing, and the row looks after itself.
 *
 * @param row the message row. It gets whether the box draws its ground, its edge and its shadow.
 */
@Composable
internal fun MessageBox(
    running: NockerlRunning?,
    stop: StopReply?,
    state: MessageBoxState,
    onOpenChange: (Boolean) -> Unit,
    row: @Composable (isBare: Boolean) -> Unit,
) {
    val window = LocalWindowInfo.current
    val keyboard = WindowInsets.ime
    val isOpen = state.isOpen && state.hasJobs
    Layout(
        contents =
            listOf(
                // Behind the list, so that a finger beside the rows does not reach the chat.
                { if (isOpen) Spacer(Modifier.pointerInput(Unit) {}) },
                { if (state.hasList) JobRows(state, isLive = isOpen) },
                { row(state.hasEdge) },
                { if (state.hasEdge) Spacer(Modifier.edge(state)) },
                { if (state.hasTag) RunningTag(state, isOpen) { onOpenChange(!isOpen) } },
                { if (state.hasStop) StopTag(state, isOpen) },
            ),
        modifier =
            Modifier
                .fillMaxWidth()
                .semantics { isTraversalGroup = true }
                .onKeyEvent {
                    val closes = isOpen && it.key == Key.Escape
                    if (closes && it.type == KeyEventType.KeyDown) onOpenChange(false)
                    closes
                }.ground(state),
        measurePolicy =
            remember(state, window, keyboard, isOpen) {
                BoxLayout(state, Reach.of(isOpen)) { row ->
                    // The box is never higher than half of the window, without the keyboard.
                    val free = window.containerSize.height - keyboard.getBottom(this)
                    (free / 2 - row).coerceIn(LEAST.roundToPx(), MOST.roundToPx())
                }
            },
    )
    SideEffect { state.show(running, stop) }
    LaunchedEffect(state) { state.live() }
    Back(isOpen) { onOpenChange(false) }
}

/** "Back" closes the box, as Escape does. In a preview there is no activity that could say it. */
@Composable
private fun Back(
    isOpen: Boolean,
    onClose: () -> Unit,
) {
    if (LocalOnBackPressedDispatcherOwner.current != null) BackHandler(isOpen, onClose)
}

/** Remembers whether the box is open, when the app does not do that. */
@Composable
internal fun rememberMessageBox(
    running: NockerlRunning?,
    stop: StopReply?,
): Pair<MessageBoxState, (Boolean) -> Unit> {
    var isOpenHere by rememberSaveable { mutableStateOf(false) }
    val isOpen = running?.expanded ?: isOpenHere
    val state = remember { MessageBoxState(running, stop, isOpen) }
    // An app that takes all of it away with the last job hears about it, too.
    val now by rememberUpdatedState(running ?: state.says)
    val change = { open: Boolean ->
        isOpenHere = open
        now?.onExpandedChange?.invoke(open)
        Unit
    }
    SideEffect { state.isOpen = isOpen }
    // Whoever opens it later should not find it open already, because it was so for the last jobs.
    LaunchedEffect(state.hasJobs) { if (!state.hasJobs && state.isOpen) change(false) }
    return state to change
}

/** What stands above the box keeps its distance from the tags, too. It grows and shrinks along with them. */
@Composable
internal fun RoomForTags(state: MessageBoxState) {
    Spacer(
        modifier =
            Modifier.layout { _, _ ->
                state.frame
                layout(0, (11 * softly(max(state.tag.part, state.stop.part), 0.0, 0.6)).dp.roundToPx()) {}
            },
    )
}

/**
 * What stands above the box goes up with the highest place of its edge. So the edge never lies over it, and nobody loses
 * sight of a picture or a recording.
 */
internal fun Modifier.ridesOn(state: MessageBoxState): Modifier =
    graphicsLayer {
        state.frame
        translationY = -(state.lift * state.heights.tag.at).toFloat()
    }

/** @param most how high the list may be, above a row that is so high. */
private class BoxLayout(
    private val state: MessageBoxState,
    private val reach: Reach,
    private val most: Density.(row: Int) -> Int,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val (behind, list, row, edge, tag) = measurables
        val box = row.single().measure(constraints)
        val side = BESIDE_LIST.roundToPx()
        val room = Constraints(maxHeight = most(box.height)).copy(maxWidth = max(0, box.width - 2 * side))
        val jobs = list.firstOrNull()?.measure(room.copy(minWidth = room.maxWidth))
        state.row = IntSize(box.width, box.height)
        state.lift = jobs?.height ?: 0
        val shield = behind.firstOrNull()?.measure(Constraints.fixed(box.width, state.lift))
        val line = edge.firstOrNull()?.measure(Constraints.fixed(box.width, box.height))

        // "Stop" always has all of its room, and the other tag has the rest.
        val beside = Reach.BESIDE.roundToPx()
        val (start, end) = TAG_AT.dp.roundToPx() to STOP_AT.dp.roundToPx()
        val stop = measurables[STOP].firstOrNull()?.measure(Constraints(maxWidth = box.width))
        val taken = if (stop == null) start else end + stop.width - 2 * beside + APART.roundToPx()
        val label = tag.firstOrNull()?.measure(Constraints(maxWidth = max(0, box.width - start - taken) + 2 * beside))
        return layout(box.width, box.height) {
            shield?.placeRelative(0, -state.lift)
            jobs?.placeRelative(side, -state.lift)
            box.placeRelative(0, 0)
            line?.placeRelative(0, 0)
            state.frame
            // Without any room it has no width.
            if (label != null && label.width > 0) {
                placeTag(label, start - beside, middle = start + state.tagWidth().dp.toPx() / 2)
            }
            stop?.let {
                val from = box.width - end
                placeTag(
                    it,
                    from + beside - it.width,
                    middle =
                        from - state.stop
                            .width()
                            .dp
                            .toPx() / 2,
                )
            }
        }
    }

    /** Puts a tag onto the edge. It rides on it with its middle, also while that is a slope. */
    private fun Placeable.PlacementScope.placeTag(
        tag: Placeable,
        x: Int,
        middle: Float,
    ) = tag.placeRelativeWithLayer(x, -tagMiddle(tag.height, reach)) {
        val part = state.heights.at(middle / density.toDouble(), state.size(density))
        translationY = -(state.lift * part).toFloat()
    }

    // Only the message row says how large all of it is. A list that scrolls could not say it beforehand.
    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = measurables[ROW].single().minIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = measurables[ROW].single().maxIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = measurables[ROW].single().minIntrinsicHeight(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = measurables[ROW].single().maxIntrinsicHeight(width)

    private companion object {
        const val ROW = 2
        const val STOP = 5
    }
}

/** Everything about the box for right now, in dp. */
private fun MessageBoxState.size(density: Float): BoxSize {
    val pixels = density.toDouble()
    val high = row.height / pixels
    // In a row with several lines the corners are rounder, as without a tag. In an open box they are the ones of one
    // line. The peak begins where the edge is straight, so nothing jumps when it begins to rise.
    val closed = high / 2
    val corner = closed + (min(closed, ONE_LINE / 2) - closed) * softly(heights.tag.at, 0.0, 0.3)
    return BoxSize(
        width = row.width / pixels,
        height = high,
        lift = lift / pixels,
        tagLeft = max(TAG_AT, corner),
        tagWidth = tagWidth(),
        above = corner,
        below = closed,
    )
}

/** The outline for right now, in pixels. */
private fun DrawScope.around(
    state: MessageBoxState,
    inset: Double,
    down: Double = 0.0,
): Path {
    state.frame
    return outline(state.heights, state.size(density), inset, down).toPath(density)
}

/** From right to left, everything is mirrored. */
private inline fun DrawScope.inReadingDirection(draw: DrawScope.() -> Unit) =
    if (layoutDirection == LayoutDirection.Rtl) scale(-1f, 1f) { draw() } else draw()

/** The shadow, and the ground on it. */
@Composable
private fun Modifier.ground(state: MessageBoxState): Modifier {
    if (!state.hasEdge) return this
    val colors = LocalNockerlColors.current
    val shadow = colors.shadowTint.copy(alpha = colors.shadowTint.alpha * NockerlShadowTintAlpha.level3)
    return drawBehind {
        inReadingDirection {
            drawPath(around(state, inset = 0.0, down = SHADOW), shadow)
            drawPath(around(state, inset = 0.0), colors.chromeSurface)
        }
    }
}

/** The line above the message row, and the cyan edge around everything. */
@Composable
private fun Modifier.edge(state: MessageBoxState): Modifier {
    val colors = LocalNockerlColors.current
    return drawBehind {
        inReadingDirection {
            state.frame
            hairline(colors.cardHairline, softly(state.heights.lowest, 0.01, 0.16).toFloat())
            val thick = NockerlFloatingBorderWidth.toPx()
            val edge = around(state, inset = NockerlFloatingBorderWidth.value / 2.0)
            drawPath(edge, colors.accentPrimary, style = Stroke(thick, join = StrokeJoin.Round))
        }
    }
}

private fun DrawScope.hairline(
    color: Color,
    alpha: Float,
) {
    val side = BESIDE_LIST.toPx()
    val high = EDGE.roundToPx().toFloat()
    drawRect(color, topLeft = Offset(side, 0f), size = Size(size.width - 2 * side, high), alpha = alpha)
}

/** Free beside the list. */
internal val BESIDE_LIST = 18.dp

/** Where the first tag begins, and how far before the end the last one ends. There the round button begins. */
private const val TAG_AT = 34.0
private const val STOP_AT = 70.0

/** Between two tags. */
private val APART = 8.dp

/** How high the message row is with one line of text. */
private const val ONE_LINE = 68.0

/** How far the shadow reaches, as at everything that floats. */
private const val SHADOW = 3.0

/** The list has room for one row at least, and for five and a half at most. The half one shows that there are more. */
private val LEAST = 54.dp
private val MOST = 252.dp
