package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.lerp
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlButtonRadius
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlGround
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.roundToInt

/**
 * Picks one of the eight geometric grounds in settings, right below light and dark.
 *
 * One frame is cut into eight slanted strips by straight lines. The chosen strip opens wider (or
 * taller in a narrow place), wears a cyan edge around its cut shape, and turns its name cyan.
 * Every strip draws its own live ground at half scale (`zoom = 0.5f`) on the shared clock.
 *
 * Switches between stacked strips and side-by-side strips at 560 dp of its own width, without
 * `SubcomposeLayout`, so intrinsic height queries always succeed. Touch hits are clipped to each
 * strip's exact slanted polygon.
 *
 * @param value the currently chosen ground.
 * @param onChange called when somebody picks a ground.
 * @param modifier outer modifier.
 * @param label accessible name of the radio group, for TalkBack. Defaults to `"Background"`.
 */
@Composable
fun NockerlGroundChoice(
    value: NockerlGround,
    onChange: (NockerlGround) -> Unit,
    modifier: Modifier = Modifier,
    label: String = "Background",
) {
    val colors = LocalNockerlColors.current
    val grounds = NockerlGround.entries
    val count = grounds.size
    val motionSpec =
        remember {
            tween<Float>(durationMillis = NockerlMotionDuration.slowMs, easing = NockerlMotionEasing.standard)
        }
    val openStates: List<State<Float>> =
        List(count) { i ->
            animateFloatAsState(
                targetValue = if (grounds[i] == value) 1f else 0f,
                animationSpec = motionSpec,
                label = "groundChoiceOpen_$i",
            )
        }
    val focusRequesters = remember { Array(count) { FocusRequester() } }
    val layoutState = remember { ChoiceLayoutState(count) }
    val clock = LocalGroundClock.current

    fun selectIndex(index: Int) {
        val wrapped = ((index % count) + count) % count
        focusRequesters[wrapped].requestFocus()
        onChange(grounds[wrapped])
    }

    val measurePolicy =
        remember(layoutState, openStates) {
            GroundChoiceMeasurePolicy(layoutState, openStates)
        }

    Layout(
        content = {
            for (i in 0 until count) {
                val ground = grounds[i]
                GroundChoiceStrip(
                    ground = ground,
                    index = i,
                    count = count,
                    isSelected = ground == value,
                    openState = openStates[i],
                    layoutState = layoutState,
                    focusRequester = focusRequesters[i],
                    onSelect = { onChange(ground) },
                    onNavigate = { target -> selectIndex(target) },
                    accentColor = colors.accentPrimary,
                    canvasColor = colors.canvas,
                    onCanvasColor = colors.onCanvas,
                )
            }
        },
        modifier =
            modifier
                .fillMaxWidth()
                .clip(NockerlControlShape)
                .semantics { contentDescription = label }
                .selectableGroup()
                .pointerInput(onChange, layoutState, clock) {
                    detectTapGestures { offset ->
                        clock.wake()
                        val hit =
                            hitTestGroundStrip(
                                x = offset.x,
                                y = offset.y,
                                rects = layoutState.stripRects,
                                cutPx = layoutState.cutPx,
                                isRow = layoutState.isRow,
                                isRtl = layoutState.isRtl,
                            )
                        if (hit in 0 until count) {
                            onChange(grounds[hit])
                        }
                    }
                },
        measurePolicy = measurePolicy,
    )
}

