package com.dizyx.nockerl.design.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.size
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlCardRadius
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * One part of a [NockerlCutCard].
 *
 * @property id stable identifier passed to `open` and `onOpenChange`.
 * @property name the heading of the part.
 * @property sign a sign (an icon, drawn 48dp) or a photo (such as `NockerlAvatar`) that turns with the name.
 * @property content what stands inside the part while it is open. Not composed while closed.
 */
@Immutable
data class NockerlCutPart(
    val id: String,
    val name: String,
    val sign: @Composable () -> Unit,
    val content: @Composable () -> Unit,
)

/**
 * One card cut into parts by slanted lines (3 degrees everywhere). A closed part shows only its
 * name and its sign along the slant; tapping opens it in place, straightening both in cyan with a
 * 2dp cyan edge around its cut shape.
 *
 * Switches between stacked (below each other) and side-by-side (beside each other) at 980dp of its
 * own width, without `SubcomposeLayout`, so intrinsic height queries always succeed.
 *
 * Inside a scrolling `Column`, pass [scrollState] so the card fills the remaining height of the
 * page when stacked without counting pixels, and scrolls the opened part's head and content cleanly
 * into view.
 *
 * @param parts the parts of the card, in order.
 * @param modifier outer modifier.
 * @param open controlled open part id, or `null` when all parts are closed. Used when [onOpenChange] is non-null.
 * @param onOpenChange called with the next open part id (or `null` on close). Omit to let the card manage its own state.
 * @param defaultOpen the part that starts open when uncontrolled.
 * @param scrollState optional [ScrollState] of an enclosing scrolling page so the card fills remaining page height and keeps opened parts in view.
 */
