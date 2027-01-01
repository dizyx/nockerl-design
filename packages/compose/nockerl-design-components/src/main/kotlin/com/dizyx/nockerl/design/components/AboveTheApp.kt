package com.dizyx.nockerl.design.components

import android.view.WindowManager.LayoutParams
import androidx.annotation.StyleRes
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat

/**
 * Lies above all of the app and is as large as the screen, for something that grows out of its place, or that stands in
 * front of it. It has no look of its own and doesn't move by itself. So all that one sees is what is in it.
 *
 * @param isLight whether the ground below the clock is light. Then the clock and everything beside it has to be dark.
 * @param isLive whether somebody can use it. Otherwise touches and keys go to the app below it.
 * @param isLightBelow whether the ground at the lower edge is light, where the way back of the system is.
 * @param dim how dark the app below it is, from 0 to 1. The system fades that in and out by itself.
 * @param goes a style with a `windowExitAnimation`. The system moves the last picture of it like that, as soon as it is
 *   closed. Without one, it is gone at once.
 */
@Composable
internal fun AboveTheApp(
    onDismiss: () -> Unit,
    isLight: Boolean = false,
    isLive: Boolean = true,
    isLightBelow: Boolean = isLight,
    dim: Float = 0f,
    @StyleRes goes: Int = 0,
    content: @Composable () -> Unit,
) = Dialog(
    onDismissRequest = onDismiss,
    properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
) {
    val view = LocalView.current
    val window = (view.parent as? DialogWindowProvider)?.window
    SideEffect {
        if (window == null) return@SideEffect
        window.setDimAmount(dim)
        window.setWindowAnimations(goes)
        window.setFlags(if (isLive) 0 else PASSES_ON, PASSES_ON)
        WindowCompat.getInsetsController(window, view).run {
            isAppearanceLightStatusBars = isLight
            isAppearanceLightNavigationBars = isLightBelow
        }
    }
    content()
}

private const val PASSES_ON = LayoutParams.FLAG_NOT_TOUCHABLE or LayoutParams.FLAG_NOT_FOCUSABLE

/** Shows only this [area] of something. */
internal class Cut(
    private val area: RoundRect,
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline = Outline.Rounded(area)
}
