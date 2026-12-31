package com.dizyx.nockerl.design.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

/** How much room there is on the page for the filter. */
@Stable
internal class FilterRoom(
    val layout: FilterLayout,
    /** How wide the card is, and how high the pill. */
    val card: Dp,
    val pill: Dp,
    /** What stays free below the pill, above what the system needs there. */
    val foot: Dp,
)

/**
 * The filter itself, as large as the page and above it: its shape, the card, what stands on the pill, and what hears a click
 * there. That stays where it is while the pill falls, so the keyboard can go there.
 *
 * @param room nobody knows it before the page has a size. Until then there is no card.
 */
@Composable
internal fun FilterStage(
    holds: FilterHolds,
    around: FilterAround,
    room: FilterRoom,
    count: Int,
    says: String,
    insets: WindowInsets,
    keyboard: WindowInsets,
    hasKeys: Boolean,
    modifier: Modifier = Modifier,
) {
    val (state, motion) = holds.state to holds.motion
    val colors = LocalNockerlColors.current
    Layout(
        contents =
            listOf(
                { Spacer(Modifier.drawBehind { drawFilter(motion.look(), colors) }) },
                {
                    if (state.isOpen || motion.isPressed || !motion.isClosed) {
                        FilterCard(
                            holds,
                            room.layout,
                            below = room.pill + if (room.layout == FilterLayout.PHONE) 8.dp else 10.dp,
                            hasKeys = hasKeys,
                            modifier =
                                Modifier
                                    .onPlaced { around.card = it }
                                    .onFocusChanged { holds.focus.isInCard = it.hasFocus }
                                    .then(rememberFilterHands(holds).onCard())
                                    .drawWithContent { staysInside(motion) },
                        )
                    }
                },
                { FilterSum(count, state) },
                { PillButton(holds, around, says) },
                { if (!state.value.isAll) ClearButton(holds, around) },
            ),
        modifier =
            modifier
                .clipToBounds()
                .semantics { isTraversalGroup = true }
                .onFocusChanged { holds.focus.isHere = it.hasFocus }
                .onKeyEvent { event ->
                    val typed = event.typed.takeIf { state.projects.isNotEmpty() }
                    when {
                        event.key == Key.Escape && state.isOpen -> {
                            if (event.type == KeyEventType.KeyDown) goBack(state)
                            true
                        }
                        typed != null -> {
                            holds.focus.find(typed)
                            true
                        }
                        else -> false
                    }
                },
        measurePolicy =
            remember(motion, state, room, insets, keyboard) { StageLayout(motion, state, room, insets, keyboard) },
    )
    FollowsFocus(state, holds.focus)
    val wanted = FilterWanted(state.isOpen, state.marked.pickOfKind, state.marked.pickOfWhose)
    SideEffect { motion.show(wanted) }
}

/** One step back: first out of the search, and then out of the card. */
internal fun goBack(state: FilterState) = if (state.isSearching) state.search(null) else state.open(false)

/** The pill for a click: it opens the card, and closes it. */
@Composable
private fun PillButton(
    holds: FilterHolds,
    around: FilterAround,
    says: String,
) {
    val state = holds.state
    val keys = remember { MutableInteractionSource() }
    val hands = rememberFilterHands(holds)
    Spacer(
        Modifier
            .onPlaced { around.pill = it }
            // While it has fallen, a finger there is for the page.
            .then(if (around.isAway) Modifier else hands.onPill())
            .onFocusChanged { if (it.isFocused) around.comesBack() }
            .focusRequester(holds.focus.pill)
            .onKeyEvent {
                val isIt = it.isEnter
                if (isIt && it.type == KeyEventType.KeyDown && it.nativeKeyEvent.repeatCount == 0) hands.toggle()
                isIt
            }.ringForKeys(keys, PILL_ROUND)
            .focusable(interactionSource = keys)
            .semantics {
                role = Role.Button
                contentDescription = says
                val toggles = {
                    hands.toggle()
                    true
                }
                onClick(action = toggles)
                if (state.isOpen) collapse(action = toggles) else expand(action = toggles)
            },
    )
}

/** The x on the pill, for a click. */
@Composable
private fun ClearButton(
    holds: FilterHolds,
    around: FilterAround,
) {
    val keys = remember { MutableInteractionSource() }
    val modes = LocalInputModeManager.current
    if (around.isAway) return Spacer(Modifier)
    Spacer(
        Modifier
            .ringForKeys(keys, FINGER_HIGH / 2)
            .lightUnderFinger(keys)
            .clickable(keys, null, role = Role.Button) {
                holds.state.clear()
                if (modes.inputMode == InputMode.Keyboard) holds.focus.pill.requestFocus()
            }.semantics { contentDescription = "Clear the filter" },
    )
}