@Composable
fun NockerlCutCard(
    parts: List<NockerlCutPart>,
    modifier: Modifier = Modifier,
    open: String? = null,
    onOpenChange: ((String?) -> Unit)? = null,
    defaultOpen: String? = null,
    scrollState: ScrollState? = null,
) {
    val colors = LocalNockerlColors.current
    val density = LocalDensity.current.density
    val isControlled = onOpenChange != null
    var internalOpen by rememberSaveable { mutableStateOf(defaultOpen) }
    val rawOpen = if (isControlled) open else internalOpen
    val currentOpen = rawOpen?.takeIf { id -> parts.any { it.id == id } }

    var closingIds by remember { mutableStateOf(emptySet<String>()) }
    var lastOpen by remember { mutableStateOf<String?>(currentOpen) }
    if (lastOpen != currentOpen) {
        val prev = lastOpen
        lastOpen = currentOpen
        if (prev != null && parts.any { it.id == prev }) {
            closingIds = closingIds + prev
        }
    }

    val clock = remember { CutCardClock() }
    val layoutState = remember { CutCardLayoutState(parts.size) }
    layoutState.ensureSize(parts.size)

    var viewportRoomPx by remember { mutableIntStateOf(0) }
    var measuredForViewportPx by remember { mutableIntStateOf(0) }
    var cardTopInScrollPx by remember { mutableFloatStateOf(0f) }
    var cardCoords by remember { mutableStateOf<LayoutCoordinates?>(null) }
    val revealScroll = remember { WidgetGridScroll() }
    var pendingRevealIndex by remember { mutableIntStateOf(-1) }
    var revealTick by remember { mutableIntStateOf(0) }

    fun toggle(id: String) {
        val next = if (id == currentOpen) null else id
        if (!isControlled) internalOpen = next
        onOpenChange?.invoke(next)
    }

    LaunchedEffect(clock) {
        clock.live {
            closingIds = emptySet()
        }
    }

    // When a part opens in stacked mode, keep its head in view and show as much of its content as fits.
    LaunchedEffect(currentOpen, revealTick) {
        val idx = parts.indexOfFirst { it.id == currentOpen }
        if (idx < 0 || layoutState.isBeside) return@LaunchedEffect
        val targetRect = layoutState.stripRects.getOrNull(idx) ?: return@LaunchedEffect
        if (targetRect.height <= 0f) return@LaunchedEffect
        if (scrollState != null && scrollState.viewportSize > 0) {
            val around = 16f * density
            val seenTop = scrollState.value.toFloat()
            val seenBottom = seenTop + scrollState.viewportSize
            val partTop = cardTopInScrollPx + targetRect.top
            val partBottom = cardTopInScrollPx + targetRect.bottom
            val above = partTop - around - seenTop
            val below = partBottom + around - seenBottom
            val by = if (above < 0f) above else min(above, max(0f, below))
            if (abs(by) > 0.5f) {
                val target = (scrollState.value + by).roundToInt().coerceIn(0, scrollState.maxValue)
                scrollState.animateScrollTo(target)
            }
        } else {
            val box =
                IntRect(
                    left = targetRect.left.roundToInt(),
                    top = targetRect.top.roundToInt(),
                    right = targetRect.right.roundToInt(),
                    bottom = targetRect.bottom.roundToInt(),
                )
            revealScroll.begins(box, density)
        }
    }

    // Recompute remaining page height inside a scrolling Column without counting pixels.
    // `verticalScroll` preserves minHeight = viewportSize on the Column, so subtracting the
    // Column's own vertical padding and the card's top offset inside the Column gives the exact
    // remaining page height on frame 1 without oscillating.
    val viewportSize = scrollState?.viewportSize ?: 0

    fun updateScrollRoom(coords: LayoutCoordinates) {
        if (scrollState == null || scrollState.viewportSize <= 0 || !coords.isAttached) return
        val vp = scrollState.viewportSize
        if (measuredForViewportPx == vp && viewportRoomPx > 0) return
        val colInner = coords.parentLayoutCoordinates
        if (colInner != null && colInner.isAttached) {
            val topInCol = colInner.localPositionOf(coords, Offset.Zero).y
            // Account for padding modifiers on the card itself (between coords and colInner)
            // plus any padding modifiers on the Column (between colInner and verticalScroll).
            var ownPad = 0f
            var cur = coords.parentCoordinates
            while (cur != null && cur !== colInner) {
                ownPad = max(ownPad, (cur.size.height - coords.size.height).toFloat())
                cur = cur.parentCoordinates
            }
            var colPad = 0f
            var colMod = colInner.parentCoordinates
            while (colMod != null && colMod.size.height != vp) {
                colPad = max(colPad, (colMod.size.height - colInner.size.height).toFloat())
                colMod = colMod.parentCoordinates
            }
            if (colMod != null && colMod.size.height == vp && colInner.size.height < vp) {
                colPad = max(colPad, (vp - colInner.size.height).toFloat())
            }
            cardTopInScrollPx = topInCol
            val available = (vp - topInCol - ownPad - colPad).roundToInt().coerceAtLeast(0)
            if (available > 0) {
                measuredForViewportPx = vp
                viewportRoomPx = available
            }
        } else {
            val topInWin = coords.positionInWindow().y
            cardTopInScrollPx = topInWin + scrollState.value
            val available = (vp - cardTopInScrollPx).roundToInt().coerceAtLeast(0)
            if (available > 0) {
                measuredForViewportPx = vp
                viewportRoomPx = available
            }
        }
    }
    LaunchedEffect(viewportSize, cardCoords) {
        cardCoords?.let(::updateScrollRoom)
    }

    val shadowColor = colors.shadowTint.copy(alpha = colors.shadowTint.alpha * NockerlShadowTintAlpha.level2)
    val restingBorderBrush =
        remember(colors.surfaceHighlight, colors.cardHairline) {
            Brush.verticalGradient(
                listOf(
                    colors.surfaceHighlight.compositeOver(colors.cardHairline),
                    colors.cardHairline,
                ),
            )
        }
    val ids = remember(parts) { parts.map { it.id } }

    val measurePolicy =
        remember(ids, currentOpen, closingIds, viewportRoomPx, clock, layoutState) {
            CutCardMeasurePolicy(
                ids = ids,
                openId = currentOpen,
                closingIds = closingIds,
                roomHighPx = viewportRoomPx,
                clock = clock,
                state = layoutState,
                onTargetOpen = { idx ->
                    if (idx >= 0 && idx != pendingRevealIndex) {
                        pendingRevealIndex = idx
                        revealTick++
                    } else if (idx < 0) {
                        pendingRevealIndex = -1
                    }
                },
            )
        }

    CompositionLocalProvider(
        LocalNockerlOnTriangles provides false,
        LocalContentColor provides colors.onCard,
    ) {
        Layout(
            content = {
                parts.forEachIndexed { i, part ->
                    val isOpen = part.id == currentOpen
                    val showContent = isOpen || part.id in closingIds
                    CutCardStrip(
                        part = part,
                        index = i,
                        count = parts.size,
                        isOpen = isOpen,
                        showContent = showContent,
                        clock = clock,
                        layoutState = layoutState,
                        onToggle = { toggle(part.id) },
                        shadowColor = shadowColor,
                        restingBorderBrush = restingBorderBrush,
                    )
                }
            },
            modifier =
                modifier
                    .fillMaxWidth()
                    .then(if (scrollState == null) revealScroll.ofGrid else Modifier)
                    .onPlaced { coords ->
                        cardCoords = coords
                        updateScrollRoom(coords)
                    }.pointerInput(parts, currentOpen, layoutState) {
                        awaitEachGesture {
                            awaitFirstDown(requireUnconsumed = true)
                            val up = waitForUpOrCancellation() ?: return@awaitEachGesture
                            if (up.isConsumed) return@awaitEachGesture
                            val hit =
                                hitTestSlantedStrip(
                                    x = up.position.x,
                                    y = up.position.y,
                                    rects = layoutState.stripRects,
                                    cutPx = layoutState.cutPx,
                                    isRow = layoutState.isBeside,
                                    isRtl = layoutState.isRtl,
                                )
                            if (hit !in parts.indices) return@awaitEachGesture
                            val isHitOpen = hit == layoutState.openIndex
                            if (isHitOpen) {
                                val r = layoutState.stripRects[hit]
                                val headH = layoutState.headHeights[hit]
                                if (up.position.y - r.top <= headH) {
                                    up.consume()
                                    toggle(parts[hit].id)
                                }
                            } else {
                                up.consume()
                                toggle(parts[hit].id)
                            }
                        }
                    },
            measurePolicy = measurePolicy,
        )
    }
}

