package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCardRadius
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/** One slanted strip of a [NockerlCutCard], drawing its shadow, frame, head, and optional content. */
@Composable
internal fun CutCardStrip(
    part: NockerlCutPart,
    index: Int,
    count: Int,
    isOpen: Boolean,
    showContent: Boolean,
    clock: CutCardClock,
    layoutState: CutCardLayoutState,
    nameStyle: TextStyle,
    shadowColor: Color,
    restingBorderBrush: Brush,
    onToggle: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    var isFocused by remember { mutableStateOf(false) }
    val isFirst = index == 0
    val isLast = index == count - 1

    val colorSpec = remember { tween<Color>(NockerlMotionDuration.slowMs, easing = NockerlMotionEasing.standard) }
    val wordsColor by animateColorAsState(
        targetValue = if (isOpen) colors.accentPrimary else colors.onCard,
        animationSpec = colorSpec,
        label = "cutCardWordsColor_${part.id}",
    )
    val signColor by animateColorAsState(
        targetValue = if (isOpen) colors.accentPrimary else colors.onCardMuted,
        animationSpec = colorSpec,
        label = "cutCardSignColor_${part.id}",
    )

    val stripShape =
        remember(layoutState, isFirst, isLast) {
            SlantedStripShape(
                isFirst = isFirst,
                isLast = isLast,
                cornerRadius = NockerlCardRadius,
                isRow = { layoutState.isBeside },
                cutPx = { layoutState.cutPx },
            )
        }

    val stripMeasurePolicy =
        remember(index, isOpen, clock, layoutState) {
            CutCardStripMeasurePolicy(index, isOpen, clock, layoutState)
        }

    Layout(
        content = {
            CutCardHead(
                part = part,
                index = index,
                count = count,
                isOpen = isOpen,
                clock = clock,
                layoutState = layoutState,
                nameStyle = nameStyle,
                wordsColor = wordsColor,
                signColor = signColor,
                onFocusChange = { isFocused = it },
                onToggle = onToggle,
            )
            if (showContent) {
                CutCardContentColumn(
                    hairline = colors.cardHairline,
                    modifier =
                        Modifier.graphicsLayer {
                            clock.frame
                            alpha = clock.strips[part.id]?.contentAlpha ?: if (isOpen) 1f else 0f
                        },
                    content = part.content,
                )
            }
        },
        modifier =
            Modifier
                .drawBehind {
                    val shadowPath =
                        stripPath(
                            width = size.width,
                            height = size.height,
                            cut = layoutState.cutPx,
                            isRow = layoutState.isBeside,
                            isFirst = isFirst,
                            isLast = isLast,
                            inset = 0f,
                            cornerRadius = NockerlCardRadius.toPx(),
                            isRtl = layoutDirection == LayoutDirection.Rtl,
                        )
                    translate(top = Elevation.level2.toPx()) {
                        drawPath(shadowPath, color = shadowColor)
                    }
                }.clip(stripShape)
                .drawWithContent {
                    drawSlantedStripFrame(
                        cutPx = layoutState.cutPx,
                        isRow = layoutState.isBeside,
                        isFirst = isFirst,
                        isLast = isLast,
                        isActive = isOpen,
                        isFocused = isFocused,
                        cornerRadiusPx = NockerlCardRadius.toPx(),
                        ringStepPx = Space.space05.toPx(),
                        accentColor = colors.accentPrimary,
                        canvasColor = colors.canvas,
                        restingBorderPx = Space.spacePx.toPx(),
                        restingBorderBrush = restingBorderBrush,
                        restingBaseColor = colors.cardSurface1,
                        innerFillColor = colors.cardSurface1,
                    )
                },
        measurePolicy = stripMeasurePolicy,
    )
}

