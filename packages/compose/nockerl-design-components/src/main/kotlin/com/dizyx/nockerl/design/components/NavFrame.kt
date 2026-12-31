package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.dp

/** What a page of a [NockerlNavLine] knows about the line around it. */
@Stable
internal class NavFrame(
    private val model: NavLineModel,
) {
    /** The line lies across the top, and its peak comes down into the page. Nobody knows it before the first picture. */
    val isAcross: Boolean? by derivedStateOf { model.room?.let { it.shape != NavLineShape.SIDE } }

    /** All names stand beside the page. So the one of the project does not have to stand above it, too. */
    val hasNames: Boolean by derivedStateOf { model.room?.isBeside == true && model.isOut }

    /** Brings all names, or takes them away. */
    fun toggleNames() = if (model.isAll || model.isOut) model.pushBack() else model.goOut(true)
}

/** Without a line, there is none, and everything on a page works by itself. */
internal val LocalNavFrame = staticCompositionLocalOf<NavFrame?> { null }

/** Whether the window is a phone, or a phone's part of a screen. */
@Composable
internal fun isWindowNarrow(): Boolean {
    val width = LocalWindowInfo.current.containerSize.width
    return with(LocalDensity.current) { width.toDp() } < 600.dp
}
