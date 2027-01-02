package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.border
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.ParentDataModifierNode
import androidx.compose.ui.platform.InspectorInfo
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCardShape
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.launch

/** Whether a part stands in a [NockerlWidget] that somebody has made larger. Then lists show all rows and scroll. */
internal val LocalWidgetIsLarge = staticCompositionLocalOf { false }

/** Which shape the enclosing [NockerlWidget] has in its grid right now, or `null` outside of a grid. */
internal val LocalWidgetShape = staticCompositionLocalOf<NockerlWidgetShape?> { null }

/**
 * Tracks how far a row inside a large card is open (0..1) so a graph above the list shrinks smoothly along with it.
 * Rows register lambdas that read their animation `State<Float>` directly so graphs observe the spring in layout
 * without triggering recomposition or lagging a frame behind.
 */
@Stable
internal class WidgetRowOpening {
    private val sources = mutableStateListOf<() -> Float>()

    fun register(part: () -> Float): () -> Unit {
        sources.add(part)
        return { sources.remove(part) }
    }

    fun currentPart(): Float {
        var sum = 0f
        for (i in sources.indices) sum += sources[i]()
        return sum.coerceIn(0f, 1f)
    }
}

internal val LocalWidgetRowOpening = staticCompositionLocalOf<WidgetRowOpening?> { null }

/** Exposes the enclosing large card's scroll state and viewport coordinates so an opening row can scroll into sight. */
@Stable
internal class WidgetScrollHost(
    val state: ScrollState,
) {
    var viewport: LayoutCoordinates? = null
    var pinnedTopPx: Int = 0
}

internal val LocalWidgetScroll = staticCompositionLocalOf<WidgetScrollHost?> { null }

/** Marks a graph passed directly into [NockerlWidget] content so large-card layout can size and shrink it above a list. */
internal enum class WidgetGraphKind { PEAKS, MARKS }

internal fun Modifier.widgetGraphKind(kind: WidgetGraphKind): Modifier = then(WidgetGraphKindElement(kind))

private data class WidgetGraphKindElement(
    val kind: WidgetGraphKind,
) : ModifierNodeElement<WidgetGraphKindNode>() {
    override fun create() = WidgetGraphKindNode(kind)

    override fun update(node: WidgetGraphKindNode) {
        node.kind = kind
    }

    override fun InspectorInfo.inspectableProperties() {
        name = "widgetGraphKind"
        properties["kind"] = kind
    }
}

private class WidgetGraphKindNode(
    var kind: WidgetGraphKind,
) : Modifier.Node(),
    ParentDataModifierNode {
    override fun Density.modifyParentData(parentData: Any?): Any = kind
}

/** So much of an edge of a list fades in a large card, as long as there is more behind it. */
internal val WIDGET_FADES = 26.dp

/** Holds the scroll viewport height captured in the outer layout pass so the inner list knows it on frame 0. */
private class ViewportHeight {
    var px: Int = 0
}

/**
 * Wraps the lists of a [NockerlWidget]. In a large card it scrolls vertically, fades at each edge while there is more
 * behind it, and answers the keyboard. In any other card it does nothing at all.
 *
 * @param title what a screen reader calls it when the keyboard stops at it.
 * @param side horizontal padding inside the scroll viewport so content aligns with the card head while fading to the edge.
 * @param low bottom padding below the last item inside the scroll content.
 * @param scrollState how far the list is scrolled.
 * @param isHeading marks which children are section headings, so extra room goes only to the first list.
 * @param maxHeightOf optional upper limit on how high a child may grow when sharing free room, in pixels.
 */