@Composable
private fun GroundChoiceStrip(
    ground: NockerlGround,
    index: Int,
    count: Int,
    isSelected: Boolean,
    openState: State<Float>,
    layoutState: ChoiceLayoutState,
    focusRequester: FocusRequester,
    onSelect: () -> Unit,
    onNavigate: (Int) -> Unit,
    accentColor: Color,
    canvasColor: Color,
    onCanvasColor: Color,
) {
    var isFocused by remember { mutableStateOf(false) }
    val openFraction = openState.value
    val isFirst = index == 0
    val isLast = index == count - 1
    val fontFamily = MaterialTheme.typography.headlineLarge.fontFamily
    val labelSize = lerp(FontSize.size20, FontSize.size28, openFraction)
    val labelLineHeight = lerp(FontSize.size24, FontSize.size32, openFraction)
    val labelColor = if (isSelected) accentColor else onCanvasColor

    val stripShape =
        remember(layoutState, isFirst, isLast) {
            object : Shape {
                override fun createOutline(
                    size: Size,
                    layoutDirection: LayoutDirection,
                    density: Density,
                ): Outline {
                    val isRow = layoutState.isRow
                    val isRtl = layoutDirection == LayoutDirection.Rtl
                    val cutPx = with(density) { (if (isRow) CUT_ROW else CUT_STACK).toPx() }
                    val radiusPx = with(density) { NockerlButtonRadius.toPx() }
                    return Outline.Generic(
                        stripPath(
                            width = size.width,
                            height = size.height,
                            cut = cutPx,
                            isRow = isRow,
                            isFirst = isFirst,
                            isLast = isLast,
                            inset = 0f,
                            cornerRadius = radiusPx,
                            isRtl = isRtl,
                        ),
                    )
                }
            }
        }

    val ringStep = Space.space05

    Layout(
        content = {
            GroundSurface(
                ground = ground,
                zoom = CHOICE_ZOOM,
            )
            Text(
                text = ground.title,
                color = labelColor,
                fontFamily = fontFamily,
                fontWeight = FontWeight.ExtraLight,
                fontSize = labelSize,
                lineHeight = labelLineHeight,
                maxLines = 1,
                softWrap = false,
            )
        },
        modifier =
            Modifier
                .clip(stripShape)
                .focusRequester(focusRequester)
                .onFocusChanged { isFocused = it.isFocused }
                .focusable()
                .onPreviewKeyEvent { event ->
                    if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                    when (event.key) {
                        Key.DirectionRight, Key.DirectionDown -> {
                            onNavigate(index + 1)
                            true
                        }
                        Key.DirectionLeft, Key.DirectionUp -> {
                            onNavigate(index - 1)
                            true
                        }
                        Key.MoveHome -> {
                            onNavigate(0)
                            true
                        }
                        Key.MoveEnd -> {
                            onNavigate(count - 1)
                            true
                        }
                        Key.Enter, Key.Spacebar -> {
                            onSelect()
                            true
                        }
                        else -> false
                    }
                }.semantics(mergeDescendants = true) {
                    role = Role.RadioButton
                    selected = isSelected
                    onClick(label = ground.title) {
                        onSelect()
                        true
                    }
                }.drawWithContent {
                    val isRow = layoutState.isRow
                    val isRtl = layoutDirection == LayoutDirection.Rtl
                    val cutPx = (if (isRow) CUT_ROW else CUT_STACK).toPx()
                    val radiusPx = NockerlButtonRadius.toPx()
                    val stepPx = ringStep.toPx()
                    val innerInset =
                        when {
                            isSelected && isFocused -> stepPx * 3f
                            isFocused -> stepPx * 2f
                            isSelected -> stepPx
                            else -> 0f
                        }

                    if (innerInset > 0f) {
                        fun insetPath(inset: Float) =
                            stripPath(
                                width = size.width,
                                height = size.height,
                                cut = cutPx,
                                isRow = isRow,
                                isFirst = isFirst,
                                isLast = isLast,
                                inset = inset,
                                cornerRadius = radiusPx,
                                isRtl = isRtl,
                            )
                        drawPath(insetPath(0f), color = accentColor)
                        if (isFocused) {
                            drawPath(insetPath(stepPx), color = canvasColor)
                            if (isSelected) {
                                drawPath(insetPath(stepPx * 2f), color = accentColor)
                            }
                        }
                        clipPath(insetPath(innerInset)) {
                            this@drawWithContent.drawContent()
                        }
                    } else {
                        drawContent()
                    }
                },
    ) { measurables, constraints ->
        val stripW = constraints.maxWidth
        val stripH = constraints.maxHeight
        val isRow = layoutState.isRow
        val isRtl = layoutDirection == LayoutDirection.Rtl
        val open = openState.value

        val groundW =
            if (isRow) {
                (layoutState.containerWidthPx * 0.46f).roundToInt().coerceAtLeast(stripW)
            } else {
                stripW
            }
        val groundH =
            if (isRow) {
                stripH
            } else {
                (STRIP_OPEN + CUT_STACK).roundToPx().coerceAtLeast(stripH)
            }
        val groundPlaceable = measurables[0].measure(Constraints.fixed(groundW, groundH))
        val labelPlaceable = measurables[1].measure(Constraints())

        layout(stripW, stripH) {
            val groundX = if (isRow && isRtl) stripW - groundW else 0
            groundPlaceable.place(groundX, 0)

            if (isRow) {
                val cutPx = CUT_ROW.toPx()
                val bottomPad = (Space.space4 - Space.space05).toPx()
                val closedStart = stripW * 0.5f - cutPx * 0.5f + (Space.space2 + Space.spacePx).toPx()
                val openStart = (Space.space4 + Space.space05).toPx()
                val startX = closedStart + (openStart - closedStart) * open
                val angleDeg = (atan2(cutPx.toDouble(), ROW_HIGH.toPx().toDouble()) * 180.0 / PI - 90.0).toFloat()
                val rotation = angleDeg * (1f - open)
                val placeX = if (isRtl) stripW - startX - labelPlaceable.width else startX
                val placeY = stripH - bottomPad - labelPlaceable.height
                labelPlaceable.placeWithLayer(placeX.roundToInt(), placeY.roundToInt()) {
                    transformOrigin = if (isRtl) TransformOrigin(1f, 1f) else TransformOrigin(0f, 1f)
                    rotationZ = if (isRtl) -rotation else rotation
                }
            } else {
                val startPad = Space.space4.roundToPx()
                val closedBottom =
                    if (isLast) {
                        (Space.space4 + Space.space05).toPx()
                    } else {
                        (Space.space4 - Space.spacePx).toPx()
                    }
                val openBottom = (Space.space6 - Space.space05).toPx()
                val bottomPad = closedBottom + (openBottom - closedBottom) * open
                val placeX = if (isRtl) stripW - startPad - labelPlaceable.width else startPad
                val placeY = (stripH - bottomPad - labelPlaceable.height).roundToInt()
                labelPlaceable.place(placeX, placeY)
            }
        }
    }
}