@Composable
private fun CutCardHead(
    part: NockerlCutPart,
    index: Int,
    count: Int,
    isOpen: Boolean,
    clock: CutCardClock,
    layoutState: CutCardLayoutState,
    nameStyle: TextStyle,
    wordsColor: Color,
    signColor: Color,
    onFocusChange: (Boolean) -> Unit,
    onToggle: () -> Unit,
) {
    Layout(
        content = {
            Text(
                text = part.name,
                color = wordsColor,
                style = nameStyle,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Box(
                modifier = Modifier.size(CUT_SIGN_SIZE).clearAndSetSemantics {},
                contentAlignment = Alignment.Center,
            ) {
                CompositionLocalProvider(LocalContentColor provides signColor) {
                    part.sign()
                }
            }
        },
        modifier =
            Modifier
                .onFocusChanged { onFocusChange(it.isFocused) }
                .focusable()
                .onPreviewKeyEvent { event ->
                    if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                    when (event.key) {
                        Key.Enter, Key.Spacebar -> {
                            if (event.nativeKeyEvent.repeatCount == 0) onToggle()
                            true
                        }
                        else -> false
                    }
                }.semantics(mergeDescendants = true) {
                    heading()
                    role = Role.Button
                    stateDescription = if (isOpen) "Expanded" else "Collapsed"
                    onClick {
                        onToggle()
                        true
                    }
                },
    ) { measurables, constraints ->
        clock.frame
        val isBeside = layoutState.isBeside
        val isRtl = layoutDirection == LayoutDirection.Rtl
        val cutPx = layoutState.cutPx
        val signPx = CUT_SIGN_SIZE.roundToPx()
        val headPx =
            layoutState.headHeights.getOrElse(index) {
                (if (isBeside) CUT_HEAD_BESIDE else CUT_HEAD_STACK).toPx()
            }
        val headW = if (constraints.hasBoundedWidth) constraints.maxWidth else constraints.minWidth.coerceAtLeast(1)
        val headH =
            if (constraints.hasBoundedHeight) {
                constraints.maxHeight
            } else {
                headPx
                    .roundToInt()
                    .coerceAtLeast(
                        constraints.minHeight,
                    ).coerceAtLeast(1)
            }
        val stripRect = layoutState.stripRects.getOrElse(index) { Rect.Zero }
        val stripW = if (stripRect.width > 0f) stripRect.width else headW.toFloat()
        val stripH = if (stripRect.height > 0f) stripRect.height else headH.toFloat()
        val targetStripW = layoutState.targetSizes.getOrElse(index) { stripW }

        val wordsMaxW =
            cutCardNameMaxWidthPx(
                isBeside = isBeside,
                isOpen = isOpen,
                cardWidePx = if (layoutState.cardWidePx > 0f) layoutState.cardWidePx else stripW,
                targetStripWPx = targetStripW,
                targetCardHighPx = layoutState.targetCardHigh,
                cutPx = cutPx,
                density = density,
            )
        val wordsPlaceable = measurables[0].measure(Constraints(maxWidth = wordsMaxW))
        val signPlaceable = measurables[1].measure(Constraints.fixed(signPx, signPx))

        val motion = clock.strips[part.id]
        val pose =
            if (motion != null) {
                CutHeadPose(
                    wx = motion.wx.at,
                    wy = motion.wy.at,
                    wrDeg = motion.wrDeg.at,
                    sx = motion.sx.at,
                    sy = motion.sy.at,
                    srDeg = motion.srDeg.at,
                )
            } else {
                cutCardHeadPose(
                    index = index,
                    count = count,
                    isBeside = isBeside,
                    isOpen = isOpen,
                    isRtl = isRtl,
                    wide = if (layoutState.cardWidePx > 0f) layoutState.cardWidePx else stripW,
                    high = if (layoutState.targetCardHigh > 0f) layoutState.targetCardHigh else stripH,
                    stripSize = if (isBeside) stripW else stripH,
                    cut = cutPx,
                    headHigh = headPx,
                    density = density,
                )
            }

        layout(headW, headH) {
            val wordsX = if (isRtl) (pose.wx - wordsPlaceable.width).roundToInt() else pose.wx.roundToInt()
            val wordsY = (pose.wy - wordsPlaceable.height * 0.5f).roundToInt()
            wordsPlaceable.placeWithLayer(wordsX, wordsY) {
                transformOrigin = if (isRtl) TransformOrigin(1f, 0.5f) else TransformOrigin(0f, 0.5f)
                rotationZ = pose.wrDeg.toFloat()
            }
            val signX = (pose.sx - signPlaceable.width * 0.5f).roundToInt()
            val signY = (pose.sy - signPlaceable.height * 0.5f).roundToInt()
            signPlaceable.placeWithLayer(signX, signY) {
                transformOrigin = TransformOrigin.Center
                rotationZ = pose.srDeg.toFloat()
            }
        }
    }
}
