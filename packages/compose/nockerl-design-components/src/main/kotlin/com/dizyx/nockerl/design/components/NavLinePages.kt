package com.dizyx.nockerl.design.components

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.recalculateWindowInsets
import androidx.compose.runtime.Composable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space

/**
 * The open page. When another one takes its place, it goes first, so that nobody reads two at once. The new one comes
 * after the line, from the side where the peak has pointed to.
 */
@Composable
internal fun NavLinePage(
    open: String,
    page: @Composable (id: String) -> Unit,
) {
    val kept = rememberSaveableStateHolder()
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    val from = with(LocalDensity.current) { Space.space6.roundToPx() } * if (isMirrored) -1 else 1
    AnimatedContent(
        targetState = open,
        modifier = Modifier.recalculateWindowInsets(),
        transitionSpec = {
            val (goes, comes) = NockerlMotionDuration.fastMs to NockerlMotionDuration.baseMs
            val fades = tween<Float>(comes, delayMillis = goes, easing = NockerlMotionEasing.standard)
            val moves = tween<IntOffset>(comes, delayMillis = goes, easing = NockerlMotionEasing.standard)
            (fadeIn(fades) + slideInHorizontally(moves) { from })
                .togetherWith(fadeOut(tween(goes, easing = NockerlMotionEasing.standard)))
                .using(null)
        },
        label = "page",
    ) { id ->
        Box(Modifier.fillMaxSize()) { kept.SaveableStateProvider(id) { page(id) } }
    }
}
