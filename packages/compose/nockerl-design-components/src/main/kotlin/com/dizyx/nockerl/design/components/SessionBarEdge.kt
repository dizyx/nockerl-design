package com.dizyx.nockerl.design.components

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
import androidx.compose.runtime.remember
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

/** The pill, and in the middle of its upper and its lower edge a small label. */
internal class BarLayout(
    private val isNarrow: Boolean,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val most = if (isNarrow) constraints.maxWidth else minOf(constraints.maxWidth, BAR_WIDEST.roundToPx())
        val least = if (isNarrow && constraints.hasBoundedWidth) most else 0
        val pill = measurables.first().measure(Constraints(minWidth = least, maxWidth = most))
        // Around a single short session the pill is narrower than these words. Then they reach out of it at both ends.
        val free = Constraints(maxWidth = most.without(2 * BAR_SHOULDER.roundToPx()))
        val (upper, lower) =
            BarEdge.entries.map { edge ->
                measurables.firstOrNull { it.layoutId == edge }?.measure(free)
            }
        val above = (upper?.height ?: 0) / 2
        val below = (lower?.height ?: 0) / 2
        return layout(pill.width, above + pill.height + below) {
            pill.placeRelative(0, above)
            upper?.placeRelative((pill.width - upper.width) / 2, 0)
            lower?.placeRelative((pill.width - lower.width) / 2, above + pill.height + below - lower.height)
        }
    }
}

internal val NARROW_BAR = BarLayout(isNarrow = true)
internal val WIDE_BAR = BarLayout(isNarrow = false)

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

/** So much of the edge is round at each end. A label in a pill of full width stays on the straight part between them. */
internal val BAR_SHOULDER = 34.dp