@Composable
private fun CutCardStrip(
    part: NockerlCutPart,
    index: Int,
    count: Int,
    isOpen: Boolean,
    showContent: Boolean,
    clock: CutCardClock,
    layoutState: CutCardLayoutState,
    onToggle: () -> Unit,
    shadowColor: Color,
    restingBorderBrush: Brush,
) {
    val colors = LocalNockerlColors.current
    var isFocused by remember { mutableStateOf(false) }
    val isFirst = index == 0
    val isLast = index == count - 1
    val fontFamily = MaterialTheme.typography.headlineLarge.fontFamily

    val colorSpec = remember { tween<Color>(NockerlMotionDuration.slowMs, easing = NockerlMotionEasing.standard) }
    val wordsColor by animateColorAsState(
        targetValue = if (isOpen) colors.accentPrimary else colors.onCard,
        animationSpec = colorSpec,
        label = "cutCardWordsColor_${part.id}",
    )
    val signColor by animateColorAsState(
        targetValue = if (isOpen) colors.accentPrimary else colors.onCardMuted,
        animationSpec = colorSpec,
        label = "cutCardSignColor_${part.id}",
    )

    val stripShape =
        remember(layoutState, isFirst, isLast) {
            SlantedStripShape(
                isFirst = isFirst,
                isLast = isLast,
                cornerRadius = NockerlCardRadius,
                isRow = { layoutState.isBeside },
                cutPx = { layoutState.cutPx },
            )
        }

    val stripMeasurePolicy =
        remember(part.id, index, count, isOpen, clock, layoutState) {
            CutCardStripMeasurePolicy(
                partId = part.id,
                index = index,
                isOpen = isOpen,
                clock = clock,
                layoutState = layoutState,
            )
        }

    Layout(
        content = {
            // Child 0: focusable & TalkBack-accessible head target holding the name and 48dp sign.
            CutCardHead(
                part = part,
                index = index,
                count = count,
                isOpen = isOpen,
                clock = clock,
                layoutState = layoutState,
                wordsColor = wordsColor,
                signColor = signColor,
                fontFamily = fontFamily,
                onFocusChange = { isFocused = it },
                onToggle = onToggle,
            )
            // Child 1 (optional): content, only composed while open or fading out on close.
            if (showContent) {
                CutCardContentColumn(
                    hairline = colors.cardHairline,
                    modifier =
                        Modifier.graphicsLayer {
                            clock.frame
                            alpha = clock.strips[part.id]?.contentAlpha ?: if (isOpen) 1f else 0f
                        },
                    content = part.content,
                )
            }
        },
        modifier =
            Modifier
                .drawBehind {
                    val shadowPath =
                        stripPath(
                            width = size.width,
                            height = size.height,
                            cut = layoutState.cutPx,
                            isRow = layoutState.isBeside,
                            isFirst = isFirst,
                            isLast = isLast,
                            inset = 0f,
                            cornerRadius = NockerlCardRadius.toPx(),
                            isRtl = layoutDirection == LayoutDirection.Rtl,
                        )
                    translate(top = Elevation.level2.toPx()) {
                        drawPath(shadowPath, color = shadowColor)
                    }
                }.clip(stripShape)
                .drawWithContent {
                    val cutPx = layoutState.cutPx
                    val isRow = layoutState.isBeside
                    drawSlantedStripFrame(
                        cutPx = cutPx,
                        isRow = isRow,
                        isFirst = isFirst,
                        isLast = isLast,
                        isActive = isOpen,
                        isFocused = isFocused,
                        cornerRadiusPx = NockerlCardRadius.toPx(),
                        ringStepPx = Space.space05.toPx(),
                        accentColor = colors.accentPrimary,
                        canvasColor = colors.canvas,
                        restingBorderPx = Space.spacePx.toPx(),
                        restingBorderBrush = restingBorderBrush,
                        restingBaseColor = colors.cardSurface1,
                        innerFillColor = colors.cardSurface1,
                    )
                },
        measurePolicy = stripMeasurePolicy,
    )
}

