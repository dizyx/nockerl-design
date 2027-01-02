package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.focusProperties
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.TileMode
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * Overlay painted above everything in [NockerlSessionChipsBar] while panel rows fly into their new session chips.
 * Purely visual: hidden from TalkBack, unfocusable, and ignores all pointer events. Never recomposes per frame.
 */
@Composable
internal fun ForkFlightOverlay(
    controller: ForkFlightController,
    sessions: List<NockerlSession>,
    open: String,
    isTight: Boolean,
    modifier: Modifier = Modifier,
) {
    val items = controller.items
    if (items.isEmpty()) return
    val colors = LocalNockerlColors.current
    val sessionById = sessions.associateBy { it.id }

    Layout(
        content = {
            for (item in items) {
                val session = sessionById[item.sessionId] ?: continue
                key(item.sessionId) {
                    FlyingRowItem(
                        item = item,
                        session = session,
                        selected = session.id == open,
                        isTight = isTight,
                        controller = controller,
                        colors = colors,
                    )
                }
            }
        },
        modifier = modifier.clearAndSetSemantics {}.focusProperties { canFocus = false },
    ) { measurables, constraints ->
        val w = if (constraints.hasBoundedWidth) constraints.maxWidth.coerceAtLeast(1) else 1
        val h = if (constraints.hasBoundedHeight) constraints.maxHeight.coerceAtLeast(1) else 1
        val placeables = measurables.map { it.measure(Constraints.fixed(w, h)) }
        layout(w, h) {
            for (p in placeables) p.place(0, 0)
        }
    }
}

