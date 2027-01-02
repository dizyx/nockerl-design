package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.roundToInt
import kotlin.math.sign

/**
 * The standardized **segmented control**, the same on every platform: equal segments
 * inside a thin neutral line on the shared control radius, the track. ONE thin cyan
 * outline marks the chosen segment, and it **slides** to the next one: its OFFSET
 * animates, its color never does.
 *
 * Which segment is chosen is a state, so it reads by outline and never by fill.
 * The outline has the weight and the strength of every chosen
 * edge: [NockerlBorder.widthSelection] at [NockerlBorderOpacity.selection]. The track
 * has no fill either, so the words stand on whatever is behind the control.
 *
 * The chosen label is `accentPrimary` at medium weight, the others are muted canvas
 * ink, and they cross-fade. The outline's radius is the control radius less 2, as the
 * browser's outline has it.
 *
 * A screen reader says which one is chosen and how many there are, and the keyboard reaches each of them.
 *
 * @param T the option type (typically an enum).
 * @param options the segments, in order.
 * @param selected the currently-active option.
 * @param onSelect invoked with the tapped option.
 * @param label maps an option to its display string.
 * @param modifier outer modifier (pass `Modifier.fillMaxWidth()` for a full-width control).
 * @param enabled when `false`, the whole control is dimmed and non-interactive.
 * @param segmentIcon optional per-segment leading glyph (rendered beside the label
 *   at the size tier's icon size); `null` (default) = labels only.
 * @param segmentEnabled per-segment enablement: a disabled segment dims and
 *   ignores taps while the rest stay live; default = all enabled.
 * @param size the density tier: [NockerlSegmentedSize.MD] (default) or the dense
 *   [NockerlSegmentedSize.SM] for tight settings rows.
 * @param segmentSign a sign in colors of its own before the words, like a [NockerlLogo] of 13 dp, for an option
 *   without a [segmentIcon]. An `Icon` in it takes the color of the words.
 */
@Composable
fun <T> NockerlSegmented(
    options: List<T>,
    selected: T,
    onSelect: (T) -> Unit,
    label: (T) -> String,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    segmentIcon: ((T) -> ImageVector?)? = null,
    segmentEnabled: (T) -> Boolean = { true },
    size: NockerlSegmentedSize = NockerlSegmentedSize.MD,
    segmentSign: (@Composable (T) -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    val alpha = if (enabled) 1f else DISABLED_ALPHA
    val trackColor = colors.divider.copy(alpha = colors.divider.alpha * alpha)
    val edgeColor = colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection * alpha)
    // The ONE outline: its position animates (interpolatable transform);
    // its color never tweens. Only what draws it reads this.
    val at =
        animateFloatAsState(
            targetValue = options.indexOf(selected).coerceAtLeast(0).toFloat(),
            animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
            label = "nockerlSegmentedSlide",
        )
    Layout(
        contents =
            listOf {
                for (option in options) {
                    val isLive = enabled && segmentEnabled(option)
                    Segment(
                        words = label(option),
                        icon = segmentIcon?.invoke(option),
                        sign = segmentSign?.let { sign -> { sign(option) } },
                        isChosen = option == selected,
                        isLive = isLive,
                        // A disabled SEGMENT dims below the control's own alpha.
                        alpha = if (isLive) alpha else alpha * DISABLED_ALPHA,
                        size = size,
                        onClick = { onSelect(option) },
                    )
                }
            },
        modifier =
            modifier
                .border(TRACK_LINE, trackColor, NockerlControlShape)
                .padding(SEGMENT_TRACK_INSET)
                .selectableGroup()
                .edgeAt(at, options.size, edgeColor),
        measurePolicy = EquallyWide,
    )
}

