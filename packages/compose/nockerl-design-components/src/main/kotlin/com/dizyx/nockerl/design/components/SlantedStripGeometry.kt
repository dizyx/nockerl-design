package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.math.roundToInt
import kotlin.math.tan

/** Shared gap between neighbouring slanted strips in [NockerlGroundChoice] and [NockerlCutCard]. */
internal val STRIP_GAP = 3.dp

/** Cut depth in pixels for a slant [angleRad] over [spanPx]. */
internal fun slantedCutPx(
    angleRad: Double,
    spanPx: Float,
): Float = (tan(angleRad) * spanPx).roundToInt().toFloat()

/**
 * Returns the index of the strip whose exact slanted polygon contains `(x, y)`, or `-1` when the
 * point falls in a gap between strips or outside the control.
 */
internal fun hitTestSlantedStrip(
    x: Float,
    y: Float,
    rects: Array<Rect>,
    cutPx: Float,
    isRow: Boolean,
    isRtl: Boolean = false,
): Int {
    val last = rects.size - 1
    for (i in 0..last) {
        val r = rects[i]
        if (x < r.left || x > r.right || y < r.top || y > r.bottom) continue
        val w = r.width
        val h = r.height
        if (w <= 0f || h <= 0f) continue
        val lx = if (isRtl) r.right - x else x - r.left
        val ly = y - r.top
        val isFirst = i == 0
        val isLast = i == last
        if (isRow) {
            val leftEdge = if (isFirst) 0f else cutPx * (1f - ly / h)
            val rightEdge = if (isLast) w else w - cutPx * (ly / h)
            if (lx >= leftEdge && lx <= rightEdge) return i
        } else {
            val topEdge = if (isFirst) 0f else cutPx * (1f - lx / w)
            val bottomEdge = if (isLast) h else h - cutPx * (lx / w)
            if (ly >= topEdge && ly <= bottomEdge) return i
        }
    }
    return -1
}

/** Builds the slanted strip polygon with rounded outer corners at [inset] from the strip box. */
internal fun stripPath(
    width: Float,
    height: Float,
    cut: Float,
    isRow: Boolean,
    isFirst: Boolean,
    isLast: Boolean,
    inset: Float,
    cornerRadius: Float,
    isRtl: Boolean = false,
): Path {
    val l = inset
    val t = inset
    val r = (width - inset).coerceAtLeast(l)
    val b = (height - inset).coerceAtLeast(t)
    val cr = (cornerRadius - inset).coerceAtLeast(0f).coerceAtMost(minOf(r - l, b - t) * 0.5f)
    val c = cut.coerceAtMost(if (isRow) (r - l) else (b - t))
    val path = Path()
    if (isRow) {
        if (!isRtl) {
            val tlX = if (isFirst) l else l + c
            val brX = if (isLast) r else r - c
            if (isFirst && cr > 0f) {
                path.moveTo(l, t + cr)
                path.arcTo(Rect(l, t, l + 2f * cr, t + 2f * cr), 180f, 90f, false)
            } else {
                path.moveTo(tlX, t)
            }
            if (isLast && cr > 0f) {
                path.lineTo(r - cr, t)
                path.arcTo(Rect(r - 2f * cr, t, r, t + 2f * cr), 270f, 90f, false)
                path.lineTo(r, b - cr)
                path.arcTo(Rect(r - 2f * cr, b - 2f * cr, r, b), 0f, 90f, false)
            } else {
                path.lineTo(r, t)
                path.lineTo(brX, b)
            }
            if (isFirst && cr > 0f) {
                path.lineTo(l + cr, b)
                path.arcTo(Rect(l, b - 2f * cr, l + 2f * cr, b), 90f, 90f, false)
            } else {
                path.lineTo(l, b)
            }
            path.close()
        } else {
            val trX = if (isFirst) r else r - c
            val blX = if (isLast) l else l + c
            if (isLast && cr > 0f) {
                path.moveTo(l, t + cr)
                path.arcTo(Rect(l, t, l + 2f * cr, t + 2f * cr), 180f, 90f, false)
            } else {
                path.moveTo(l, t)
            }
            if (isFirst && cr > 0f) {
                path.lineTo(r - cr, t)
                path.arcTo(Rect(r - 2f * cr, t, r, t + 2f * cr), 270f, 90f, false)
                path.lineTo(r, b - cr)
                path.arcTo(Rect(r - 2f * cr, b - 2f * cr, r, b), 0f, 90f, false)
            } else {
                path.lineTo(trX, t)
                path.lineTo(r, b)
            }
            if (isLast && cr > 0f) {
                path.lineTo(l + cr, b)
                path.arcTo(Rect(l, b - 2f * cr, l + 2f * cr, b), 90f, 90f, false)
            } else {
                path.lineTo(blX, b)
            }
            path.close()
        }
    } else if (!isRtl) {
        val tlY = if (isFirst) t else t + c
        val brY = if (isLast) b else b - c
        if (isFirst && cr > 0f) {
            path.moveTo(l, t + cr)
            path.arcTo(Rect(l, t, l + 2f * cr, t + 2f * cr), 180f, 90f, false)
            path.lineTo(r - cr, t)
            path.arcTo(Rect(r - 2f * cr, t, r, t + 2f * cr), 270f, 90f, false)
        } else {
            path.moveTo(l, tlY)
            path.lineTo(r, t)
        }
        if (isLast && cr > 0f) {
            path.lineTo(r, b - cr)
            path.arcTo(Rect(r - 2f * cr, b - 2f * cr, r, b), 0f, 90f, false)
            path.lineTo(l + cr, b)
            path.arcTo(Rect(l, b - 2f * cr, l + 2f * cr, b), 90f, 90f, false)
        } else {
            path.lineTo(r, brY)
            path.lineTo(l, b)
        }
        path.close()
    } else {
        val trY = if (isFirst) t else t + c
        val blY = if (isLast) b else b - c
        if (isFirst && cr > 0f) {
            path.moveTo(l, t + cr)
            path.arcTo(Rect(l, t, l + 2f * cr, t + 2f * cr), 180f, 90f, false)
            path.lineTo(r - cr, t)
            path.arcTo(Rect(r - 2f * cr, t, r, t + 2f * cr), 270f, 90f, false)
        } else {
            path.moveTo(l, t)
            path.lineTo(r, trY)
        }
        if (isLast && cr > 0f) {
            path.lineTo(r, b - cr)
            path.arcTo(Rect(r - 2f * cr, b - 2f * cr, r, b), 0f, 90f, false)
            path.lineTo(l + cr, b)
            path.arcTo(Rect(l, b - 2f * cr, l + 2f * cr, b), 90f, 90f, false)
        } else {
            path.lineTo(r, b)
            path.lineTo(l, blY)
        }
        path.close()
    }
    return path
}

