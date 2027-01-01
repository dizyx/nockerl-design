package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.DragInteraction
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.interaction.collectIsDraggedAsState
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isShiftPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlMono
import kotlinx.coroutines.launch
import java.math.BigDecimal
import java.math.RoundingMode
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * **Sets a value between two others,** where one sees at once what it does, like how large something is. For two or three
 * states take a [NockerlSwitch] or a [NockerlSegmented], and for an exact number a text field.
 *
 * A tap goes there, and a finger that moves sideways takes the thumb along. One that moves up or down scrolls the page,
 * as always. While somebody holds the thumb, its value stands above it.
 *
 * @param value the value.
 * @param onValueChange called with the new value for each step.
 * @param contentDescription what the value is, for a screen reader. Nobody sees it, so the words beside it are yours.
 * @param modifier outer modifier.
 * @param valueRange the smallest and the largest value.
 * @param step how large one step is. With 0 it has none.
 * @param unit what stands behind the number, like "%".
 * @param size how thick it is.
 * @param enabled when `false`, it is pale and nobody can move it.
 * @param ticks a small mark for each step, and the smallest and the largest value below.
 * @param valueText what a value is called when its number alone does not say it, like "off" for 0. It stands above the
 *   thumb, and a screen reader says it.
 * @param onValueChangeFinished called when somebody lets go, for something that should not happen with each step.
 */
@Composable
fun NockerlSlider(
    value: Float,
    onValueChange: (Float) -> Unit,
    contentDescription: String,
    modifier: Modifier = Modifier,
    valueRange: ClosedFloatingPointRange<Float> = 0f..100f,
    step: Float = 1f,
    unit: String = "",
    size: NockerlSliderSize = NockerlSliderSize.MD,
    enabled: Boolean = true,
    ticks: Boolean = false,
    valueText: ((Float) -> String)? = null,
    onValueChangeFinished: (() -> Unit)? = null,
) {
    val steps = remember(valueRange, step) { Steps(valueRange, step) }
    val source = remember { MutableInteractionSource() }
    val now by rememberUpdatedState(value)
    val change by rememberUpdatedState(onValueChange)
    val finish by rememberUpdatedState(onValueChangeFinished)
    val report = { to: Float -> steps.near(to).let { if (it != now) change(it) } }
    val inWords = { it: Float -> valueText?.invoke(it) ?: (steps.said(it) + unit) }
    val said = inWords(value)

    val name = contentDescription
    val all =
        modifier
            .semantics {
                this.contentDescription = name
                stateDescription = said
                progressBarRangeInfo =
                    ProgressBarRangeInfo(value.coerceIn(valueRange), valueRange, max(0, steps.count - 1))
                if (!enabled) disabled()
                setProgress { to ->
                    val next = steps.near(to)
                    (enabled && next != now).also { if (it) change(next).also { finish?.invoke() } }
                }
            }.onKeyEvent { pressed ->
                val next = if (enabled) steps.after(pressed, now) else null
                if (next != null && pressed.type == KeyEventType.KeyDown) {
                    report(next)
                    finish?.invoke()
                }
                next != null
            }.focusable(enabled, source)
            .follows(enabled, steps, source, report) { finish?.invoke() }
            .alpha(if (enabled) 1f else PALE)

    val part = steps.partOf(value)
    val ends =
        valueRange
            .run { listOf(start, endInclusive) }
            .map(inWords)
            .takeIf { ticks }
            .orEmpty()
    Layout(
        contents =
            listOf(
                { Lane(part, size, enabled, if (ticks) steps.count else 0) },
                { Thumb(size, source) },
                { ValueAbove(said, source) },
                { for (end in ends) TickLabel(end) },
            ),
        modifier = all,
    ) { (lane, thumb, above, labels), space ->
        val wide = if (space.hasBoundedWidth) space.maxWidth else max(space.minWidth, WIDE.roundToPx())
        val free = Constraints()
        val line = lane.single().measure(Constraints.fixed(wide, size.track.roundToPx()))
        val (disc, bubble) = thumb.single().measure(free) to above.single().measure(free)
        val words = labels.map { it.measure(free) }
        // A finger has 48, and the lane is in the middle of that. The two values stand below it.
        val middle = FINGER.roundToPx() / 2
        val belowLane = middle + (size.high / 2 + 4.dp).roundToPx()
        val high = max(FINGER.roundToPx(), belowLane + (words.maxOfOrNull { it.height } ?: 0))
        layout(wide, high.coerceIn(space.minHeight, space.maxHeight)) {
            val x = (part * wide).roundToInt()
            line.placeRelative(0, middle - line.height / 2)
            words.firstOrNull()?.placeRelative(0, belowLane)
            words.lastOrNull()?.let { it.placeRelative(wide - it.width, belowLane) }
            disc.placeRelative(x - disc.width / 2, middle - disc.height / 2)
            bubble.placeRelative(x - bubble.width / 2, middle - ABOVE.roundToPx() - bubble.height)
        }
    }
}