@Composable
private fun Segment(
    words: String,
    icon: ImageVector?,
    sign: (@Composable () -> Unit)?,
    isChosen: Boolean,
    isLive: Boolean,
    alpha: Float,
    size: NockerlSegmentedSize,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    // Labels CROSS-FADE color as the outline slides to them.
    val labelColor by animateColorAsState(
        targetValue = if (isChosen) colors.accentPrimary else colors.onCanvasMuted,
        animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
        label = "nockerlSegmentedLabel",
    )
    val ink = labelColor.copy(alpha = labelColor.alpha * alpha)
    Row(
        modifier =
            Modifier
                .ringForKeys(source, corner = SEGMENT_INNER_RADIUS)
                .clip(nockerlRoundedShape(SEGMENT_INNER_RADIUS))
                .selectable(
                    selected = isChosen,
                    interactionSource = source,
                    indication = LocalIndication.current,
                    enabled = isLive,
                    role = Role.RadioButton,
                    onClick = onClick,
                ).padding(vertical = size.verticalPadding),
        horizontalArrangement = Arrangement.Center,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icon != null) {
            Icon(
                imageVector = icon,
                contentDescription = null, // the label carries the name
                tint = ink,
                modifier = Modifier.size(size.iconSize),
            )
            Spacer(modifier = Modifier.width(BESIDE_WORDS))
        } else if (sign != null) {
            CompositionLocalProvider(LocalContentColor provides labelColor) {
                Layout(contents = listOf(sign), modifier = Modifier.alpha(alpha), measurePolicy = SignAndRoom)
            }
        }
        Text(text = words, style = size.textStyle().withFullLines(), fontWeight = NockerlLabelWeight, color = ink)
    }
}

/** The outline of the chosen segment, [at] so many segments from the start. It is as thick as a border of Compose. */
private fun Modifier.edgeAt(
    at: State<Float>,
    segments: Int,
    color: Color,
): Modifier =
    drawBehind {
        if (segments == 0) return@drawBehind
        val wide = size.width / segments
        val thick = ceil(NockerlBorder.widthSelection.toPx())
        val from = (if (layoutDirection == LayoutDirection.Ltr) at.value else segments - 1 - at.value) * wide
        translate(left = from.roundToInt().toFloat()) {
            drawRoundRect(
                color = color,
                topLeft = Offset(thick / 2, thick / 2),
                size = Size(wide.roundToInt() - thick, size.height - thick),
                cornerRadius = CornerRadius(SEGMENT_INNER_RADIUS.toPx() - thick / 2),
                style = Stroke(thick),
            )
        }
    }

/**
 * All segments are as wide and as high as each other. They fill the room, and when there is no end to it, each is as wide
 * as the widest one wants to be. This knows beforehand how high it will be, so a row can be as high as what is in it.
 */
private object EquallyWide : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val segments = parts.single()
        if (segments.isEmpty()) return IntSize.Zero
        val all = if (width == Constraints.Infinity) segments.maxOf { it.wanted } * segments.size else width
        // What cannot be divided goes to the first ones, a pixel for each.
        val each = (all / segments.size.toFloat()).roundToInt()
        val left = all - each * segments.size
        val widths = segments.indices.map { each + if (it < abs(left)) left.sign else 0 }
        val high = segments.zip(widths).maxOf { (segment, wide) -> segment.heightIn(wide) }
        var x = 0
        for ((segment, wide) in segments.zip(widths)) {
            segment.fill(IntSize(wide, high)).at(x, 0)
            x += wide
        }
        return IntSize(all, high)
    }
}

/** A sign, and the room between it and the words. An option without a sign has neither. */
private object SignAndRoom : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val sign = parts.single().singleOrNull() ?: return IntSize.Zero
        sign.fit(width).at(0, 0)
        return IntSize(sign.width + BESIDE_WORDS.roundToPx(), sign.height)
    }
}

private val BESIDE_WORDS = 8.dp

/** The track: a hairline around all segments. */
private val TRACK_LINE = 1.dp

/** Track inset: the 1dp line of the track, and 2dp of air between it and the outline, as the browser has them. */
private val SEGMENT_TRACK_INSET = 3.dp

/** Indicator corner radius: the control radius less 2, as the browser's outline has it. */
private val SEGMENT_INNER_RADIUS = 10.dp

/**
 * The segmented density tiers: default vs dense settings rows. Both are as high as the browser's switch:
 * 38 for [MD] and 28 for [SM], with the track around them.
 */
enum class NockerlSegmentedSize(
    internal val verticalPadding: Dp,
    internal val iconSize: Dp,
) {
    /** Dense: tight settings rows (letters of 12 on a line of 16, 3dp above and below them). */
    SM(verticalPadding = 3.dp, iconSize = 15.dp),

    /** Default (letters of 14 on a line of 20, 6dp above and below them). */
    MD(verticalPadding = 6.dp, iconSize = 17.dp),
    ;

    @Composable
    internal fun textStyle() =
        when (this) {
            SM -> MaterialTheme.typography.labelMedium
            MD -> MaterialTheme.typography.labelLarge
        }
}