/** [Shape] backed by [stripPath] for clipping a slanted strip in [NockerlGroundChoice] or [NockerlCutCard]. */
internal class SlantedStripShape(
    private val isFirst: Boolean,
    private val isLast: Boolean,
    private val cornerRadius: Dp,
    private val isRow: () -> Boolean,
    private val cutPx: Density.() -> Float,
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline =
        Outline.Generic(
            stripPath(
                width = size.width,
                height = size.height,
                cut = with(density) { cutPx() },
                isRow = isRow(),
                isFirst = isFirst,
                isLast = isLast,
                inset = 0f,
                cornerRadius = with(density) { cornerRadius.toPx() },
                isRtl = layoutDirection == LayoutDirection.Rtl,
            ),
        )
}

/**
 * Draws a slanted strip's active cyan border, keyboard focus ring (outer cyan + canvas gap + optional
 * inner cyan), or resting border brush, and clips the strip's content cleanly inside the inset polygon.
 */
internal fun ContentDrawScope.drawSlantedStripFrame(
    cutPx: Float,
    isRow: Boolean,
    isFirst: Boolean,
    isLast: Boolean,
    isActive: Boolean,
    isFocused: Boolean,
    cornerRadiusPx: Float,
    ringStepPx: Float,
    accentColor: Color,
    canvasColor: Color,
    restingBorderPx: Float = 0f,
    restingBorderBrush: Brush? = null,
    restingBaseColor: Color? = null,
    innerFillColor: Color? = null,
) {
    val isRtl = layoutDirection == LayoutDirection.Rtl

    fun insetPath(inset: Float) =
        stripPath(
            width = size.width,
            height = size.height,
            cut = cutPx,
            isRow = isRow,
            isFirst = isFirst,
            isLast = isLast,
            inset = inset,
            cornerRadius = cornerRadiusPx,
            isRtl = isRtl,
        )

    val innerInset =
        when {
            isActive && isFocused -> ringStepPx * 3f
            isFocused -> ringStepPx * 2f
            isActive -> ringStepPx
            else -> restingBorderPx
        }

    when {
        isActive || isFocused -> {
            drawPath(insetPath(0f), color = accentColor)
            if (isFocused) {
                drawPath(insetPath(ringStepPx), color = canvasColor)
                if (isActive) {
                    drawPath(insetPath(ringStepPx * 2f), color = accentColor)
                }
            }
        }
        restingBorderPx > 0f && restingBorderBrush != null -> {
            val outer = insetPath(0f)
            if (restingBaseColor != null) drawPath(outer, color = restingBaseColor)
            drawPath(outer, brush = restingBorderBrush)
        }
    }

    if (innerInset > 0f) {
        val inner = insetPath(innerInset)
        if (innerFillColor != null) drawPath(inner, color = innerFillColor)
        clipPath(inner) {
            this@drawSlantedStripFrame.drawContent()
        }
    } else {
        if (innerFillColor != null) drawPath(insetPath(0f), color = innerFillColor)
        drawContent()
    }
}
