package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.runtime.Stable
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.max

/**
 * What the system still needs on a page, because whatever is around that can have [taken] some of it already. While a page
 * comes in from somewhere else, it lies beyond an edge of the window. That takes nothing, and nothing more is needed for it.
 */
@Stable
internal class FilterInsets(
    private val all: WindowInsets,
    private val taken: () -> WindowInsets,
) : WindowInsets {
    override fun getLeft(
        density: Density,
        layoutDirection: LayoutDirection,
    ): Int = left { getLeft(density, layoutDirection) }

    override fun getTop(density: Density): Int = left { getTop(density) }

    override fun getRight(
        density: Density,
        layoutDirection: LayoutDirection,
    ): Int = left { getRight(density, layoutDirection) }

    override fun getBottom(density: Density): Int = left { getBottom(density) }

    private inline fun left(edge: WindowInsets.() -> Int): Int = max(0, all.edge() - max(0, taken().edge()))
}
