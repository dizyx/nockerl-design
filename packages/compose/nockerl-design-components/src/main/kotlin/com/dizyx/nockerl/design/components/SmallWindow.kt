package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing

/**
 * For what opens at a button in a small window of its own, like a menu: it grows out of its button, and goes back there.
 *
 * @param shown how much of it is there, from 0 to 1.
 * @param corner where its button is.
 */
internal fun Modifier.growsFrom(
    shown: () -> Float,
    corner: () -> TransformOrigin,
): Modifier =
    graphicsLayer {
        val part = shown()
        val size = 1f - (1f - part) * SMALLER
        scaleX = size
        scaleY = size
        alpha = part
        transformOrigin = corner()
    }.padding(bottom = WINDOW_SHADOW)

/** How long that takes. */
internal val SMALL_WINDOW = tween<Float>(durationMillis = 160, easing = NockerlMotionEasing.standard)

/** The shadow below it is a part of the window, so that nothing cuts it off. */
internal val WINDOW_SHADOW = 4.dp

/** How much smaller it is in the moment when it comes. */
private const val SMALLER = 0.06f