@Composable
private fun CutCardHead(
    part: NockerlCutPart,
    index: Int,
    count: Int,
    isOpen: Boolean,
    clock: CutCardClock,
    layoutState: CutCardLayoutState,
    wordsColor: Color,
    signColor: Color,
    fontFamily: androidx.compose.ui.text.font.FontFamily?,
    onFocusChange: (Boolean) -> Unit,
    onToggle: () -> Unit,
) {
    Layout(
        content = {
            Text(
                text = part.name,
                color = wordsColor,
                fontFamily = fontFamily,
                fontWeight = FontWeight.ExtraLight,
                fontSize = FontSize.size28,
                lineHeight = 34.sp,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            Box(
                modifier = Modifier.size(CUT_SIGN_SIZE).clearAndSetSemantics {},
                contentAlignment = Alignment.Center,
            ) {
                CompositionLocalProvider(LocalContentColor provides signColor) {
                    part.sign()
                }
            }
        },
        modifier =
            Modifier
                .onFocusChanged { onFocusChange(it.isFocused) }
                .focusable()
                .onPreviewKeyEvent { event ->
                    if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                    when (event.key) {
                        Key.Enter, Key.Spacebar -> {
                            onToggle()
                            true
                        }
                        else -> false
                    }
                }.semantics(mergeDescendants = true) {
                    heading()
                    role = Role.Button
                    stateDescription = if (isOpen) "Expanded" else "Collapsed"
                    onClick(label = part.name) {
                        onToggle()
                        true
                    }
                },
    ) { measurables, constraints ->
        clock.frame
        val headW = constraints.maxWidth
        val headH = constraints.maxHeight
        val isBeside = layoutState.isBeside
        val isRtl = layoutDirection == LayoutDirection.Rtl
        val cutPx = layoutState.cutPx
        val signPx = CUT_SIGN_SIZE.roundToPx()
        val stripRect = layoutState.stripRects.getOrElse(index) { Rect.Zero }
        val stripW = if (stripRect.width > 0f) stripRect.width else headW.toFloat()
        val stripH = if (stripRect.height > 0f) stripRect.height else headH.toFloat()
        val headPx =
            layoutState.headHeights.getOrElse(index) {
                (if (isBeside) CUT_HEAD_BESIDE else CUT_HEAD_STACK).toPx()
            }

        val wordsMaxW =
            if (isBeside) {
                if (isOpen) {
                    (stripW - 2 * cutPx - 100.dp.toPx()).roundToInt().coerceAtLeast(120)
                } else {
                    (stripH - 124.dp.toPx()).roundToInt().coerceAtLeast(120)
                }
            } else {
                (stripW - 104.dp.toPx()).roundToInt().coerceAtLeast(80)
            }

        val wordsPlaceable = measurables[0].measure(Constraints(maxWidth = wordsMaxW))
        val signPlaceable = measurables[1].measure(Constraints.fixed(signPx, signPx))

        val fallbackPose =
            cutCardHeadPose(
                index = index,
                count = count,
                isBeside = isBeside,
                isOpen = isOpen,
                isRtl = isRtl,
                wide = stripW,
                high = stripH,
                stripSize = if (isBeside) stripW else stripH,
                cut = cutPx,
                headHigh = headPx,
                density = density,
            )
        val m = clock.strips[part.id]
        val wx = (m?.wx?.at ?: fallbackPose.wx).toFloat()
        val wy = (m?.wy?.at ?: fallbackPose.wy).toFloat()
        val wrDeg = (m?.wrDeg?.at ?: fallbackPose.wrDeg).toFloat()
        val sx = (m?.sx?.at ?: fallbackPose.sx).toFloat()
        val sy = (m?.sy?.at ?: fallbackPose.sy).toFloat()
        val srDeg = (m?.srDeg?.at ?: fallbackPose.srDeg).toFloat()

        layout(headW, headH) {
            val wordX = if (isRtl) wx - wordsPlaceable.width else wx
            val wordY = wy - wordsPlaceable.height * 0.5f
            wordsPlaceable.placeWithLayer(wordX.roundToInt(), wordY.roundToInt()) {
                transformOrigin = if (isRtl) TransformOrigin(1f, 0.5f) else TransformOrigin(0f, 0.5f)
                rotationZ = wrDeg
            }
            signPlaceable.placeWithLayer(
                (sx - signPlaceable.width * 0.5f).roundToInt(),
                (sy - signPlaceable.height * 0.5f).roundToInt(),
            ) {
                transformOrigin = TransformOrigin.Center
                rotationZ = srDeg
            }
        }
    }
}

private class CutCardStripMeasurePolicy(
    private val partId: String,
    private val index: Int,
    private val isOpen: Boolean,
    private val clock: CutCardClock,
    private val layoutState: CutCardLayoutState,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        clock.frame
        val stripW = constraints.maxWidth
        val stripH = constraints.maxHeight
        val isBeside = layoutState.isBeside
        val cutPx = layoutState.cutPx
        val headPx =
            layoutState.headHeights.getOrElse(index) {
                (if (isBeside) CUT_HEAD_BESIDE else CUT_HEAD_STACK).toPx()
            }
        val headTargetH = if (isOpen) headPx.roundToInt().coerceAtMost(stripH) else stripH
        val headPlaceable = measurables[0].measure(Constraints.fixed(stripW, headTargetH.coerceAtLeast(1)))
        val contentPlaceable =
            if (measurables.size > 1) {
                val contentW =
                    if (isBeside) {
                        val openTargetW = clock.strips[partId]?.sizeTo?.roundToInt() ?: stripW
                        (openTargetW - (2f * cutPx).roundToInt()).coerceAtLeast(1)
                    } else {
                        stripW
                    }
                measurables[1].measure(Constraints(minWidth = contentW, maxWidth = contentW))
            } else {
                null
            }
        return layout(stripW, stripH) {
            headPlaceable.place(0, 0)
            if (contentPlaceable != null) {
                val cx = if (isBeside) cutPx.roundToInt() else 0
                contentPlaceable.place(cx, headPx.roundToInt())
            }
        }
    }

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = intrinsicHeight(measurables, width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = intrinsicHeight(measurables, width)

    private fun IntrinsicMeasureScope.intrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int {
        val headPx =
            layoutState.headHeights.getOrElse(index) {
                (if (layoutState.isBeside) CUT_HEAD_BESIDE else CUT_HEAD_STACK).toPx()
            }
        val contentH = if (measurables.size > 1) measurables[1].maxIntrinsicHeight(width) else 0
        return headPx.roundToInt() + contentH
    }
}

/**
 * Vertical column for open part content that automatically draws a 1dp `cardHairline` between
 * consecutive [NockerlListItem] children (unless the lower row already draws its own divider).
 */
@Composable
private fun CutCardContentColumn(
    hairline: Color,
    modifier: Modifier = Modifier,
    content: @Composable () -> Unit,
) {
    val dividers = remember { mutableListOf<Pair<Int, Float>>() }
    Layout(
        content = content,
        modifier =
            modifier.drawWithContent {
                drawContent()
                val stroke = Space.spacePx.toPx()
                for ((y, alpha) in dividers) {
                    drawRect(
                        color = hairline.copy(alpha = hairline.alpha * alpha),
                        topLeft = Offset(0f, y.toFloat()),
                        size = Size(size.width, stroke),
                    )
                }
            },
    ) { measurables, constraints ->
        val childConstraints = constraints.copy(minHeight = 0, maxHeight = Constraints.Infinity)
        val placeables = measurables.map { it.measure(childConstraints) }
        dividers.clear()
        var y = 0
        var prevWasListItem = false
        for (i in placeables.indices) {
            val data = measurables[i].parentData as? ListItemParentData
            if (data != null && prevWasListItem && !data.hasOwnDivider) {
                dividers += y to if (data.enabled) 1f else 0.55f
            }
            y += placeables[i].height
            prevWasListItem = data != null
        }
        val w = placeables.maxOfOrNull { it.width } ?: constraints.minWidth
        layout(w.coerceIn(constraints.minWidth, constraints.maxWidth), y) {
            var cy = 0
            for (p in placeables) {
                p.place(0, cy)
                cy += p.height
            }
        }
    }
}

private class CutCardMeasurePolicy(
    private val ids: List<String>,
    private val openId: String?,
    private val closingIds: Set<String>,
    private val roomHighPx: Int,
    private val clock: CutCardClock,
    private val state: CutCardLayoutState,
    private val onTargetOpen: (Int) -> Unit,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        clock.frame
        val count = measurables.size
        if (count == 0) return layout(constraints.minWidth, constraints.minHeight) {}

        val totalWidth =
            if (constraints.hasBoundedWidth) {
                constraints.maxWidth
            } else {
                CUT_AT_THE_SIDE.roundToPx()
            }
        val isBeside = totalWidth >= CUT_AT_THE_SIDE.roundToPx()
        val isRtl = layoutDirection == LayoutDirection.Rtl
        val openIndex = ids.indexOf(openId)
        val cutPx = slantedCutPx(CUT_ANGLE_RAD, if (isBeside) CUT_BESIDE_HIGH.toPx() else totalWidth.toFloat())
        val gapPx = STRIP_GAP.toPx()
        val overlapPx = max(0f, cutPx - gapPx)

        val modeChanged = clock.initialized && clock.isBeside != isBeside
        state.isBeside = isBeside
        state.isRtl = isRtl
        state.cutPx = cutPx
        state.openIndex = openIndex

        val baseHeadPx = (if (isBeside) CUT_HEAD_BESIDE else CUT_HEAD_STACK).toPx()
        val baseLeastPx = CUT_LEAST_STACK.toPx()
        // Account for wrapped 2-line headings at large font scales (>1.0).
        val scaledWordsH = (34f * fontScale.coerceAtLeast(1f) * density)
        val headPx = max(baseHeadPx, if (fontScale > 1.2f) scaledWordsH * 1.5f + 24f * density else baseHeadPx)
        val leastPerStrip =
            FloatArray(count) {
                max(
                    baseLeastPx,
                    if (fontScale >
                        1.2f
                    ) {
                        scaledWordsH * 1.4f + 18f * density
                    } else {
                        baseLeastPx
                    },
                )
            }
        for (i in 0 until count) state.headHeights[i] = headPx

        // Compute open strip content height via intrinsic measurement so target heights are exact on frame 1.
        val openContentH =
            if (openIndex >= 0) {
                val probeWidth =
                    if (isBeside) {
                        val closedCount = (count - 1).coerceAtLeast(0)
                        val most = totalWidth + closedCount * overlapPx
                        val closedW =
                            if (closedCount > 0) {
                                min(CUT_CLOSED_BESIDE.toPx(), max(64.dp.toPx(), (most - 200.dp.toPx()) / closedCount))
                            } else {
                                most
                            }
                        (most - closedCount * closedW - 2f * cutPx).roundToInt().coerceAtLeast(1)
                    } else {
                        totalWidth
                    }
                val intrinsic = measurables[openIndex].maxIntrinsicHeight(probeWidth)
                (intrinsic - headPx.roundToInt()).coerceAtLeast(0).toFloat()
            } else {
                0f
            }

        val pageRoom =
            when {
                isBeside -> 0f
                roomHighPx > 0 -> roomHighPx.toFloat()
                constraints.hasBoundedHeight -> constraints.maxHeight.toFloat()
                constraints.minHeight > 0 -> constraints.minHeight.toFloat()
                else -> 0f
            }

        val targets =
            cutCardStripSizes(
                count = count,
                openIndex = openIndex,
                isBeside = isBeside,
                wide = totalWidth.toFloat(),
                roomHigh = pageRoom,
                openContentHigh = openContentH,
                headHigh = headPx,
                leastStackPerStrip = leastPerStrip,
                density = density,
            )

        // Compute target head poses for each strip.
        val poses =
            List(count) { i ->
                cutCardHeadPose(
                    index = i,
                    count = count,
                    isBeside = isBeside,
                    isOpen = i == openIndex,
                    isRtl = isRtl,
                    wide = totalWidth.toFloat(),
                    high = targets.cardHigh,
                    stripSize = targets.sizes[i],
                    cut = cutPx,
                    headHigh = headPx,
                    density = density,
                )
            }

        val openChanged = clock.initialized && clock.lastOpenId != openId
        clock.lastOpenId = openId
        if (!clock.initialized || modeChanged || openChanged || !clock.isAnimating) {
            clock.retarget(
                ids = ids,
                sizes = targets.sizes,
                poses = poses,
                openId = openId,
                closingIds = closingIds,
                cardHighTarget = targets.cardHigh.toDouble(),
                beside = isBeside,
                animate = !modeChanged && openChanged,
            )
        }
        onTargetOpen(openIndex)

        if (isBeside) {
            val curH =
                clock.cardHigh.at
                    .roundToInt()
                    .coerceAtLeast(CUT_BESIDE_HIGH.roundToPx())
            val widths = IntArray(count)
            val xs = IntArray(count)
            var cursor = 0f
            for (i in 0 until count) {
                val rawW = (clock.strips[ids[i]]?.size?.at ?: targets.sizes[i].toDouble()).toFloat()
                val x = cursor.roundToInt()
                val w =
                    if (i == count - 1) {
                        (totalWidth - x).coerceAtLeast(1)
                    } else {
                        rawW.roundToInt().coerceAtLeast(1)
                    }
                xs[i] = if (isRtl) totalWidth - x - w else x
                widths[i] = w
                cursor += rawW - overlapPx
                state.stripRects[i] = Rect(xs[i].toFloat(), 0f, (xs[i] + w).toFloat(), curH.toFloat())
            }
            val placeables = List(count) { i -> measurables[i].measure(Constraints.fixed(widths[i], curH)) }
            return layout(totalWidth, curH.coerceIn(constraints.minHeight, constraints.maxHeight)) {
                for (i in 0 until count) placeables[i].place(xs[i], 0)
            }
        } else {
            val heights = IntArray(count)
            val ys = IntArray(count)
            var cursor = 0f
            for (i in 0 until count) {
                val rawH = (clock.strips[ids[i]]?.size?.at ?: targets.sizes[i].toDouble()).toFloat()
                val y = cursor.roundToInt()
                val h = rawH.roundToInt().coerceAtLeast(1)
                ys[i] = y
                heights[i] = h
                cursor += rawH - overlapPx
                state.stripRects[i] = Rect(0f, y.toFloat(), totalWidth.toFloat(), (y + h).toFloat())
            }
            val totalH = (ys[count - 1] + heights[count - 1]).coerceIn(constraints.minHeight, constraints.maxHeight)
            val placeables = List(count) { i -> measurables[i].measure(Constraints.fixed(totalWidth, heights[i])) }
            return layout(totalWidth, totalH) {
                for (i in 0 until count) placeables[i].place(0, ys[i])
            }
        }
    }

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = intrinsicHeightFor(measurables, width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = intrinsicHeightFor(measurables, width)

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = 0

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = CUT_AT_THE_SIDE.roundToPx()

    private fun IntrinsicMeasureScope.intrinsicHeightFor(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int {
        val count = measurables.size
        if (count == 0) return 0
        val w = if (width == Constraints.Infinity || width <= 0) CUT_AT_THE_SIDE.roundToPx() else width
        val isBeside = w >= CUT_AT_THE_SIDE.roundToPx()
        val openIndex = ids.indexOf(openId)
        val cutPx = slantedCutPx(CUT_ANGLE_RAD, if (isBeside) CUT_BESIDE_HIGH.toPx() else w.toFloat())
        val gapPx = STRIP_GAP.toPx()
        val overlapPx = max(0f, cutPx - gapPx)
        val baseHeadPx = (if (isBeside) CUT_HEAD_BESIDE else CUT_HEAD_STACK).toPx()
        val baseLeastPx = CUT_LEAST_STACK.toPx()
        val scaledWordsH = (34f * fontScale.coerceAtLeast(1f) * density)
        val headPx = max(baseHeadPx, if (fontScale > 1.2f) scaledWordsH * 1.5f + 24f * density else baseHeadPx)
        val leastPerStrip =
            FloatArray(count) {
                max(
                    baseLeastPx,
                    if (fontScale >
                        1.2f
                    ) {
                        scaledWordsH * 1.4f + 18f * density
                    } else {
                        baseLeastPx
                    },
                )
            }
        val openContentH =
            if (openIndex >= 0) {
                val probeW =
                    if (isBeside) {
                        val closedCount = (count - 1).coerceAtLeast(0)
                        val most = w + closedCount * overlapPx
                        val closedW =
                            if (closedCount > 0) {
                                min(CUT_CLOSED_BESIDE.toPx(), max(64.dp.toPx(), (most - 200.dp.toPx()) / closedCount))
                            } else {
                                most
                            }
                        (most - closedCount * closedW - 2f * cutPx).roundToInt().coerceAtLeast(1)
                    } else {
                        w
                    }
                (measurables[openIndex].maxIntrinsicHeight(probeW) - headPx.roundToInt()).coerceAtLeast(0).toFloat()
            } else {
                0f
            }
        val targets =
            cutCardStripSizes(
                count = count,
                openIndex = openIndex,
                isBeside = isBeside,
                wide = w.toFloat(),
                roomHigh = 0f,
                openContentHigh = openContentH,
                headHigh = headPx,
                leastStackPerStrip = leastPerStrip,
                density = density,
            )
        if (isBeside) {
            return targets.cardHigh.roundToInt().coerceAtLeast(CUT_BESIDE_HIGH.roundToPx())
        }
        var cursor = 0f
        var lastY = 0
        var lastH = 0
        for (i in 0 until count) {
            val rawH = targets.sizes[i]
            lastY = cursor.roundToInt()
            lastH = rawH.roundToInt().coerceAtLeast(1)
            cursor += rawH - overlapPx
        }
        return lastY + lastH
    }
}
