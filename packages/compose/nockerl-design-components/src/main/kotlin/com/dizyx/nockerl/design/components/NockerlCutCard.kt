package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.launch
import kotlin.math.max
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
 * The card owns its scrolling page when given a bounded height (such as `Modifier.fillMaxSize()`):
 * [above] scrolls away with the card, [contentPadding] frames the card, and when stacked (below
 * 980dp of its own width) closed parts fill the remaining viewport on the first frame. Inside an
 * already-scrolling container (unbounded height), the card does not scroll on its own and sizes to
 * what its parts need. Intrinsic height queries always succeed without `SubcomposeLayout`.
 *
 * @param parts the parts of the card, in order.
 * @param modifier outer modifier, typically `Modifier.fillMaxSize()` when the card is the page.
 * @param open controlled open part id, or `null` when all parts are closed. Used when [onOpenChange] is non-null.
 * @param onOpenChange called with the next open part id (or `null` on close). Omit to let the card manage its own state.
 * @param defaultOpen the part that starts open when uncontrolled.
 * @param contentPadding padding around the card (and top/bottom of the scrollable page).
 * @param above optional content standing above the card that scrolls away with it (such as `NockerlPageHead`).
 * @param scrollState [ScrollState] driving the card's own scroll when given a bounded height.
 */
