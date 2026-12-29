package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.TweenSpec
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.LocalMinimumInteractiveComponentSize
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.takeOrElse
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow

/**
 * A **switch:** turns one setting on or off, and it works at once. In a form that somebody saves at the end, take a
 * [NockerlCheckbox].
 *
 * With a [label] it is a whole row: the words at the start, the switch at the end, and a tap anywhere on it counts. A
 * screen reader reads all of it in one go and says whether it is on.
 *
 * **A finger can hit at least 48dp,** so a switch is 48dp high, also where it looks smaller. Only one without
 * [onCheckedChange] is as small as it looks.
 *
 * @param checked whether it is on.
 * @param onCheckedChange called with what it should be after a tap. `null` for a switch that only shows something,
 *   because the row around it is what somebody taps.
 * @param modifier outer modifier.
 * @param label the words of the setting.
 * @param description a smaller line below the [label].
 * @param contentDescription what the setting is, for a screen reader, when there is no [label].
 * @param size how large the switch is.
 * @param enabled when `false`, it is pale and nobody can change it.
 * @param loading the app is still at it. Its thumb shows that, and nobody can change it meanwhile.
 */
@Composable
fun NockerlSwitch(
    checked: Boolean,
    onCheckedChange: ((Boolean) -> Unit)?,
    modifier: Modifier = Modifier,
    label: String? = null,
    description: String? = null,
    contentDescription: String? = null,
    size: NockerlSwitchSize = NockerlSwitchSize.MD,
    enabled: Boolean = true,
    loading: Boolean = false,
) {
    val source = remember { MutableInteractionSource() }
    val look = SwitchLook(checked, size, enabled, loading)
    val tappable =
        if (onCheckedChange == null) {
            Modifier
        } else {
            Modifier
                .toggleable(
                    value = checked,
                    interactionSource = source,
                    // The thumb shows where the finger is.
                    indication = null,
                    enabled = look.isLive,
                    role = Role.Switch,
                    onValueChange = onCheckedChange,
                ).heightIn(min = LocalMinimumInteractiveComponentSize.current.takeOrElse { 0.dp })
        }
    val name = contentDescription
    val all = modifier.then(if (name != null) Modifier.semantics { this.contentDescription = name } else Modifier)

    if (label == null) {
        Box(modifier = all.then(tappable), contentAlignment = Alignment.Center) { Track(look, source) }
        return
    }
    Row(
        modifier = all.fillMaxWidth().then(tappable),
        horizontalArrangement = Arrangement.spacedBy(Space.space4),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Space.space05)) {
            val colors = LocalNockerlColors.current
            Text(
                text = label,
                style = MaterialTheme.typography.bodyMedium.withFullLines(),
                fontWeight = NockerlLabelWeight,
                color = if (enabled) colors.onCard else colors.onCardMuted,
            )
            if (description != null) {
                Text(
                    text = description,
                    style = MaterialTheme.typography.bodySmall.withFullLines(),
                    color = colors.onCardMuted,
                )
            }
        }
        Track(look, source)
    }
}

/** How large a [NockerlSwitch] is. */
enum class NockerlSwitchSize(
    internal val width: Dp,
    internal val height: Dp,
    internal val thumb: Dp,
) {
    /** 36dp by 22dp, for a dense row. */
    SM(36.dp, 22.dp, 16.dp),

    /** 44dp by 26dp. */
    MD(44.dp, 26.dp, 20.dp),
}

/** What decides how the switch looks. */
private data class SwitchLook(
    val isOn: Boolean,
    val size: NockerlSwitchSize,
    val isEnabled: Boolean,
    val isLoading: Boolean,
) {
    /** Whether somebody can change it. */
    val isLive: Boolean get() = isEnabled && !isLoading
}

