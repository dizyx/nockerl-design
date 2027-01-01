package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlButtonRadius
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.inkOn
import com.dizyx.nockerl.design.tokens.nockerlRecessedSurface

@Composable
internal fun InertWhileRecording(
    isRecording: Boolean,
    alpha: Float,
    content: @Composable () -> Unit,
) {
    Box(
        modifier =
            Modifier
                .graphicsLayer { this.alpha = alpha }
                .then(if (isRecording) Modifier.clearAndSetSemantics {} else Modifier)
                .focusProperties { canFocus = !isRecording }
                .pointerInput(isRecording) {
                    if (!isRecording) return@pointerInput
                    awaitEachGesture {
                        awaitFirstDown(requireUnconsumed = false, pass = PointerEventPass.Initial).consume()
                        do {
                            val event = awaitPointerEvent(PointerEventPass.Initial)
                            event.changes.forEach { it.consume() }
                        } while (event.changes.any { it.pressed })
                    }
                },
    ) { content() }
}

@Composable
internal fun WellChrome(
    isPrompt: Boolean,
    enabled: Boolean,
    readOnly: Boolean,
    isFocused: Boolean,
    isRecording: Boolean,
    hasError: Boolean,
    onTapBeside: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val ground = fieldGround(faint = !enabled || readOnly)
    val showFocus = isFocused && enabled && !readOnly && !isRecording
    val borderColor =
        when {
            isRecording -> colors.outlineSubtle
            !enabled -> colors.outlineSubtle.copy(alpha = DISABLED_ALPHA)
            hasError -> colors.statusError
            showFocus -> colors.accentPrimary
            else -> colors.outlineSubtle
        }
    val ringColor =
        if (showFocus) {
            (if (hasError) colors.statusError else colors.accentPrimary).copy(
                alpha = if (hasError) ERROR_RING_ALPHA else NockerlBorderOpacity.selection,
            )
        } else {
            Color.Transparent
        }
    val isDashed = readOnly && !isRecording && !hasError && enabled

    val latestTap by rememberUpdatedState(onTapBeside)
    val tapModifier =
        if (isPrompt && enabled && !isRecording) {
            Modifier.pointerInput(Unit) { detectTapGestures { latestTap() } }
        } else {
            Modifier
        }

    Box(
        modifier =
            Modifier
                .drawBehind {
                    if (ringColor.alpha > 0f) {
                        val ring = 2.dp.toPx()
                        val half = ring / 2f
                        drawRoundRect(
                            color = ringColor,
                            topLeft = Offset(-half, -half),
                            size = Size(size.width + ring, size.height + ring),
                            cornerRadius = CornerRadius(NockerlButtonRadius.toPx() + half),
                            style = Stroke(ring),
                        )
                    }
                }.clip(NockerlControlShape)
                .background(ground, NockerlControlShape)
                .nockerlRecessedSurface(NockerlControlShape)
                .then(
                    if (isDashed) {
                        Modifier.drawBehind {
                            val stroke = AREA_BORDER.toPx()
                            val inset = stroke / 2f
                            val dashes = PathEffect.dashPathEffect(floatArrayOf(3 * stroke, 2 * stroke))
                            drawRoundRect(
                                color = borderColor,
                                topLeft = Offset(inset, inset),
                                size = Size(size.width - stroke, size.height - stroke),
                                cornerRadius = CornerRadius(NockerlButtonRadius.toPx() - inset),
                                style = Stroke(stroke, pathEffect = dashes),
                            )
                        }
                    } else {
                        Modifier.border(AREA_BORDER, borderColor, NockerlControlShape)
                    },
                ).then(tapModifier),
    )
}

@Composable
internal fun EndButton(
    label: String,
    isLive: Boolean,
    isFocused: Boolean,
    enabled: Boolean,
    isStill: Boolean,
    focusRequester: FocusRequester,
    onFocusChange: (Boolean) -> Unit,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val source = remember { MutableInteractionSource() }
    val fill by animateColorAsState(
        targetValue = if (isLive) colors.accentPrimary else Color.Transparent,
        animationSpec = tween(durationMillis = if (isStill) 0 else AREA_GOES_MS),
        label = "areaEndFill",
    )
    val signSpec =
        tween<Float>(
            durationMillis = if (isStill) 0 else NockerlMotionDuration.fastMs,
            easing = NockerlMotionEasing.standard,
        )
    val checkAlpha by animateFloatAsState(if (isLive) 1f else 0f, signSpec, label = "areaCheckAlpha")
    val micAlpha by animateFloatAsState(if (isLive) 0f else 1f, signSpec, label = "areaMicAlpha")
    val micInk =
        (if (isFocused) colors.accentPrimary else colors.onChrome).let {
            if (enabled) it else it.copy(alpha = DISABLED_ALPHA)
        }
    val checkInk = colors.inkOn(colors.accentPrimary)
    val shape = if (isLive) CircleShape else NockerlControlShape
    val corner = if (isLive) 20.dp else NockerlButtonRadius
    val description = if (isLive) "Done" else "Voice input, $label"

    Box(
        contentAlignment = Alignment.Center,
        modifier =
            Modifier
                .size(END_TOUCH)
                .focusRequester(focusRequester)
                .onFocusChanged { onFocusChange(it.isFocused) }
                .semantics { contentDescription = description }
                .clickable(
                    interactionSource = source,
                    indication = null,
                    enabled = enabled,
                    role = Role.Button,
                    onClick = onClick,
                ),
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier =
                Modifier
                    .size(END_VISUAL)
                    .ringForKeys(source, corner = corner)
                    .lightUnderFinger(source, within = shape)
                    .clip(shape)
                    .background(fill, shape)
                    .then(if (checkAlpha > 0f) Modifier.litFromAbove(CircleShape, strength = checkAlpha) else Modifier),
        ) {
            if (micAlpha > 0f) {
                val scale = 0.6f + 0.4f * micAlpha
                Icon(
                    imageVector = MicSign,
                    contentDescription = null,
                    tint = micInk,
                    modifier =
                        Modifier.size(END_ICON).graphicsLayer {
                            alpha = micAlpha
                            scaleX = scale
                            scaleY = scale
                        },
                )
            }
            if (checkAlpha > 0f) {
                val scale = 0.6f + 0.4f * checkAlpha
                Icon(
                    imageVector = BoldCheckSign,
                    contentDescription = null,
                    tint = checkInk,
                    modifier =
                        Modifier.size(END_ICON).graphicsLayer {
                            alpha = checkAlpha
                            scaleX = scale
                            scaleY = scale
                        },
                )
            }
        }
    }
}

internal const val AREA_GOES_MS = 160
private const val ERROR_RING_ALPHA = 0.40f