/** Puts all of it where it belongs, and says how large it is. */
private class StageLayout(
    private val motion: FilterMotion,
    private val state: FilterState,
    private val room: FilterRoom,
    private val insets: WindowInsets,
    private val keyboard: WindowInsets,
) : MultiContentMeasurePolicy {
    /** The keyboard of the phone has lifted it. When it closes, it goes down together with that. */
    private var isLifted = false

    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val (wide, high) = constraints.maxWidth to constraints.maxHeight
        val (left, right) = insets.getLeft(this, layoutDirection) to insets.getRight(this, layoutDirection)
        val typing = keyboard.getBottom(this)
        isLifted = typing > 0 && (state.isOpen || isLifted)
        val foot = room.foot.roundToPx() + max(insets.getBottom(this), if (isLifted) typing else 0)
        val middle = left + (wide - left - right) / 2f

        val pillHigh = room.pill.roundToPx()
        val most = max(0, wide - left - right - 2 * BESIDE_PILL.roundToPx())
        val sum =
            measurables[2].single().measure(
                Constraints(maxWidth = most, minHeight = pillHigh, maxHeight = pillHigh),
            )
        val asPill = Constraints.fixed(sum.width, pillHigh)
        val (ground, button) = measurables[0].single().measure(asPill) to measurables[3].single().measure(asPill)
        val finger = FINGER_HIGH.roundToPx()
        val clear = measurables[4].firstOrNull()?.measure(Constraints.fixed(finger, finger))
        // The x stands in the middle of its room at the end of the pill, and a finger has a little more than that.
        val beforeEnd = (AFTER_FILTER_CROSS + FILTER_CROSS / 2).roundToPx() - finger / 2
        val isLtr = layoutDirection == LayoutDirection.Ltr
        motion.density = density
        motion.fits(sum.width / density.toDouble(), pillHigh / density.toDouble(), foot / density.toDouble())

        val free = max(0, high - foot - insets.getTop(this) - BESIDE_CARD.roundToPx())
        val cardWide = room.card.roundToPx()
        val card = measurables[1].firstOrNull()?.measure(Constraints(cardWide, cardWide, 0, max(free, pillHigh)))
        card?.let { motion.fitsCard(it.width / density.toDouble(), it.height / density.toDouble()) }

        return layout(wide, high) {
            val low = high - foot
            val x = (middle - sum.width / 2f).roundToInt()
            val falls: GraphicsLayerScope.() -> Unit = { falls(motion.look(), 0.5f) }
            ground.placeWithLayer(x, low - pillHigh, layerBlock = falls)
            if (card != null && (state.isOpen || motion.showsCard)) {
                val pivot = 1 - pillHigh / 2f / card.height
                card.placeWithLayer(
                    (middle - card.width / 2f).roundToInt(),
                    low - card.height,
                ) { falls(motion.look(), pivot) }
            }
            sum.placeWithLayer(x, low - pillHigh, layerBlock = falls)
            button.place(x, low - pillHigh)
            clear?.place(x + if (isLtr) sum.width - beforeEnd - finger else beforeEnd, low - (pillHigh + finger) / 2)
        }
    }

    // The page says how large it is, and the filter needs nothing beside it.
    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = 0

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = 0

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = 0

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = 0

    private fun GraphicsLayerScope.falls(
        look: FilterLook,
        pivot: Float,
    ) {
        translationY = look.fallen.dp.toPx()
        scaleX = look.size.toFloat()
        scaleY = scaleX
        transformOrigin = TransformOrigin(0.5f, pivot)
    }
}

/** Its shape in this moment, above the middle of its lower edge: a hard shadow, a ground, light on its triangles, and an edge. */
private fun DrawScope.drawFilter(
    look: FilterLook,
    colors: NockerlColors,
) = translate(size.width / 2, size.height) {
    val outline = look.path(density)
    val shadow = colors.shadowTint.copy(alpha = colors.shadowTint.alpha * NockerlShadowTintAlpha.level3)
    translate(top = Elevation.level3.toPx()) { drawPath(outline, shadow) }
    drawPath(outline, colors.chromeSurface)
    if (look.light > DARK) {
        // Beside its peak the outline is hollow, and a triangle would go beyond it there.
        clipPath(outline) {
            look.corners.triangles(look.radius).zip(FILTER_TRIANGLES) { its, triangle ->
                val (ink, most) = if (triangle.light > 0) Color.White to LIT else Color.Black to SHADED
                drawPath(its.toPath(density), ink, alpha = (abs(triangle.light) * look.light * most).toFloat())
            }
        }
    }
    drawPath(outline, colors.accentPrimary, style = Stroke(NockerlFloatingBorderWidth.toPx(), join = StrokeJoin.Miter))
}

/** Draws what is in the card. As long as the mountain grows, nothing is seen beside it. */
private fun ContentDrawScope.staysInside(motion: FilterMotion) {
    val look = motion.look()
    if (motion.isFull) return drawContent()
    translate(size.width / 2, size.height) {
        clipPath(look.path(density)) { translate(-size.width / 2, -size.height) { this@staysInside.drawContent() } }
    }
}

/** What stays free at each side of the pill, and above the card. */
private val BESIDE_PILL = 16.dp
private val BESIDE_CARD = 12.dp

/** It is round all the way. */
private val PILL_ROUND = 26.dp

/** The light on a triangle at most, and less than this nobody sees. */
private const val LIT = 0.13
private const val SHADED = 0.5
private const val DARK = 0.004