@Composable
internal fun WidgetScroll(
    title: String,
    side: Dp,
    low: Dp,
    scrollState: ScrollState,
    isHeading: List<Boolean>,
    maxHeightOf: List<Int?>,
    modifier: Modifier = Modifier,
    rowOpening: WidgetRowOpening? = null,
    content: @Composable () -> Unit,
) {
    val isLarge = LocalWidgetIsLarge.current
    if (!isLarge) {
        Layout(
            contents = listOf(content),
            modifier = modifier,
            measurePolicy = remember { SmallInsidePolicy() },
        )
        return
    }
    val glide = LocalCardGlide.current
    val layer = LocalGlideLayer.current
    val isGliding = glide != null && glide.isGliding && layer === glide.liveLayer
    val lowPxInt = with(LocalDensity.current) { low.roundToPx() }
    val scrolls by remember(scrollState, lowPxInt) {
        derivedStateOf { scrollState.maxValue in (lowPxInt + 1)..<Int.MAX_VALUE }
    }
    val touches = remember { MutableInteractionSource() }
    val isFocused by touches.collectIsFocusedAsState()
    val scope = rememberCoroutineScope()
    val accent = LocalNockerlColors.current.accentPrimary
    val viewportHeight = remember { ViewportHeight() }
    val scrollHost = remember(scrollState) { WidgetScrollHost(scrollState) }

    val fade =
        Modifier
            .graphicsLayer {
                compositingStrategy = if (isGliding) CompositingStrategy.Auto else CompositingStrategy.Offscreen
            }.drawWithContent {
                drawContent()
                if (isGliding || !scrolls) return@drawWithContent
                val edge = WIDGET_FADES.toPx()
                val lowPx = low.toPx()
                val gone = (scrollState.value / edge).coerceIn(0f, 1f)
                val more = ((scrollState.maxValue - lowPx - scrollState.value) / edge).coerceIn(0f, 1f)
                val topY = scrollHost.pinnedTopPx.toFloat()
                if (gone > 0f) {
                    val high = gone * edge
                    drawRect(
                        brush = Brush.verticalGradient(listOf(Color.Transparent, Color.Black), topY, topY + high),
                        topLeft = Offset(0f, topY),
                        size = Size(size.width, high),
                        blendMode = BlendMode.DstIn,
                    )
                }
                if (more > 0f) {
                    val high = more * edge
                    val from = size.height - high
                    drawRect(
                        brush = Brush.verticalGradient(listOf(Color.Black, Color.Transparent), from, size.height),
                        topLeft = Offset(0f, from),
                        size = Size(size.width, high),
                        blendMode = BlendMode.DstIn,
                    )
                }
            }
    val keys =
        Modifier
            .then(
                if (isFocused && scrolls) {
                    Modifier.padding(Space.space1).border(Space.space05, accent, NockerlCardShape)
                } else {
                    Modifier
                },
            ).then(if (scrolls) Modifier.semantics { contentDescription = title } else Modifier)
            .onKeyEvent { event ->
                if (event.type != KeyEventType.KeyDown || !scrolls) return@onKeyEvent false
                when (event.key) {
                    Key.DirectionDown -> {
                        if (!scrollState.canScrollForward) return@onKeyEvent false
                        scope.launch { scrollState.animateScrollBy(KEY_STEP * scrollState.viewportSize) }
                        true
                    }
                    Key.DirectionUp -> {
                        if (!scrollState.canScrollBackward) return@onKeyEvent false
                        scope.launch { scrollState.animateScrollBy(-KEY_STEP * scrollState.viewportSize) }
                        true
                    }
                    Key.PageDown -> {
                        if (!scrollState.canScrollForward) return@onKeyEvent false
                        scope.launch { scrollState.animateScrollBy(scrollState.viewportSize.toFloat()) }
                        true
                    }
                    Key.PageUp -> {
                        if (!scrollState.canScrollBackward) return@onKeyEvent false
                        scope.launch { scrollState.animateScrollBy(-scrollState.viewportSize.toFloat()) }
                        true
                    }
                    Key.MoveHome -> {
                        scope.launch { scrollState.scrollTo(0) }
                        true
                    }
                    Key.MoveEnd -> {
                        scope.launch { scrollState.scrollBy(scrollState.maxValue.toFloat()) }
                        true
                    }
                    else -> false
                }
            }.focusable(enabled = scrolls, interactionSource = touches)

    val fadePx = with(LocalDensity.current) { WIDGET_FADES.toPx() }
    val viewport =
        Modifier.onPlaced { coords ->
            scrollHost.viewport = coords
            if (glide != null && layer === glide.liveLayer) glide.recordScroll(coords, scrollState, fadePx)
        }
    val captureViewport =
        Modifier.layout { measurable, constraints ->
            viewportHeight.px = if (constraints.hasBoundedHeight) constraints.maxHeight else 0
            val placeable = measurable.measure(constraints)
            layout(placeable.width, placeable.height) { placeable.placeRelative(0, 0) }
        }
    Box(
        modifier =
            modifier
                .then(captureViewport)
                .then(viewport)
                .then(fade)
                .then(keys),
        propagateMinConstraints = true,
    ) {
        CompositionLocalProvider(LocalInWidgetScroll provides true, LocalWidgetScroll provides scrollHost) {
            Layout(
                contents = listOf(content),
                modifier = Modifier.verticalScroll(scrollState),
                measurePolicy =
                    remember(side, low, isHeading, maxHeightOf, viewportHeight, rowOpening, scrollHost) {
                        LargeScrollContentLayout(
                            side,
                            low,
                            isHeading,
                            maxHeightOf,
                            viewportHeight,
                            rowOpening,
                            scrollHost,
                        )
                    },
            )
        }
    }
}

/** In a small card, the single body gets all of the room. */
private class SmallInsidePolicy : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val children = parts.single()
        if (children.isEmpty()) return IntSize(if (width == Constraints.Infinity) 0 else width, high.first)
        val wide = if (width == Constraints.Infinity) children.maxOf { it.wanted } else width
        var y = 0
        for ((i, child) in children.withIndex()) {
            val left = (high.first - y).coerceAtLeast(0)..high.last.without(y)
            if (children.size == 1 && left.first == left.last) {
                child.fill(IntSize(wide, left.first))
            } else {
                child.across(wide, if (i == children.lastIndex) left else 0..left.last)
            }
            child.at(0, y)
            y += child.height
        }
        return IntSize(wide, y.coerceIn(high))
    }
}