@Composable
fun NockerlCutCard(
    parts: List<NockerlCutPart>,
    modifier: Modifier = Modifier,
    open: String? = null,
    onOpenChange: ((String?) -> Unit)? = null,
    defaultOpen: String? = null,
    contentPadding: PaddingValues = PaddingValues(0.dp),
    above: (@Composable () -> Unit)? = null,
    scrollState: ScrollState = rememberScrollState(),
) {
    val colors = LocalNockerlColors.current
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
    clock.scrollState = scrollState
    val viewport = remember { CutCardViewport() }
    val layoutState = remember { CutCardLayoutState(parts.size) }
    layoutState.ensureSize(parts.size)

    val latestParts by rememberUpdatedState(parts)
    val latestOpen by rememberUpdatedState(currentOpen)
    val latestIsControlled by rememberUpdatedState(isControlled)
    val latestOnOpenChange by rememberUpdatedState(onOpenChange)
    val togglePart: (String) -> Unit =
        remember {
            { id ->
                val next = if (id == latestOpen) null else id
                if (!latestIsControlled) internalOpen = next
                latestOnOpenChange?.invoke(next)
            }
        }

    LaunchedEffect(clock, scrollState) {
        clock.live {
            closingIds = emptySet()
            val settle = clock.takeSettleScroll()
            if (settle != null) {
                launch {
                    withFrameNanos {}
                    if (!scrollState.isScrollInProgress) {
                        scrollState.scrollTo(settle.roundToInt().coerceIn(0, scrollState.maxValue))
                    }
                }
            }
        }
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
    val fontFamily = MaterialTheme.typography.headlineLarge.fontFamily
    val nameStyle =
        remember(fontFamily) {
            TextStyle(
                fontFamily = fontFamily,
                fontWeight = FontWeight.ExtraLight,
                fontSize = FontSize.size28,
                lineHeight = 34.sp,
            )
        }
    val textMeasurer = rememberTextMeasurer()

    val outerPolicy = remember(viewport) { CutCardOuterMeasurePolicy(viewport) }
    val pagePolicy =
        remember(parts, currentOpen, closingIds, contentPadding, viewport, scrollState, clock, layoutState, nameStyle) {
            CutCardPageMeasurePolicy(
                parts = parts,
                openId = currentOpen,
                closingIds = closingIds,
                contentPadding = contentPadding,
                viewport = viewport,
                scrollState = scrollState,
                clock = clock,
                state = layoutState,
                textMeasurer = textMeasurer,
                nameStyle = nameStyle,
            )
        }

    fun hitStripHead(pos: Offset): Int {
        val hit =
            hitTestSlantedStrip(
                x = pos.x,
                y = pos.y,
                rects = layoutState.stripRects,
                cutPx = layoutState.cutPx,
                isRow = layoutState.isBeside,
                isRtl = layoutState.isRtl,
            )
        val currentParts = latestParts
        if (hit < 0 || hit >= currentParts.size) return -1
        if (currentParts[hit].id == latestOpen) {
            val headH = layoutState.headHeights.getOrElse(hit) { 0f }
            if (pos.y > layoutState.stripRects[hit].top + headH) return -1
        }
        return hit
    }

    Layout(
        modifier = modifier,
        measurePolicy = outerPolicy,
        content = {
            Layout(
                contents =
                    listOf(
                        { above?.invoke() },
                        {
                            CompositionLocalProvider(LocalNockerlOnTriangles provides false) {
                                parts.forEachIndexed { index, part ->
                                    val isOpen = part.id == currentOpen
                                    CutCardStrip(
                                        part = part,
                                        index = index,
                                        count = parts.size,
                                        isOpen = isOpen,
                                        showContent = isOpen || part.id in closingIds,
                                        clock = clock,
                                        layoutState = layoutState,
                                        nameStyle = nameStyle,
                                        shadowColor = shadowColor,
                                        restingBorderBrush = restingBorderBrush,
                                        onToggle = { togglePart(part.id) },
                                    )
                                }
                            }
                        },
                    ),
                modifier =
                    Modifier
                        .verticalScroll(scrollState)
                        .pointerInput(Unit) {
                            awaitEachGesture {
                                val down = awaitFirstDown(requireUnconsumed = false)
                                val startHit = hitStripHead(down.position)
                                if (startHit < 0) return@awaitEachGesture
                                val up = waitForUpOrCancellation() ?: return@awaitEachGesture
                                val endHit = hitStripHead(up.position)
                                val currentParts = latestParts
                                if (endHit == startHit && endHit in currentParts.indices) {
                                    togglePart(currentParts[endHit].id)
                                }
                            }
                        },
                measurePolicy = pagePolicy,
            )
        },
    )
}

/**
 * Vertical column for open part content that automatically draws a 1dp `cardHairline` between
 * consecutive [NockerlListItem] children (unless the lower row already draws its own divider).
 */
@Composable
internal fun CutCardContentColumn(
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

internal class CutCardStripMeasurePolicy(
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
        val isBeside = layoutState.isBeside
        val cutPx = layoutState.cutPx
        val headPx =
            layoutState.headHeights.getOrElse(index) {
                (if (isBeside) CUT_HEAD_BESIDE else CUT_HEAD_STACK).toPx()
            }
        val stripW = if (constraints.hasBoundedWidth) constraints.maxWidth else constraints.minWidth.coerceAtLeast(1)
        val stripH =
            if (constraints.hasBoundedHeight) {
                constraints.maxHeight
            } else {
                headPx.roundToInt().coerceAtLeast(constraints.minHeight).coerceAtLeast(1)
            }
        val headTargetH = if (isOpen) headPx.roundToInt().coerceAtMost(stripH) else stripH
        val headPlaceable = measurables[0].measure(Constraints.fixed(stripW, headTargetH.coerceAtLeast(1)))
        val contentPlaceable =
            if (measurables.size > 1) {
                val contentW =
                    if (isBeside) {
                        val openW =
                            if (layoutState.openBesideWidthPx > 0f) {
                                layoutState.openBesideWidthPx.roundToInt()
                            } else {
                                stripW
                            }
                        (openW - (2f * cutPx).roundToInt()).coerceAtLeast(1)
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

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int {
        val contentW = if (measurables.size > 1) measurables[1].minIntrinsicWidth(height) else 0
        return max(measurables[0].minIntrinsicWidth(height), contentW)
    }

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int {
        val contentW = if (measurables.size > 1) measurables[1].maxIntrinsicWidth(height) else 0
        return max(measurables[0].maxIntrinsicWidth(height), contentW)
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