/** How thick a [NockerlSlider] is. */
enum class NockerlSliderSize(
    internal val high: Dp,
    internal val track: Dp,
    internal val thumb: Dp,
    internal val core: Dp,
) {
    /** A thin line with a thumb of 16dp. */
    SM(24.dp, 4.dp, 16.dp, 6.dp),

    /** A thumb of 20dp. */
    MD(28.dp, 8.dp, 20.dp, 8.dp),
}

/** The values that a slider can have. */
internal class Steps(
    private val range: ClosedFloatingPointRange<Float>,
    private val step: Float,
) {
    private val whole = range.endInclusive - range.start

    /** How many steps there are from one end to the other. */
    val count: Int = if (step > 0 && whole > 0) (whole / step).roundToInt() else 0

    /** So many digits a value has behind its point: as many as its step and its beginning. */
    private val digits = if (step > 0) maxOf(digitsOf(step), digitsOf(range.start)) else 3

    fun partOf(value: Float): Float = if (whole > 0) ((value - range.start) / whole).coerceIn(0f, 1f) else 0f

    fun at(part: Float): Float = near(range.start + whole * part)

    /** The nearest value that it can have. Three steps of 0.1 are 0.3, and not a hair more. */
    fun near(value: Float): Float {
        val inside = value.coerceIn(range)
        if (step <= 0) return inside
        val times = ((inside - range.start) / step).roundToInt()
        val exact = BigDecimal(range.start.toString()) + BigDecimal(step.toString()) * BigDecimal(times)
        return exact.toFloat().coerceIn(range)
    }

    /** "0.25" for steps of 0.25, and "3" for steps of 1. */
    fun said(value: Float): String =
        BigDecimal(value.toString()).setScale(if (step > 0) digitsOf(step) else 3, RoundingMode.HALF_UP).toPlainString()

    /** Where a key leads: one step, ten of them, or to one of the ends. */
    fun after(
        pressed: KeyEvent,
        value: Float,
    ): Float? {
        val one = if (step > 0) step else whole / 100
        val far = if (pressed.isShiftPressed) one * 10 else one
        return when (pressed.key) {
            Key.DirectionRight, Key.DirectionUp -> near(value + far)
            Key.DirectionLeft, Key.DirectionDown -> near(value - far)
            Key.PageUp -> near(value + one * 10)
            Key.PageDown -> near(value - one * 10)
            Key.MoveHome -> range.start
            Key.MoveEnd -> range.endInclusive
            else -> null
        }
    }

    private fun digitsOf(number: Float): Int = max(0, BigDecimal(number.toString()).stripTrailingZeros().scale())
}

/** A tap goes there, and a finger that moves sideways takes the thumb along. */
@Composable
private fun Modifier.follows(
    enabled: Boolean,
    steps: Steps,
    source: MutableInteractionSource,
    onMove: (Float) -> Unit,
    onEnd: () -> Unit,
): Modifier {
    if (!enabled) return this
    val move by rememberUpdatedState(onMove)
    val end by rememberUpdatedState(onEnd)
    val isRtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val scope = rememberCoroutineScope()
    val drag = remember { mutableStateOf<DragInteraction.Start?>(null) }

    fun ended() {
        drag.value?.let { scope.launch { source.emit(DragInteraction.Stop(it)) } }
        drag.value = null
        end()
    }

    fun PointerInputScope.go(x: Float) {
        val part = (x / size.width).coerceIn(0f, 1f)
        move(steps.at(if (isRtl) 1 - part else part))
    }
    return pointerInput(steps, isRtl) {
        detectTapGestures(
            onPress = { at ->
                val press = PressInteraction.Press(at)
                source.emit(press)
                val isTap = tryAwaitRelease()
                source.emit(if (isTap) PressInteraction.Release(press) else PressInteraction.Cancel(press))
            },
            onTap = { at ->
                go(at.x)
                end()
            },
        )
    }.pointerInput(steps, isRtl) {
        detectHorizontalDragGestures(
            onDragStart = { at ->
                drag.value = DragInteraction.Start().also { scope.launch { source.emit(it) } }
                go(at.x)
            },
            onDragEnd = ::ended,
            onDragCancel = ::ended,
            onHorizontalDrag = { change, _ -> go(change.position.x) },
        )
    }
}

/** The sunken lane, the cyan part of it, and a mark for each step. */
@Composable
private fun Lane(
    part: Float,
    size: NockerlSliderSize,
    enabled: Boolean,
    marks: Int,
) {
    val colors = LocalNockerlColors.current
    val light = colors.surfaceHighlight
    val cyan = if (enabled) colors.accentPrimary else colors.onCardMuted
    Box(
        modifier =
            Modifier
                .marks(marks, part)
                .clip(NockerlPillShape)
                .background(colors.canvasEdge)
                .sunkenShade(strength = 0.5f)
                .drawBehind {
                    val wide = this.size.width * part
                    val left = if (layoutDirection == LayoutDirection.Rtl) this.size.width - wide else 0f
                    val round = CornerRadius(this.size.height / 2)
                    drawRoundRect(cyan, Offset(left, 0f), Size(wide, this.size.height), round)
                    val straight = Size(max(0f, wide - 2 * round.x), 1.dp.toPx())
                    if (enabled) drawRect(light, Offset(left + round.x, 0f), straight)
                },
    )
}