/** The switch itself: an empty track, the cyan one that comes over it, and the thumb. */
@Composable
private fun Track(
    look: SwitchLook,
    source: InteractionSource,
) {
    val colors = LocalNockerlColors.current
    val size = look.size
    val on = goingTo(if (look.isOn) 1f else 0f, MOVE)
    val cyan = goingTo(if (look.isOn) 1f else 0f, FADE)
    val gradient = Brush.verticalGradient(listOf(colors.accentPrimaryHi, colors.accentPrimary))
    Box(
        modifier =
            Modifier
                .size(size.width, size.height)
                .ringForKeys(source, corner = size.height / 2)
                .alpha(if (look.isEnabled || look.isOn) 1f else PALE),
        contentAlignment = Alignment.CenterStart,
    ) {
        // Below the cyan the edge and the shadow of the empty track are gone.
        Spacer(modifier = Modifier.matchParentSize().background(colors.cardSurface3, NockerlPillShape))
        Spacer(modifier = Modifier.matchParentSize().graphicsLayer { alpha = 1f - cyan.value }.sunkenWell())
        Spacer(
            modifier =
                Modifier
                    .matchParentSize()
                    .graphicsLayer { alpha = cyan.value * if (look.isEnabled) 1f else HALF }
                    .background(gradient, NockerlPillShape)
                    .litFromAbove(),
        )
        Thumb(look, source, on)
    }
}

/** The thumb. It gets a little wider under a finger, and then it goes to the other side. */
@Composable
private fun Thumb(
    look: SwitchLook,
    source: InteractionSource,
    on: State<Float>,
) {
    val size = look.size
    val isPressed by source.collectIsPressedAsState()
    val wider by goingTo(if (isPressed && look.isLive) 1f else 0f, MOVE)
    val way = size.width - size.thumb - GAP * 2
    Box(
        modifier =
            Modifier
                // At its end the thumb gets wider toward the middle.
                .offset { IntOffset((GAP + (way - WIDER * wider) * on.value).roundToPx(), 0) }
                .size(size.thumb + WIDER * wider, size.thumb)
                .lightUnderFinger(source)
                .then(
                    if (look.isLive) {
                        Modifier.nockerlHardShadow(
                            NockerlElevation.Level1,
                            NockerlPillShape,
                        )
                    } else {
                        Modifier
                    },
                ).background(LocalNockerlColors.current.cardSurface1, NockerlPillShape)
                .then(if (look.isLive) Modifier.litFromAbove() else Modifier),
        contentAlignment = Alignment.Center,
    ) {
        if (look.isLoading) StillAtIt(size.thumb - GAP_OF_RING * 2)
    }
}

/** The small ring in the thumb while the app is still at it. */
@Composable
private fun StillAtIt(diameter: Dp) {
    val colors = LocalNockerlColors.current
    Spacer(
        modifier =
            Modifier.size(diameter).turning(TURN_MS).drawBehind {
                val line = EDGE.toPx()
                val radius = (size.minDimension - line) / 2
                drawCircle(colors.cardSurface3, radius, style = Stroke(line))
                drawArc(
                    color = colors.accentPrimary,
                    startAngle = 225f,
                    sweepAngle = 90f,
                    useCenter = false,
                    topLeft = center - Offset(radius, radius),
                    size = Size(2 * radius, 2 * radius),
                    style = Stroke(line),
                )
            },
    )
}

@Composable
private fun goingTo(
    value: Float,
    how: TweenSpec<Float>,
): State<Float> = animateFloatAsState(value, how, label = "nockerlSwitch")

/** Between the thumb and the edge of the track. */
private val GAP = 3.dp

/** Between the thumb and the ring in it. */
private val GAP_OF_RING = 4.dp

/** So much wider is the thumb under a finger. */
private val WIDER = 4.dp

/** How much is left of a switch that is off and that nobody can change, and of the cyan of one that is on. */
private const val PALE = 0.55f
private const val HALF = 0.5f

/** The times of the web. */
private val MOVE = tween<Float>(durationMillis = 180, easing = NockerlMotionEasing.standard)
private val FADE = tween<Float>(durationMillis = 160, easing = CubicBezierEasing(0.25f, 0.1f, 0.25f, 1f))
private const val TURN_MS = 700
