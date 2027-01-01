package com.dizyx.nockerl.design.components

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.ime
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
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
import kotlin.math.roundToInt

/**
 * The message row, and around it the box that opens. It is always only as high as the row: what stands above that is
 * drawn there, over the chat. So nothing moves when it opens, but nothing around it may cut it off either.
 *
 * As long as nothing stands on its line, it draws nothing, and the row looks after itself.
 *
 * @param onOpenChange called with what somebody wants to see, or with `null` to close the box.
 * @param row the message row. It gets whether the box draws its ground, its edge and its shadow.
 */
@Composable
internal fun MessageBox(
    state: MessageBoxState,
    onOpenChange: (BoxContent?) -> Unit,
    row: @Composable (isBare: Boolean) -> Unit,
) {
    val window = LocalWindowInfo.current
    val keyboard = WindowInsets.ime
    val isOpen = state.isOpen
    val tap =
        remember(state, onOpenChange) {
            { content: BoxContent ->
                // A tag that is just going opens nothing any more.
                if (state.tagOf(content).isWanted) onOpenChange(content.takeUnless(state::isOpenFor))
            }
        }
    OnSolid {
        Layout(
            contents =
                listOf(
                    // Behind what is in the box, so that a finger beside it does not reach the chat.
                    { if (isOpen) Spacer(Modifier.pointerInput(Unit) {}) },
                    { if (state.shows(BoxContent.QUESTION)) QuestionInBox(state) },
                    { if (state.shows(BoxContent.PLAN)) PlanRows(state) },
                    { if (state.shows(BoxContent.NOTICE)) NoticeInBox(state) },
                    { if (state.shows(BoxContent.JOBS)) JobRows(state) },
                    { row(state.hasEdge) },
                    { if (state.hasEdge) Spacer(Modifier.edge(state)) },
                    { if (state.question.exists) QuestionTag(state) { tap(BoxContent.QUESTION) } },
                    { if (state.plan.exists) PlanTag(state) { tap(BoxContent.PLAN) } },
                    { if (state.running.exists) RunningTag(state) { tap(BoxContent.JOBS) } },
                    { if (state.notice.exists) NoticeTag(state) { tap(BoxContent.NOTICE) } },
                    { if (state.stop.exists) StopTag(state) },
                ),
            modifier =
                Modifier
                    .fillMaxWidth()
                    .semantics { isTraversalGroup = true }
                    .onKeyEvent {
                        val closes = isOpen && it.key == Key.Escape
                        if (closes && it.type == KeyEventType.KeyDown) onOpenChange(null)
                        closes
                    }.ground(state),
            measurePolicy =
                remember(state, window, keyboard, isOpen) {
                    // As much of the window as one sees.
                    BoxLayout(state, Reach.of(isOpen)) { window.containerSize.height - keyboard.getBottom(this) }
                },
        )
    }
    LaunchedEffect(state) { state.live() }
    GoesBack(isOpen) { onOpenChange(null) }
}

/** "Back" closes something, as Escape does. In a preview there is no activity that could say it. */
@Composable
internal fun GoesBack(
    isOpen: Boolean,
    onClose: () -> Unit,
) {
    if (LocalOnBackPressedDispatcherOwner.current != null) BackHandler(isOpen, onClose)
}

