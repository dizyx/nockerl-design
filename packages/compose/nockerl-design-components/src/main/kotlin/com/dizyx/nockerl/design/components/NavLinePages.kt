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
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.movableContentOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.SaveableStateHolder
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
 * All pages, for both places in which they can stand. One that goes to the other place moves there with everything that is
 * in it, for example when somebody turns his tablet and there is no room for two any more. And whoever comes back to a page
 * finds what that has remembered with `rememberSaveable`, wherever it stood before.
 */
@Stable
internal class NavLinePages(
    private val holder: SaveableStateHolder,
    private val page: @Composable (id: String) -> Unit,
) {
    private val all = mutableMapOf<String, @Composable () -> Unit>()

    /** Nothing may call this at two places at once. */
    fun of(id: String): @Composable () -> Unit =
        all.getOrPut(id) { movableContentOf { holder.SaveableStateProvider(id) { page(id) } } }
}

@Composable
internal fun rememberNavLinePages(page: @Composable (id: String) -> Unit): NavLinePages {
    val holder = rememberSaveableStateHolder()
    val now by rememberUpdatedState(page)
    return remember(holder) { NavLinePages(holder) { now(it) } }
}

/**
 * One of the two places for a page. When another page comes, the old one goes first, so that nobody reads two at once. The
 * new one comes after the line, from the side where the peak has pointed to.
 *
 * @param isHere whether a page stands here, and not in the other place. Then this one lets go of it at once.
 */
@Composable
internal fun NavLinePage(
    open: String,
    pages: NavLinePages,
    isHere: (id: String) -> Boolean,
) {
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
        Box(Modifier.fillMaxSize()) { if (isHere(id)) pages.of(id)() }
    }
}