@Composable
private fun FlyingRowItem(
    item: CapturedFlightItem,
    session: NockerlSession,
    selected: Boolean,
    isTight: Boolean,
    controller: ForkFlightController,
    colors: NockerlColors,
) {
    val (toBg, toBorderColor) = chipGroundColors(selected, colors)
    val toBorderWidthDp = if (selected) NockerlBorder.widthSelection else 1.dp
    val shadowOffsetDp = if (selected) Elevation.level2 else Elevation.level1
    val shadowAlpha = if (selected) NockerlShadowTintAlpha.level2 else NockerlShadowTintAlpha.level1
    val clipPathObj = remember { Path() }
    val layerPaint = remember { Paint() }

    Layout(
        content = {
            Box(Modifier.clearAndSetSemantics {}.focusProperties { canFocus = false }) {
                SessionChipContent(
                    session = session,
                    selected = selected,
                    isTight = isTight,
                )
            }
        },
        modifier =
            Modifier.drawWithContent {
                val x = controller.progress.coerceIn(0f, 1f)
                val bar = controller.barCoords?.takeIf { it.isAttached } ?: return@drawWithContent
                val frame = controller.frameFor(item, x, layoutDirection) ?: return@drawWithContent
                if (frame.hidden || frame.width < 0.5f || frame.height < 0.5f) return@drawWithContent

                val barOrigin = bar.localToWindow(Offset.Zero)
                val left = frame.left - barOrigin.x
                val top = frame.top - barOrigin.y
                val boxW = frame.width
                val boxH = frame.height

                val drawItem: ContentDrawScope.() -> Unit = {
                    val toRadius = min(boxW, boxH) / 2f
                    val radius = mix(item.fromRadiusPx, toRadius, x).coerceIn(0f, toRadius)
                    val corner = CornerRadius(radius, radius)
                    val borderW = mix(item.fromBorderWidthPx, toBorderWidthDp.toPx(), x)
                    val ground = lerp(item.fromBg, toBg, x)
                    val borderColor = lerp(item.fromBorderColor, toBorderColor, x)

                    // 1. Hard drop shadow below, fading in from 0 (sunken) to full chip shadow at x=1.
                    val dropAlpha = colors.shadowTint.alpha * shadowAlpha * x
                    if (dropAlpha > 0.001f) {
                        drawRoundRect(
                            color = colors.shadowTint.copy(alpha = dropAlpha),
                            topLeft = Offset(left, top + shadowOffsetDp.toPx()),
                            size = Size(boxW, boxH),
                            cornerRadius = corner,
                        )
                    }

                    // 2. Clipped interior: solid ground, morphing tint, row snapshot, chip content, shades, border.
                    clipPathObj.reset()
                    clipPathObj.addRoundRect(RoundRect(left, top, left + boxW, top + boxH, corner))
                    clipPath(clipPathObj) {
                        // Solid backing guarantees nothing of the chat behind it can ever shine through.
                        drawRect(color = colors.chromeSurface, topLeft = Offset(left, top), size = Size(boxW, boxH))
                        drawRect(color = ground, topLeft = Offset(left, top), size = Size(boxW, boxH))

                        val fromOp = rowContentOpacity(x.toDouble()).toFloat()
                        val rowLayer = item.rowLayer
                        if (rowLayer != null && fromOp > 0.001f) {
                            val dx =
                                if (layoutDirection == LayoutDirection.Rtl) {
                                    boxW - item.rowWidthPx + item.contentOffsetRightPx
                                } else {
                                    item.contentOffsetLeftPx
                                }
                            val dy = item.contentOffsetTopPx
                            translate(left = left + dx, top = top + dy) {
                                rowLayer.alpha = fromOp
                                drawLayer(rowLayer)
                            }
                        }

                        val toOp = chipContentOpacity(x.toDouble()).toFloat()
                        if (toOp > 0.001f) {
                            this@drawWithContent.drawContent()
                        }

                        if (borderW > 0.01f && borderColor.alpha > 0.001f) {
                            val half = borderW / 2f
                            val strokeRadius = max(0f, radius - half)
                            drawRoundRect(
                                color = borderColor,
                                topLeft = Offset(left + half, top + half),
                                size = Size(max(0f, boxW - borderW), max(0f, boxH - borderW)),
                                cornerRadius = CornerRadius(strokeRadius, strokeRadius),
                                style = Stroke(width = borderW),
                            )
                        }

                        // Recessed inner top shade fades out with (1 - x), drawn after border just like WellChrome.
                        val recessAlpha = colors.shadowTint.alpha * RECESSED_ALPHA * (1f - x)
                        if (recessAlpha > 0.001f) {
                            val recessDepth = 2.dp.toPx().coerceAtLeast(1f)
                            drawRect(
                                brush =
                                    Brush.verticalGradient(
                                        colors = listOf(colors.shadowTint.copy(alpha = recessAlpha), Color.Transparent),
                                        startY = top,
                                        endY = top + recessDepth,
                                        tileMode = TileMode.Clamp,
                                    ),
                                topLeft = Offset(left, top),
                                size = Size(boxW, recessDepth),
                            )
                        }

                        // Top catch-light fades in with x, drawn after border just like NockerlSessionChip.
                        val litAlpha = colors.surfaceHighlight.alpha * x
                        if (litAlpha > 0.001f) {
                            val litThick = 1.dp.toPx().coerceAtLeast(1f)
                            drawRect(
                                brush =
                                    Brush.verticalGradient(
                                        colors =
                                            listOf(
                                                colors.surfaceHighlight.copy(alpha = litAlpha),
                                                Color.Transparent,
                                            ),
                                        startY = top,
                                        endY = top + litThick,
                                        tileMode = TileMode.Clamp,
                                    ),
                                topLeft = Offset(left, top),
                                size = Size(boxW, litThick),
                            )
                        }
                    }
                }

                if (frame.cutLeft > 0f || frame.cutRight > 0f) {
                    val pad = 20.dp.toPx()
                    val bounds = Rect(left - pad, top - pad, left + boxW + pad, top + boxH + pad)
                    drawContext.canvas.saveLayer(bounds, layerPaint)
                    try {
                        clipRect(
                            left = left + frame.cutLeft,
                            top = top - pad,
                            right = left + boxW - frame.cutRight,
                            bottom = top + boxH + pad,
                        ) {
                            this@drawWithContent.drawItem()
                            val fadePx = EDGE_FADE_DP.toPx()
                            if (frame.cutRight > 0f && frame.cutLeft <= 0f) {
                                val visEnd = left + max(0f, boxW - frame.cutRight)
                                val fadeStart = visEnd - fadePx
                                drawRect(
                                    brush =
                                        Brush.horizontalGradient(
                                            0f to Color.Black,
                                            1f to Color.Transparent,
                                            startX = fadeStart,
                                            endX = visEnd,
                                        ),
                                    topLeft = Offset(fadeStart, top - pad),
                                    size = Size(fadePx, boxH + 2 * pad),
                                    blendMode = BlendMode.DstIn,
                                )
                            } else if (frame.cutLeft > 0f && frame.cutRight <= 0f) {
                                val visStart = left + max(0f, frame.cutLeft)
                                val fadeEnd = visStart + fadePx
                                drawRect(
                                    brush =
                                        Brush.horizontalGradient(
                                            0f to Color.Transparent,
                                            1f to Color.Black,
                                            startX = visStart,
                                            endX = fadeEnd,
                                        ),
                                    topLeft = Offset(visStart, top - pad),
                                    size = Size(fadePx, boxH + 2 * pad),
                                    blendMode = BlendMode.DstIn,
                                )
                            }
                        }
                    } finally {
                        drawContext.canvas.restore()
                    }
                } else {
                    drawItem()
                }
            },
    ) { measurables, constraints ->
        val chip = measurables.single().measure(Constraints())
        val w = if (constraints.hasBoundedWidth) constraints.maxWidth.coerceAtLeast(1) else 1
        val h = if (constraints.hasBoundedHeight) constraints.maxHeight.coerceAtLeast(1) else 1
        layout(w, h) {
            val x = controller.progress.coerceIn(0f, 1f)
            val bar = controller.barCoords?.takeIf { it.isAttached } ?: return@layout
            val frame = controller.frameFor(item, x, layoutDirection) ?: return@layout
            if (frame.hidden) return@layout
            val barOrigin = bar.localToWindow(Offset.Zero)
            val chipX =
                if (layoutDirection == LayoutDirection.Rtl) {
                    (frame.right - barOrigin.x - chip.width).roundToInt()
                } else {
                    (frame.left - barOrigin.x).roundToInt()
                }
            val chipY = (frame.top - barOrigin.y + (frame.height - chip.height) / 2f).roundToInt()
            val op = chipContentOpacity(x.toDouble()).toFloat()
            chip.placeWithLayer(chipX, chipY) { alpha = op }
        }
    }
}

private const val RECESSED_ALPHA = 0.45f
private val EDGE_FADE_DP = 30.dp
