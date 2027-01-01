package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.TextUnit
import kotlin.math.roundToInt

internal val LocalCardGlide = compositionLocalOf<CardGlide?> { null }
internal val LocalGlideLayer = compositionLocalOf<GlideLayer?> { null }
internal val LocalChartAlreadySeen = staticCompositionLocalOf { false }
internal val LocalGlideEndsPx = compositionLocalOf<(() -> Float?)?> { null }

/** Prefix for the body currently being composed, so two bodies in a large card never share a [GlideId.slot]. */
internal val LocalGlideBodySlot = staticCompositionLocalOf { "" }

/** Whether the composable is inside a [WidgetScroll] viewport. */
internal val LocalInWidgetScroll = staticCompositionLocalOf { false }

/**
 * Draws a leaf during a card glide in the Draw phase, after every `onPlaced` callback has completed and
 * [CardGlide.ensurePaired] has paired all parts.
 */
private fun ContentDrawScope.drawGliding(
    alpha: Float,
    tx: Float = 0f,
    ty: Float = 0f,
    scale: Float = 1f,
    pivotX: Float = 0f,
    pivotY: Float = 0f,
    clipLeft: Float? = null,
    clipRight: Float? = null,
) {
    if (alpha <= 0.001f) return
    withTransform({
        if (tx != 0f || ty != 0f) translate(tx, ty)
        if (scale != 1f) scale(scale, scale, Offset(pivotX, pivotY))
        if (clipLeft != null && clipRight != null) {
            clipRect(left = clipLeft, top = -9f, right = clipRight, bottom = size.height + 9f)
        }
    }) {
        if (alpha >= 0.999f) {
            this@drawGliding.drawContent()
        } else {
            val pad = 16f
            val bounds = Rect(-pad, -pad, size.width + pad, size.height + pad)
            val paint = Paint().apply { this.alpha = alpha }
            drawContext.canvas.saveLayer(bounds, paint)
            try {
                this@drawGliding.drawContent()
            } finally {
                drawContext.canvas.restore()
            }
        }
    }
}

/** Marks a word that glides to its new place when the card changes size. */
@Composable
internal fun Modifier.glideWord(
    key: String,
    row: String = "",
    slot: String = "",
    fontSize: TextUnit = TextUnit.Unspecified,
    cut: Boolean = false,
): Modifier {
    val glide = LocalCardGlide.current ?: return this
    val layer = LocalGlideLayer.current ?: return this
    val bodySlot = LocalGlideBodySlot.current
    val token = GlideId(key, row, if (slot.isEmpty()) bodySlot else "$bodySlot:$slot")
    val direction = LocalLayoutDirection.current
    val density = LocalDensity.current
    val sizePx = if (fontSize == TextUnit.Unspecified) 14f * density.density else with(density) { fontSize.toPx() }
    val inScroll = LocalInWidgetScroll.current
    if (layer === glide.liveLayer) {
        DisposableEffect(layer, token) {
            onDispose {
                layer.liveNodes.remove(token)
                layer.parts.remove(token)
            }
        }
    }
    return this
        .onPlaced { coords ->
            glide.record(layer, token, GlideKind.WORD, coords, direction, sizePx, cut, inScroll)
        }.drawWithContent {
            if (!glide.isGliding) {
                drawContent()
                return@drawWithContent
            }
            glide.frame
            glide.ensurePaired()
            if (layer !== glide.liveLayer) {
                val alpha = if (token in layer.hidden) 0f else smoothRise(layer.seen)
                drawGliding(alpha = alpha)
                return@drawWithContent
            }
            val g = glide.glides[token]
            if (g == null) {
                drawGliding(alpha = smoothRise(layer.seen))
                return@drawWithContent
            }
            val isRtl = direction == LayoutDirection.Rtl
            val dir = if (isRtl) -1f else 1f
            val tx = ((g.from.x - g.to.x) * glide.left.at).toFloat() * dir
            val ty = ((g.from.y - g.to.y) * glide.left.at).toFloat()
            val scale =
                if (g.from.size != g.to.size && g.to.size > 0f) {
                    glide.onItsWay(g.from.size / g.to.size, 1f)
                } else {
                    1f
                }
            var clipLeft: Float? = null
            var clipRight: Float? = null
            if (g.to.cut && g.from.width < g.to.width) {
                val shown = glide.onItsWay(g.from.width, g.to.width)
                if (isRtl) {
                    clipLeft = size.width - shown
                    clipRight = size.width + 9f
                } else {
                    clipLeft = -9f
                    clipRight = shown
                }
            }
            drawGliding(
                alpha = smoothRise(g.seen),
                tx = tx,
                ty = ty,
                scale = scale,
                pivotX = if (isRtl) size.width else 0f,
                pivotY = size.height * 0.5f,
                clipLeft = clipLeft,
                clipRight = clipRight,
            )
        }
}