/** What stands above the box keeps its distance from the tags, too. It grows and shrinks along with them. */
@Composable
internal fun RoomForTags(state: MessageBoxState) {
    Spacer(
        modifier =
            Modifier.layout { _, _ ->
                state.frame
                layout(0, (11 * softly(state.tagsPart, 0.0, 0.6)).dp.roundToPx()) {}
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
        translationY = -state.highest
    }

/** @param window how high the window is, without the keyboard. */
private class BoxLayout(
    private val state: MessageBoxState,
    private val reach: Reach,
    private val window: Density.() -> Int,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val parts = measurables.map { it.firstOrNull() }
        val box = parts[ROW]!!.measure(constraints)
        // The box is never higher than half of the window, and with a question than two thirds of it.
        val half = (window() / 2 - box.height).coerceIn(LEAST.roundToPx(), MOST.roundToPx())
        val forPlan = (window() / 2 - box.height).coerceIn(LEAST_FOR_PLAN.roundToPx(), MOST_FOR_PLAN.roundToPx())
        val forQuestion = (window() * 2 / 3 - box.height).coerceAtLeast(LEAST_FOR_QUESTION.roundToPx())
        val contents =
            BoxContent.entries.associateWith { content ->
                val most =
                    when (content) {
                        BoxContent.QUESTION -> forQuestion
                        BoxContent.PLAN -> forPlan
                        else -> half
                    }
                parts[FIRST_CONTENT + content.ordinal]?.measure(Constraints(box.width, box.width, maxHeight = most))
            }
        val lift = heightOf(contents)
        state.measured(IntSize(box.width, box.height), lift, mostForJobs = half, mostForPlan = forPlan, density)

        val shield = parts[BEHIND]?.measure(Constraints.fixed(box.width, lift))
        val line = parts[EDGE_OF_BOX]?.measure(Constraints.fixed(box.width, box.height))
        val tags = measureTags(parts.drop(FIRST_TAG), box.width)
        return layout(box.width, box.height) {
            shield?.placeRelative(0, -lift)
            for ((content, placed) in contents) placed?.let { placeContent(it, content, lift) }
            box.placeRelative(0, 0)
            line?.placeRelative(0, 0)
            state.frame
            for ((tag, placed) in tags) placeTag(tag, placed)
        }
    }

    /** How high it is above the row. While one content takes the place of the other, it goes from height to height. */
    private fun heightOf(contents: Map<BoxContent, Placeable?>): Int {
        state.contentFrame
        val now = contents[state.content]?.height ?: 0
        val before = contents[state.before]?.height ?: now
        return (before + (now - before) * state.part(state.content)).roundToInt()
    }

    /**
     * It begins at the edge, and nobody sees anything of it below the upper end of the message row. When something else
     * takes its place, it is gone before that comes.
     */
    private fun Placeable.PlacementScope.placeContent(
        placed: Placeable,
        content: BoxContent,
        lift: Int,
    ) = placed.placeRelativeWithLayer(0, -lift) {
        clip = true
        shape = Upper(lift)
        alpha = softly(state.part(content), 0.5, 1.0).toFloat()
    }

    /**
     * Allocates horizontal room across the tags on the line. Without a plan, keeps the existing greedy order so no
     * existing layout shifts. With a plan, running yields first, then the longest truncatable tag (question or notice),
     * then notice sign-only, plan sign-only, question sign-only, and at last Stop sign-only.
     */
    private fun MeasureScope.measureTags(
        parts: List<Measurable?>,
        wide: Int,
    ): List<Pair<TagState<*>, Placeable>> {
        val (question, plan, running, notice, stop) = parts
        val beside = 2 * Reach.BESIDE.roundToPx()
        val gap = APART.dp.roundToPx()
        val totalRoom = (wide - (TAG_AT + if (stop == null) TAG_AT else STOP_AT).dp.roundToPx()).coerceAtLeast(0)

        if (plan == null) {
            var room = totalRoom + beside

            fun take(tag: Measurable?): Placeable? {
                val placed = tag?.measure(Constraints(maxWidth = room.coerceAtLeast(0))) ?: return null
                room -= placed.width - beside + gap
                return placed
            }
            val stops = take(stop)
            val asks = take(question)
            val tags =
                listOf(
                    state.question to asks,
                    state.running to running?.measure(Constraints(maxWidth = room.coerceAtLeast(0))),
                    state.notice to notice?.measure(Constraints(maxWidth = room.coerceAtLeast(0))),
                    state.stop to stops,
                )
            // One without room is not there, neither for a finger nor for a screen reader.
            return tags.mapNotNull { (tag, placed) -> placed?.takeIf { tag.isSeen }?.let { tag to it } }
        }

        val kept =
            listOfNotNull(
                question?.let { TagSlot(state.question, it, canCut = true, beside) },
                TagSlot(state.plan, plan, canCut = false, beside),
                notice?.let { TagSlot(state.notice, it, canCut = true, beside) },
                stop?.let { TagSlot(state.stop, it, canCut = false, beside) },
            )
        val stay = kept.filter { it.tag.isWanted }
        val budget = stay.associateWith { it.natural }.toMutableMap()
        val shrunk = mutableSetOf<TagSlot>()

        fun overflow(): Int = budget.values.sum() + max(0, stay.size - 1) * gap - totalRoom
        while (overflow() > 0) {
            val left = stay.filter { it !in shrunk }
            if (left.isEmpty()) break
            val over = overflow()
            val longest = left.maxBy { budget[it]!! }
            val next = budget[longest]!! - over
            val leastWithWords = longest.minimum + 6.dp.roundToPx() + LEAST_TAG_WORDS.roundToPx()
            if (longest.canCut && next >= leastWithWords) {
                budget[longest] = next
                shrunk += longest
            } else {
                val cut =
                    left.firstOrNull { it.tag === state.notice }
                        ?: left.firstOrNull { it.tag === state.plan }
                        ?: left.firstOrNull { it.tag !== state.stop }
                        ?: longest
                budget[cut] = cut.minimum
                shrunk += cut
            }
        }
        val placedKept =
            kept.associate { slot ->
                val maxVisual = budget[slot] ?: slot.natural
                slot.tag to slot.measurable.measure(Constraints(maxWidth = (maxVisual + beside).coerceAtLeast(0)))
            }
        val used = stay.sumOf { placedKept[it.tag]!!.width - beside } + stay.size * gap
        val roomForRunning = (totalRoom - used).coerceAtLeast(0)
        val placedRunning = running?.measure(Constraints(maxWidth = roomForRunning + beside))
        val tags =
            listOf(
                state.question to placedKept[state.question],
                state.plan to placedKept[state.plan],
                state.running to placedRunning,
                state.notice to placedKept[state.notice],
                state.stop to placedKept[state.stop],
            )
        return tags.mapNotNull { (tag, placed) -> placed?.takeIf { tag.isSeen }?.let { tag to it } }
    }

    /** Puts a tag onto the edge. It rides on it with its middle, also while that is a slope. */
    private fun Placeable.PlacementScope.placeTag(
        tag: TagState<*>,
        placed: Placeable,
    ) {
        val (from, wide) = state.startOf(tag) to state.widthOf(tag)
        val beside = Reach.BESIDE.roundToPx()
        val isAtEnd = tag === state.stop
        val x = if (isAtEnd) (from + wide).dp.roundToPx() + beside - placed.width else from.dp.roundToPx() - beside
        placed.placeRelativeWithLayer(x, -tagMiddle(placed.height, reach)) {
            translationY = -state.rise(from + wide / 2)
        }
    }

    // Only the message row says how large all of it is. What scrolls could not say it beforehand.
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

    /** The places in the list of contents. What the box can open for stands there in the order of [BoxContent]. */
    private companion object {
        const val BEHIND = 0
        const val FIRST_CONTENT = 1
        val ROW = FIRST_CONTENT + BoxContent.entries.size
        val EDGE_OF_BOX = ROW + 1
        val FIRST_TAG = EDGE_OF_BOX + 1
    }
}

/** One non-running tag competing for room on the line alongside a plan. */
private class TagSlot(
    val tag: TagState<*>,
    val measurable: Measurable,
    val canCut: Boolean,
    beside: Int,
) {
    val natural: Int = (measurable.maxIntrinsicWidth(Constraints.Infinity) - beside).coerceAtLeast(0)
    val minimum: Int = (measurable.minIntrinsicWidth(Constraints.Infinity) - beside).coerceAtLeast(0)
}

/** Only the uppermost piece of something, so high. */
private class Upper(
    private val high: Int,
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline = Outline.Rectangle(Rect(0f, 0f, size.width, high.toFloat()))
}

/** The outline for right now, in pixels. */
private fun DrawScope.around(
    state: MessageBoxState,
    inset: Double,
    down: Double = 0.0,
): Path {
    state.frame
    return outline(state.heights, state.size(), inset, down).toPath(density)
}

/** From right to left, everything is mirrored. */
internal inline fun DrawScope.inReadingDirection(draw: DrawScope.() -> Unit) =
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

/** How far the shadow reaches, as at everything that floats. */
private const val SHADOW = 3.0

/** The list has room for one row at least, and for five and a half at most. The half one shows that there are more. */
private val LEAST = 54.dp
private val MOST = 252.dp

/** The same for the plan list, where each row is 48 high for a finger: 10 + 48 and 10 + 5.5 * 48. */
private val LEAST_FOR_PLAN = 58.dp
private val MOST_FOR_PLAN = 274.dp

/** So much a question has at least, also above the keyboard of a small phone: its title, two lines and the answers. */
private val LEAST_FOR_QUESTION = 160.dp
