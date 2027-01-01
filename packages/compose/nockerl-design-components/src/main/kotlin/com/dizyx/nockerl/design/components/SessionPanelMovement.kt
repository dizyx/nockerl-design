package com.dizyx.nockerl.design.components

import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min

/*
 * The springs, geometry and curves of the panel that opens out of the session pill.
 * Pure numbers, with no Compose UI. Matches the web movement to the decimal.
 */

/** The panel opens out of the pill, and closes back into it. */
internal val PANEL_OPEN = Pull(stiffness = 300.0, damping = 0.9)
internal val PANEL_CLOSE = Pull(stiffness = 460.0, damping = 0.96)

/** Another page in the panel, and the peak moving to another session. */
internal val PANEL_SWITCH = Pull(stiffness = 380.0, damping = 0.9)

/** How round the corners are when closed (pill) and when open (panel), in dp. */
internal const val CORNER_CLOSED = 31.0
internal const val CORNER_OPEN = 28.0

/** The small peak in the divider line: 22 wide and 11 high, with straight sides. */
internal const val PEAK_HALF_W = 11.0
internal const val PEAK_HEIGHT = 11.0
internal const val LINE_HEIGHT = 12.0

/** Width of the panel from 600 on, and the threshold itself. */
internal const val PANEL_WIDE = 600.0
internal const val PANEL_MAX_WIDTH = 860.0

/** Default space left below the panel in its room, for the message box. */
internal val DEFAULT_PANEL_FREE_BELOW: Dp = 96.dp

/** Minimum pixel scale so short panels and equal-height page switches still move through the full spring. */
internal const val PANEL_MIN_PIXELS = 120.0

/** How round the box corner is at open progress [p] (0 = closed, 1 = open). */
internal fun panelCorner(
    p: Double,
    closed: Double = CORNER_CLOSED,
): Double = closed + (CORNER_OPEN - closed) * p.coerceIn(0.0, 1.0)

/** Opacity of the panel content: fades in from 30 percent of the way on. */
internal fun panelOpacity(p: Double): Double = softly(p, 0.3, 1.0)

/** Opacity of the divider line while opening or closing. */
internal fun lineOpacity(p: Double): Double = softly(p, 0.05, 0.35)

/** Opacity of the lower runsOn label: gone by a third of opening, and back on the last third of closing. */
internal fun runsOpacity(p: Double): Double = if (p >= 1.0 / 3.0) 0.0 else 1.0 - softly(p, 0.0, 1.0 / 3.0)

/** How far the plus has turned into an x, in degrees. */
internal fun plusAngle(p: Double): Double = 45.0 * p.coerceIn(0.0, 1.0)

/**
 * Opacities of the leaving and entering pages during a page switch (0 to 1).
 * The old page is gone after a third of the way, and the new one comes from 40 percent on.
 * So both are never seen at once.
 */
internal fun pageOpacities(progress: Double): Pair<Double, Double> {
    val oldOpacity = if (progress >= 1.0 / 3.0) 0.0 else 1.0 - softly(progress, 0.0, 1.0 / 3.0)
    val newOpacity = if (progress <= 0.4) 0.0 else softly(progress, 0.4, 1.0)
    return oldOpacity to newOpacity
}

/**
 * Where the peak tip stands along the divider line, in pixels from the line's left end.
 * When the target session is scrolled out of view, the peak stops at the corresponding end of the line.
 */
internal fun clampedTipX(
    targetCenter: Float,
    scrollLeft: Float,
    scrollRight: Float,
    lineLeft: Float,
    lineWidth: Float,
    peakHalfW: Float,
): Float {
    val minX = min(peakHalfW, lineWidth / 2f)
    val maxX = max(minX, lineWidth - peakHalfW)
    if (targetCenter < scrollLeft) return minX
    if (targetCenter > scrollRight) return maxX
    return (targetCenter - lineLeft).coerceIn(minX, maxX)
}

/** Whether nobody can see a spring move any more, matching the web threshold. */
internal fun isPanelStill(
    one: Moving,
    to: Double,
    pixels: Double,
): Boolean = abs(one.at - to) * pixels < 0.25 && abs(one.speed) * pixels < 2.5