/** A thin line for each step, over the lane. Its round ends don't cut off the first and the last one. */
@Composable
private fun Modifier.marks(
    count: Int,
    part: Float,
): Modifier {
    if (count == 0) return this
    val colors = LocalNockerlColors.current
    return drawWithContent {
        drawContent()
        val line = Size(1.dp.toPx(), 8.dp.toPx())
        for (mark in 0..count) {
            val at = mark / count.toFloat()
            val x = (if (layoutDirection == LayoutDirection.Rtl) 1 - at else at) * size.width
            val color = if (at <= part) colors.onAccent else colors.onCard.copy(alpha = 0.3f)
            drawRect(color, Offset(x - line.width / 2, center.y - line.height / 2), line)
        }
    }
}

/** A round disc that lies above the lane, with a cyan core. */
@Composable
private fun Thumb(
    size: NockerlSliderSize,
    source: InteractionSource,
) {
    val colors = LocalNockerlColors.current
    val isPressed by source.collectIsPressedAsState()
    val isDragged by source.collectIsDraggedAsState()
    val scale by animateFloatAsState(if (isPressed || isDragged) 0.96f else 1f, tween(120), label = "thumb")
    val high = size.thumb
    Box(
        modifier =
            Modifier
                .size(high)
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                }.ringForKeys(source, corner = high / 2)
                .lightUnderFinger(source)
                .nockerlHardShadow(NockerlElevation.Level2, CircleShape)
                .drawBehind {
                    // A thin dark ring around it, so that one sees it also on the cyan.
                    val ring = EDGE.toPx()
                    val dark = colors.shadowTint.copy(alpha = 0.35f)
                    drawCircle(dark, radius = (this.size.minDimension + ring) / 2, style = Stroke(ring))
                    val middle = Offset(this.size.width / 2, this.size.height * 0.32f)
                    val ground = listOf(colors.cardSurface3, colors.cardSurface1)
                    drawCircle(Brush.radialGradient(ground, middle, hypot(middle.x, this.size.height - middle.y)))
                }.litFromAbove(CircleShape),
        contentAlignment = Alignment.Center,
    ) {
        val core = Modifier.size(size.core).background(colors.accentPrimary, CircleShape)
        Spacer(modifier = core.litFromAbove(CircleShape, strength = 0.7f))
    }
}

/** What the value is, above the thumb, while somebody moves it. */
@Composable
private fun ValueAbove(
    said: String,
    source: InteractionSource,
) {
    val colors = LocalNockerlColors.current
    val isDragged by source.collectIsDraggedAsState()
    val isReached by source.collectIsFocusedAsState()
    val seen by animateFloatAsState(if (isDragged || isReached) 1f else 0f, tween(120), label = "value")
    Text(
        text = said,
        modifier =
            Modifier
                .clearAndSetSemantics {}
                .graphicsLayer {
                    alpha = seen
                    translationY = (1 - seen) * 4.dp.toPx()
                }.nockerlHardShadow(NockerlElevation.Level2, BUBBLE)
                .drawBehind {
                    // A small tail points at the thumb.
                    val tail =
                        Path().apply {
                            moveTo(size.width / 2 - 5.dp.toPx(), size.height)
                            lineTo(size.width / 2 + 5.dp.toPx(), size.height)
                            lineTo(size.width / 2, size.height + 5.dp.toPx())
                            close()
                        }
                    drawPath(tail, colors.cardSurface3)
                }.background(colors.cardSurface3, BUBBLE)
                .litFromAbove(BUBBLE)
                .border(EDGE, colors.cardHairline, BUBBLE)
                .padding(horizontal = 8.dp, vertical = 4.dp),
        style = MaterialTheme.typography.bodySmall.nockerlMono(),
        fontWeight = NockerlLabelWeight,
        color = colors.onCard,
        maxLines = 1,
        softWrap = false,
    )
}

@Composable
private fun TickLabel(text: String) =
    Text(
        text = text,
        modifier = Modifier.clearAndSetSemantics {},
        style = MaterialTheme.typography.labelSmall.nockerlMono(),
        color = LocalNockerlColors.current.onCardMuted,
        maxLines = 1,
        softWrap = false,
    )

/** How wide it is when nobody says that. */
private val WIDE = 240.dp

/** What a finger can hit. */
private val FINGER = 48.dp

/** The box around the value above the thumb. */
private val BUBBLE = RoundedCornerShape(6.dp)

/** Between the middle of the lane and the value above it. */
private val ABOVE = 16.dp

/** How much is left of one that nobody can move. */
private const val PALE = 0.55f
