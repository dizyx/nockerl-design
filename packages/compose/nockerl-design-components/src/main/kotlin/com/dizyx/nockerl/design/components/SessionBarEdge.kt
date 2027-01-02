package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.lerp
import androidx.compose.ui.unit.offset
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.receiveAsFlow
import kotlin.math.abs
import kotlin.math.roundToInt

/** How much room the name of the project takes in the pill, and how much one sees of it. */
internal class NameInEdge(
    val above: () -> Dp,
    val seen: Modifier,
)

/** The name fades while it stands somewhere else, and the pill gets a little lower. Its edge stays where it is. */
@Composable
internal fun rememberNameInEdge(
    title: String?,
    isAway: Boolean,
): NameInEdge {
    val isThere = title != null && !isAway
    val takes = tween<Float>(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard)
    val part = animateFloatAsState(if (isThere) 1f else 0f, takes, label = "name")
    return remember(part, isThere) {
        val said = if (isThere) Modifier else Modifier.clearAndSetSemantics {}
        NameInEdge(
            above = { lerp(BAR_INSIDE, BAR_AT_LABEL, part.value) - AROUND_CHIPS },
            seen = said.graphicsLayer { alpha = part.value },
        )
    }
}

/** A padding at the top that moves without anybody composing again. */
internal fun Modifier.below(room: () -> Dp): Modifier =
    layout { measurable, constraints ->
        val above = room().roundToPx()
        val what = measurable.measure(constraints.offset(vertical = -above))
        layout(what.width, above + what.height) { what.placeRelative(0, above) }
    }

/** A padding at the bottom in integer pixels that moves without recomposition or 1px rounding dips. */
internal fun Modifier.belowBottomPx(room: Density.() -> Int): Modifier =
    layout { measurable, constraints ->
        val below = room().coerceAtLeast(0)
        val what = measurable.measure(constraints.offset(vertical = -below))
        layout(what.width, what.height + below) { what.placeRelative(0, 0) }
    }

internal enum class BarEdge { UPPER, LOWER }

/** How wide the closed pill needs to be for its chips and its widest edge label, within [maxWidth]. */
internal fun pillWidthForEdge(
    chipsWidth: Int,
    labelWidth: Int,
    maxWidth: Int,
    shoulder: Int,
): Int {
    val forLabel = if (labelWidth > 0) labelWidth + 2 * shoulder else 0
    val wanted = maxOf(chipsWidth, forLabel)
    return if (maxWidth > 0 && maxWidth != Constraints.Infinity) minOf(maxWidth, wanted) else wanted
}

/**
 * Tracks the closed pill width needed by the widest visible edge label and eases smoothly when that label changes.
 * Never mutates Compose snapshot state during measurement; requests are sent over a conflated channel to [run].
 */
@Stable
internal class EdgeWidthState {
    /** Latest raw width needed for the widest visible label (`label + 2 * shoulder`), capped by the outer layout. */
    var targetForLabelPx: Int = 0

    /** Latest measured natural content width of the closed row + tools, recorded by [BarSurfaceLayout]. */
    var lastChipsW: Int = 0

    /** Latest actual drawn pill width, recorded by [BarLayout]. */
    var lastDrawnW: Int = 0
    var animationsOff: Boolean = false
    var wasPanel: Boolean = false

    private val anim = Animatable(0f)
    private val requests = Channel<Pair<Float, Float>>(Channel.CONFLATED)
    private var active by mutableStateOf(false)

    private var initialized = false
    private var lastForLabel = 0
    private var lastMost = 0
    private var waitingForAnim = false
    private var holdW = 0f

    suspend fun run() {
        requests.receiveAsFlow().collectLatest { (from, to) ->
            if (abs(to - from) <= 0.5f || animationsOff) {
                anim.snapTo(to)
                active = false
                waitingForAnim = false
                return@collectLatest
            }
            if (!active) anim.snapTo(from)
            active = true
            waitingForAnim = false
            anim.animateTo(to, tween(NockerlMotionDuration.slowMs, easing = NockerlMotionEasing.standard))
            active = false
        }
    }

    /** Resolves the minimum closed pill width in pixels to pass to [BarSurfaceLayout] for the current [forLabel] and [maxWidth]. */
    fun resolveMinWidth(
        forLabel: Int,
        maxWidth: Int,
        minWidth: Int = 0,
    ): Int {
        val bounded = maxWidth != Constraints.Infinity
        val clampedLabel = if (bounded) minOf(maxWidth, forLabel) else forLabel
        val targetMin = maxOf(minWidth, clampedLabel).let { if (bounded) it.coerceAtMost(maxWidth) else it }
        if (!bounded) return targetMin

        val resized = lastMost > 0 && lastMost != maxWidth
        if (!initialized || wasPanel || animationsOff || resized) {
            initialized = true
            wasPanel = false
            lastForLabel = clampedLabel
            lastMost = maxWidth
            if (active || waitingForAnim) {
                waitingForAnim = false
                requests.trySend(targetMin.toFloat() to targetMin.toFloat())
            }
            return targetMin
        }

        val floor = maxOf(lastChipsW, minWidth)
        val targetW = maxOf(floor, clampedLabel).coerceAtMost(maxWidth)

        if (clampedLabel != lastForLabel) {
            val fromW = if (active) anim.value else maxOf(lastDrawnW, floor).toFloat()
            lastForLabel = clampedLabel
            lastMost = maxWidth
            if (abs(targetW - fromW) > 0.5f) {
                if (!active) {
                    waitingForAnim = true
                    holdW = fromW
                }
                requests.trySend(fromW to targetW.toFloat())
                val shown = if (active) anim.value.roundToInt() else holdW.roundToInt()
                return maxOf(minWidth, shown).coerceAtMost(maxWidth)
            }
            return targetMin
        }

        val current =
            when {
                active -> anim.value.roundToInt()
                waitingForAnim -> holdW.roundToInt()
                else -> clampedLabel
            }
        return maxOf(minWidth, current).coerceAtMost(maxWidth)
    }
}