/** Marks a sign (icon, letters, mark, or state sign) that glides to its new place. */
@Composable
internal fun Modifier.glideSign(
    key: String,
    row: String = "",
    slot: String = "",
): Modifier {
    val glide = LocalCardGlide.current ?: return this
    val layer = LocalGlideLayer.current ?: return this
    val bodySlot = LocalGlideBodySlot.current
    val token = GlideId(key, row, if (slot.isEmpty()) bodySlot else "$bodySlot:$slot")
    val direction = LocalLayoutDirection.current
    val inScroll = LocalInWidgetScroll.current
    if (layer === glide.liveLayer) {
        DisposableEffect(layer, token) {
            onDispose {
                layer.liveNodes.remove(token)
                layer.parts.remove(token)
            }
        }
    }
    return this
        .onPlaced { coords ->
            val w =
                coords.size.width
                    .toFloat()
                    .coerceAtLeast(1f)
            glide.record(layer, token, GlideKind.SIGN, coords, direction, w, cut = false, inScroll = inScroll)
        }.drawWithContent {
            if (!glide.isGliding) {
                drawContent()
                return@drawWithContent
            }
            glide.frame
            glide.ensurePaired()
            if (layer !== glide.liveLayer) {
                val alpha = if (token in layer.hidden) 0f else smoothRise(layer.seen)
                drawGliding(alpha = alpha)
                return@drawWithContent
            }
            val g = glide.glides[token]
            if (g == null) {
                drawGliding(alpha = smoothRise(layer.seen))
                return@drawWithContent
            }
            val dir = if (direction == LayoutDirection.Rtl) -1f else 1f
            val tx = ((g.from.x - g.to.x) * glide.left.at).toFloat() * dir
            val ty = ((g.from.y - g.to.y) * glide.left.at).toFloat()
            val scale =
                if (g.from.size != g.to.size && g.to.size > 0f) {
                    glide.onItsWay(g.from.size / g.to.size, 1f)
                } else {
                    1f
                }
            drawGliding(
                alpha = smoothRise(g.seen),
                tx = tx,
                ty = ty,
                scale = scale,
                pivotX = size.width * 0.5f,
                pivotY = size.height * 0.5f,
            )
        }
}

/**
 * Marks a drawn part (graph, bar track, or picture frame). While gliding, it measures at its interpolated width and height
 * on every frame while keeping its target layout footprint fixed so nothing beside it moves.
 */
@Composable
internal fun Modifier.glideDrawn(
    key: String,
    row: String = "",
    slot: String = "",
): Modifier {
    val glide = LocalCardGlide.current ?: return this
    val layer = LocalGlideLayer.current ?: return this
    val bodySlot = LocalGlideBodySlot.current
    val token = GlideId(key, row, if (slot.isEmpty()) bodySlot else "$bodySlot:$slot")
    val direction = LocalLayoutDirection.current
    val inScroll = LocalInWidgetScroll.current
    if (layer === glide.liveLayer) {
        DisposableEffect(layer, token) {
            onDispose {
                layer.liveNodes.remove(token)
                layer.parts.remove(token)
            }
        }
    }
    return this
        .onPlaced { coords ->
            glide.record(layer, token, GlideKind.DRAWN, coords, direction, 1f, cut = false, inScroll = inScroll)
        }.layout { measurable, constraints ->
            val from =
                if (glide.isGliding && layer === glide.liveLayer) {
                    glide.frame
                    glide.drawnFrom(token)
                } else {
                    null
                }
            if (from == null || !constraints.hasBoundedWidth || !constraints.hasBoundedHeight) {
                val placeable = measurable.measure(constraints)
                layout(placeable.width, placeable.height) { placeable.placeRelative(0, 0) }
            } else {
                val targetW = constraints.maxWidth
                val targetH = constraints.maxHeight
                val curW = glide.onItsWay(from.width, targetW.toFloat()).roundToInt().coerceAtLeast(0)
                val curH = glide.onItsWay(from.height, targetH.toFloat()).roundToInt().coerceAtLeast(0)
                val placeable = measurable.measure(Constraints.fixed(curW, curH))
                layout(targetW, targetH) { placeable.placeRelative(0, 0) }
            }
        }.drawWithContent {
            if (!glide.isGliding) {
                drawContent()
                return@drawWithContent
            }
            glide.frame
            glide.ensurePaired()
            if (layer !== glide.liveLayer) {
                val alpha = if (token in layer.hidden) 0f else smoothRise(layer.seen)
                drawGliding(alpha = alpha)
                return@drawWithContent
            }
            val g = glide.glides[token]
            if (g == null) {
                drawGliding(alpha = smoothRise(layer.seen))
                return@drawWithContent
            }
            val dir = if (direction == LayoutDirection.Rtl) -1f else 1f
            val tx = ((g.from.x - g.to.x) * glide.left.at).toFloat() * dir
            val ty = ((g.from.y - g.to.y) * glide.left.at).toFloat()
            drawGliding(alpha = smoothRise(g.seen), tx = tx, ty = ty)
        }
}

/** Marks a decoration (like a row hairline) that only fades with its layer and never glides. */
@Composable
internal fun Modifier.glideFadeOnly(): Modifier {
    val glide = LocalCardGlide.current ?: return this
    val layer = LocalGlideLayer.current ?: return this
    return drawWithContent {
        if (!glide.isGliding) {
            drawContent()
            return@drawWithContent
        }
        drawGliding(alpha = glide.layerAlpha(layer))
    }
}