/**
 * Arranges the bodies inside a large card's scroll area. The first list gets what the others leave free, up to its own
 * limit. Whatever is free after that stays below all of them, and never between two lists.
 */
private class LargeScrollContentLayout(
    private val side: Dp,
    private val low: Dp,
    private val isHeading: List<Boolean>,
    private val maxHeightOf: List<Int?>,
    private val viewportHeight: ViewportHeight,
    private val rowOpening: WidgetRowOpening?,
    private val scrollHost: WidgetScrollHost,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val children = parts.single()
        val padSide = side.roundToPx()
        val padLow = low.roundToPx()
        val inner =
            if (width == Constraints.Infinity) {
                children.maxOfOrNull { it.wanted } ?: 0
            } else {
                width.without(2 * padSide)
            }
        val firstNonGraph = children.indexOfFirst { it.parentData !is WidgetGraphKind }
        if (firstNonGraph > 0) {
            val openPart = rowOpening?.currentPart() ?: 0f
            val marksH = MARKS_MULTI.shrunkWith(openPart).roundToPx()
            val peaksMin = PEAKS_ABOVE_MIN.shrunkWith(openPart).roundToPx()
            val peaksMax = PEAKS_ABOVE_MAX.roundToPx()
            val gap = Space.space2.roundToPx()
            val isReal = children.any(Part::isReal)
            val viewport = if (isReal && viewportHeight.px > 0) viewportHeight.px else high.first
            val restNatural = (firstNonGraph until children.size).sumOf { children[it].heightIn(inner) }
            var usedFixed = 0
            val peakIndices = mutableListOf<Int>()
            for (i in 0 until firstNonGraph) {
                when (children[i].parentData as WidgetGraphKind) {
                    WidgetGraphKind.MARKS -> usedFixed += children[i].fill(IntSize(inner, marksH)).height
                    WidgetGraphKind.PEAKS -> peakIndices += i
                }
            }
            if (peakIndices.isNotEmpty()) {
                val freeForPeaks =
                    if (viewport > 0) {
                        (viewport - usedFixed - gap - padLow - restNatural).coerceAtLeast(0)
                    } else {
                        peaksMax * peakIndices.size
                    }
                val each = (freeForPeaks / peakIndices.size).coerceIn(peaksMin, peaksMax)
                for (i in peakIndices) {
                    children[i].fill(IntSize(inner, each))
                    usedFixed += each
                }
            }
            var y = 0
            for (i in 0 until firstNonGraph) {
                val graphY = y
                // Pin leading graphs at the top of the card while the list below scrolls underneath.
                children[i].atDynamic(zIndex = 1f) { IntOffset(padSide, scrollHost.state.value + graphY) }
                y += children[i].height
            }
            y += gap
            val listTop = y
            if (isReal) scrollHost.pinnedTopPx = listTop
            for (i in firstNonGraph until children.size) {
                children[i].across(inner)
                val rowY = y
                children[i].at(
                    padSide,
                    rowY,
                    zIndex = 0f,
                    layer = {
                        val cutTop = (scrollHost.state.value + listTop - rowY).toFloat().coerceAtLeast(0f)
                        if (cutTop > 0f) {
                            clip = true
                            shape = TopClipShape(cutTop)
                        }
                    },
                )
                y += children[i].height
            }
            val total = y + padLow
            return IntSize(inner + 2 * padSide, total.coerceIn(high))
        }
        val natural = children.map { it.heightIn(inner) }
        val isReal = children.any(Part::isReal)
        if (isReal) scrollHost.pinnedTopPx = 0
        val viewport = if (isReal && viewportHeight.px > 0) viewportHeight.px else high.first
        val firstList = isHeading.indexOfFirst { !it }
        val extra = maxOf(0, viewport - natural.sum() - padLow)

        var y = 0
        for ((i, child) in children.withIndex()) {
            val base = natural[i]
            val limit = maxHeightOf.getOrNull(i)
            val target =
                if (i == firstList && extra > 0 && limit != null) {
                    minOf(base + extra, maxOf(base, limit))
                } else {
                    base
                }
            if (target > base) {
                child.fill(IntSize(inner, target))
            } else {
                child.across(inner)
            }
            child.at(padSide, y)
            y += child.height
        }
        val total = y + padLow
        return IntSize(inner + 2 * padSide, total.coerceIn(high))
    }
}

private class TopClipShape(
    private val cutTop: Float,
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline = Outline.Rectangle(Rect(0f, cutTop.coerceAtMost(size.height), size.width, size.height))
}

/** How far an arrow key scrolls, as a part of the viewport. */
private const val KEY_STEP = 0.25f