/** The pill, and in the middle of its upper and its lower edge a small label. */
internal class BarLayout(
    private val isNarrow: Boolean,
    private val isUpperAway: Boolean,
    private val edgeWidth: EdgeWidthState,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val most = if (isNarrow) constraints.maxWidth else minOf(constraints.maxWidth, BAR_WIDEST.roundToPx())
        val baseLeast =
            if (isNarrow && constraints.hasBoundedWidth) {
                most
            } else {
                constraints.minWidth.coerceAtMost(most)
            }
        // Labels may use all of the room and only truncate when wider than all of it.
        val free = Constraints(maxWidth = most)
        val (upper, lower) =
            BarEdge.entries.map { edge ->
                measurables.firstOrNull { it.layoutId == edge }?.measure(free)
            }
        val labelW = maxOf(if (isUpperAway) 0 else upper?.width ?: 0, lower?.width ?: 0)
        val shoulder = BAR_SHOULDER.roundToPx()
        val forLabel =
            if (labelW > 0) {
                pillWidthForEdge(chipsWidth = 0, labelWidth = labelW, maxWidth = most, shoulder = shoulder)
            } else {
                0
            }
        edgeWidth.targetForLabelPx = forLabel
        val least = if (isNarrow) baseLeast else edgeWidth.resolveMinWidth(forLabel, most, baseLeast)
        val pill = measurables.first().measure(Constraints(minWidth = least, maxWidth = most))
        if (!isNarrow && most != Constraints.Infinity) edgeWidth.lastDrawnW = pill.width
        val above = (upper?.height ?: 0) / 2
        val below = (lower?.height ?: 0) / 2
        return layout(pill.width, above + pill.height + below) {
            pill.placeRelative(0, above)
            upper?.placeRelative((pill.width - upper.width) / 2, 0)
            lower?.placeRelative((pill.width - lower.width) / 2, above + pill.height + below - lower.height)
        }
    }
}

/** A small label that lies on the edge of the pill, like the ones on the message box. */
@Composable
internal fun TagInEdge(
    edge: Color,
    onClick: (() -> Unit)?,
    modifier: Modifier,
    content: @Composable RowScope.() -> Unit,
) = Row(
    modifier =
        modifier
            .heightIn(min = 22.dp)
            .clip(NockerlPillShape)
            .background(LocalNockerlColors.current.chromeSurface)
            .border(NockerlFloatingBorderWidth, edge, NockerlPillShape)
            .then(if (onClick == null) Modifier else Modifier.clickable(role = Role.Button, onClick = onClick))
            .padding(horizontal = FROM_EDGE, vertical = 2.dp),
    horizontalArrangement = Arrangement.spacedBy(6.dp),
    verticalAlignment = Alignment.CenterVertically,
    content = content,
)

@Composable
internal fun WordsInTag(
    words: AnnotatedString,
    ink: Color,
) = Text(words, color = ink, style = TagStyle, maxLines = 1, overflow = TextOverflow.Ellipsis)

/** The model and the account of the open session. When the budget runs low, the edge says it, and how much is left. */
@Composable
internal fun RunsOnInEdge(
    runsOn: NockerlRunsOn,
    onClick: (() -> Unit)?,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val tone =
        when {
            runsOn.isEmpty -> colors.statusError
            runsOn.isLow -> colors.statusWarning
            else -> null
        }
    TagInEdge(tone ?: colors.accentPrimary, onClick, modifier) {
        val size = 14.dp.grownWith(12.sp)
        runsOn.icon?.let { Icon(it, null, Modifier.size(size), tint = tone ?: colors.onChromeMuted) }
        val words =
            buildAnnotatedString {
                append(listOfNotNull(runsOn.model, runsOn.account).joinToString(" · "))
                runsOn.warning?.let {
                    append(" · ")
                    withStyle(SpanStyle(color = colors.onChrome)) { append(it) }
                }
            }
        WordsInTag(words, colors.onChromeMuted)
    }
}

/**
 * How much room the whole thing takes from its upper end to its lower one, with the name in its edge. Whatever begins below
 * it has to know that before it is there. While the name stands somewhere else, the pill is a little less high, and nothing
 * below it moves because of that.
 */
@Composable
internal fun sessionBarHeight(runsOn: NockerlRunsOn?): Dp =
    with(LocalDensity.current) {
        // The words of both are 12 high, and with larger letters their lines grow as much as those do.
        val letters = 12.sp.toDp()
        val (tag, chip) = letters * 1.5f + 4.dp to letters * 4 / 3 + 24.dp
        tag / 2 + BAR_AT_LABEL + chip + if (runsOn != null) BAR_AT_LABEL + tag / 2 else BAR_INSIDE
    }

/** The pill never gets wider when closed, so that one sees all of it at once. */
internal val BAR_WIDEST = 680.dp

/** So much is free around the sessions, with the edge that lies in it, and more where a label hangs into the pill. */
internal val BAR_INSIDE = Space.space2 + NockerlFloatingBorderWidth
internal val BAR_AT_LABEL = 14.dp + NockerlFloatingBorderWidth

/** Space left on each side of the widest edge label so it ends about where the straight part of the edge ends. */
internal val BAR_SHOULDER = 35.dp
