package com.dizyx.nockerl.design.components

import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp

/**
 * For the frame of an app, and for a whole page: it takes all of the room. Whoever asks how large it wants to be hears that
 * before anybody asks what is in it.
 */
internal abstract class TakesAllRoom : MultiContentMeasurePolicy {
    protected fun Density.widthIn(constraints: Constraints): Int =
        if (constraints.hasBoundedWidth) constraints.maxWidth else WITHOUT_END.roundToPx()

    protected fun Density.heightIn(constraints: Constraints): Int =
        if (constraints.hasBoundedHeight) constraints.maxHeight else WITHOUT_END.roundToPx()

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = WITHOUT_END.roundToPx()

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<List<IntrinsicMeasurable>>,
        height: Int,
    ): Int = WITHOUT_END.roundToPx()

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = WITHOUT_END.roundToPx()

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<List<IntrinsicMeasurable>>,
        width: Int,
    ): Int = WITHOUT_END.roundToPx()
}

/** In something that scrolls there is no end to the room. */
private val WITHOUT_END = 640.dp
