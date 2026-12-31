package com.dizyx.nockerl.design.components

import android.view.WindowManager.LayoutParams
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
 * Lies above all of the app and is as large as the screen, for something that grows out of its place. It has no look of
 * its own, dims nothing and doesn't move by itself. So all that one sees is what is in it.
 *
 * @param isLight whether the ground below the clock is light. Then the clock and everything beside it has to be dark.
 * @param isLive whether somebody can use it. Otherwise touches and keys go to the app below it.
 */
@Composable
internal fun AboveTheApp(
    onDismiss: () -> Unit,
    isLight: Boolean = false,
    isLive: Boolean = true,
    content: @Composable () -> Unit,
) = Dialog(
    onDismissRequest = onDismiss,
    properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
) {
    val view = LocalView.current
    val window = (view.parent as? DialogWindowProvider)?.window
    SideEffect {
        if (window == null) return@SideEffect
        window.setDimAmount(0f)
        window.setWindowAnimations(0)
        window.setFlags(if (isLive) 0 else PASSES_ON, PASSES_ON)
        WindowCompat.getInsetsController(window, view).run {
            isAppearanceLightStatusBars = isLight
            isAppearanceLightNavigationBars = isLight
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
