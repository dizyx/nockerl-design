package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.GraphicsContext
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.NockerlButtonRadius
import com.dizyx.nockerl.design.tokens.NockerlColors
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Captured snapshot and geometry of one panel row flying into its newly created session chip. */
internal class CapturedFlightItem(
    val sessionId: String,
    val fromWin: FlightRect,
    val clipOutInContent: FlightRect,
    val rowWidthPx: Float,
    val rowHeightPx: Float,
    val contentOffsetLeftPx: Float,
    val contentOffsetRightPx: Float,
    val contentOffsetTopPx: Float,
    val fromBg: Color,
    val fromBorderColor: Color,
    val fromBorderWidthPx: Float,
    val fromRadiusPx: Float,
    val rowLayer: GraphicsLayer?,
    val isContentOnly: Boolean,
)

/** Live state for an in-flight fork transition. */
internal class ActiveForkFlight(
    val items: List<CapturedFlightItem>,
    val flyingIds: Set<String>,
    val title: String?,
) {
    var scrollInitialized: Boolean = false
    var startScroll: Int = 0
    var targetScroll: Int = 0
    var needsScroll: Boolean = false
}

/**
 * Coordinates panel rows flying into newly arrived session chips on the single [FORK_FLIGHT] spring (95 / 0.95).
 * Owned by [NockerlSessionChipsBar] so captured [GraphicsLayer]s survive the panel leaving composition and are
 * always released when the flight finishes, cancels, or the bar disposes.
 */
@Stable
internal class ForkFlightController(
    private val motion: SessionPanelMotion,
    private val graphicsContext: GraphicsContext,
) : ForkFlightRegistry {
    private val liveRows = mutableMapOf<String, PanelRowNode>()
    private val chipCoords = mutableMapOf<String, LayoutCoordinates>()

    var barCoords: LayoutCoordinates? = null
    var contentCoords: LayoutCoordinates? = null
    var scrollCoords: LayoutCoordinates? = null
    private var bodyCoords: LayoutCoordinates? = null

    var chipsState: SessionChipsState? = null
    var finalViewWidthPx: Int = 0
    var fadeWidthPx: Int = 0
    var currentOpenId: String = ""
    var currentEntryIds: List<String> = emptyList()

    private var prevHasPanel: Boolean = false
    private var prevIds: Set<String> = emptySet()
    private var initialized: Boolean = false

    /** Non-null while rows are actively flying. */
    var activeFlight by mutableStateOf<ActiveForkFlight?>(null)
        private set

    /** Final target scroll to snap once layout settles after flight finishes, or -1 if none. */
    var pendingFinalScroll by mutableIntStateOf(-1)
        private set

    /** Incremented each time a flight finishes with a target scroll so a side effect can settle scroll cleanly. */
    var finalScrollTick by mutableIntStateOf(0)
        private set

    val isActive: Boolean get() = activeFlight != null

    val items: List<CapturedFlightItem> get() = activeFlight?.items ?: emptyList()

    fun isFlying(sessionId: String): Boolean = activeFlight?.flyingIds?.contains(sessionId) == true

    /** Current flight progress x (0..1). Reading this subscribes layout/draw to [SessionPanelMotion.frame]. */
    val progress: Float get() = motion.forkProgress.toFloat()

    override fun registerRow(
        id: String,
        node: PanelRowNode,
    ) {
        liveRows[id] = node
    }

    override fun unregisterRow(
        id: String,
        node: PanelRowNode,
    ) {
        if (liveRows[id] === node) liveRows.remove(id)
    }

    override fun updateBodyCoords(coords: LayoutCoordinates?) {
        bodyCoords = coords
    }

    fun putChip(
        id: String,
        coords: LayoutCoordinates,
    ) {
        chipCoords[id] = coords
    }

    fun removeChip(id: String) {
        chipCoords.remove(id)
    }

    fun clearPendingFinalScroll() {
        pendingFinalScroll = -1
    }

    /**
     * Synchronizes fork flight state during [NockerlSessionChipsBar] composition before [SessionPanelMotion.want]
     * and [SessionChips] run, while departing panel rows still have attached coordinates and recorded layers.
     */
    fun sync(
        sessions: List<NockerlSession>,
        hasPanel: Boolean,
        title: String?,
        animationsOff: Boolean,
        colors: NockerlColors,
        density: Density,
        windowWidthPx: Int,
        windowHeightPx: Int,
    ) {
        val currentIds = sessions.mapTo(mutableSetOf()) { it.id }
        if (!initialized) {
            initialized = true
            prevHasPanel = hasPanel
            prevIds = currentIds
            return
        }

        val wasPanel = prevHasPanel
        val oldIds = prevIds
        prevHasPanel = hasPanel
        prevIds = currentIds

        val running = activeFlight
        if (running != null) {
            when {
                hasPanel -> cancel(finishClose = false)
                title != running.title -> cancel(finishClose = true)
                !running.flyingIds.all { it in currentIds } -> cancel(finishClose = true)
            }
            return
        }

        if (!wasPanel || hasPanel || animationsOff) return
        val candidates = sessions.filter { it.id !in oldIds && it.from != null }
        if (candidates.isEmpty()) return

        val captured = captureRows(candidates, colors, density, windowWidthPx, windowHeightPx)
        if (captured.isEmpty()) return

        val flight =
            ActiveForkFlight(
                items = captured,
                flyingIds = captured.mapTo(mutableSetOf()) { it.sessionId },
                title = title,
            )
        activeFlight = flight
        motion.startForkFlight(
            onBegin = { ensureScrollAndScale(density.density) },
            onStep = { x -> applyScroll(x) },
            onRest = { finishFlight() },
        )
    }

    private fun captureRows(
        candidates: List<NockerlSession>,
        colors: NockerlColors,
        density: Density,
        windowWidthPx: Int,
        windowHeightPx: Int,
    ): List<CapturedFlightItem> {
        val content = contentCoords?.takeIf { it.isAttached } ?: return emptyList()
        val contentWin = content.windowRect()
        val frameClip =
            if (windowWidthPx > 0 && windowHeightPx > 0) {
                intersectFlightRects(contentWin, FlightRect(0f, 0f, windowWidthPx.toFloat(), windowHeightPx.toFloat()))
            } else {
                contentWin
            }
        val body = bodyCoords?.takeIf { it.isAttached }
        val clipWin = body?.let { intersectFlightRects(frameClip, it.windowRect()) } ?: frameClip

        val defaultBorderPx = with(density) { AREA_BORDER.toPx() }
        val defaultRadiusPx = with(density) { NockerlButtonRadius.toPx() }
        val focusRingPadPx = with(density) { 2.5.dp.toPx() }

        val claimed = mutableSetOf<String>()
        val captured = mutableListOf<CapturedFlightItem>()

        for (session in candidates) {
            val fromId = session.from ?: continue
            if (fromId in claimed) continue
            val node = liveRows[fromId] ?: continue
            val target = node.targetCoords?.takeIf { it.isAttached } ?: continue
            val rowWin = target.windowRect()
            if (rowWin.width < 1f || rowWin.height < 1f) continue

            val visWin = visiblePortion(rowWin, clipWin) ?: continue
            claimed += fromId

            val style = node.wellStyle
            val fromBg = style?.bg ?: colors.canvasAlt
            val fromBorderColor = style?.borderColor ?: colors.outlineSubtle
            val fromBorderWidthPx = style?.let { with(density) { it.borderWidth.toPx() } } ?: defaultBorderPx
            val rawRadiusPx = style?.let { with(density) { it.cornerRadius.toPx() } } ?: defaultRadiusPx
            val fromRadiusPx = minOf(rawRadiusPx, visWin.width / 2f, visWin.height / 2f)

            val pad = if (style?.hasFocusRing == true) focusRingPadPx else 0f
            val clipOutLeft = max(0f, visWin.left - contentWin.left - pad)
            val clipOutTop = max(0f, visWin.top - contentWin.top - pad)
            val clipOutRight = min(contentWin.width, visWin.right - contentWin.left + pad)
            val clipOutBottom = min(contentWin.height, visWin.bottom - contentWin.top + pad)
            val clipOut =
                FlightRect(
                    left = clipOutLeft,
                    top = clipOutTop,
                    width = max(0f, clipOutRight - clipOutLeft),
                    height = max(0f, clipOutBottom - clipOutTop),
                )

            val promotedLayer = node.layer?.takeIf { node.hasRecorded }
            if (promotedLayer != null) {
                node.layerPromoted = true
            }

            captured +=
                CapturedFlightItem(
                    sessionId = session.id,
                    fromWin = visWin,
                    clipOutInContent = clipOut,
                    rowWidthPx = rowWin.width,
                    rowHeightPx = rowWin.height,
                    contentOffsetLeftPx = rowWin.left - visWin.left,
                    contentOffsetRightPx = rowWin.right - visWin.right,
                    contentOffsetTopPx = rowWin.top - visWin.top,
                    fromBg = fromBg,
                    fromBorderColor = fromBorderColor,
                    fromBorderWidthPx = fromBorderWidthPx,
                    fromRadiusPx = fromRadiusPx,
                    rowLayer = promotedLayer,
                    isContentOnly = node.isContentOnlyLayer,
                )
        }
        return captured
    }

    private fun ensureScrollAndScale(density: Float) {
        val flight = activeFlight ?: return
        if (flight.scrollInitialized) return
        val state = chipsState ?: return
        val later = state.later
        if (later.isEmpty()) return

        val orderedIds = currentEntryIds
        val places = orderedIds.mapNotNull { later[it] }
        if (places.size != orderedIds.size) return

        val flyingIndices = orderedIds.indices.filter { orderedIds[it] in flight.flyingIds }
        if (flyingIndices.isEmpty()) return

        val openIndex = orderedIds.indexOf(currentOpenId)
        val viewW = if (finalViewWidthPx > 0) finalViewWidthPx else state.seen.wide
        val startScroll = state.scroll.value
        val targetScroll =
            scrollTargetForNew(
                places = places,
                newIndices = flyingIndices,
                openIndex = openIndex,
                viewWidth = viewW,
                currentScroll = startScroll,
                fade = fadeWidthPx,
                leastHeld = state.leastHeld,
            )

        flight.startScroll = startScroll
        flight.targetScroll = targetScroll
        flight.needsScroll = abs(targetScroll - startScroll) > 0
        flight.scrollInitialized = true

        var maxSpanPx = 0f
        for (item in flight.items) {
            val chipWin = chipCoords[item.sessionId]?.takeIf { it.isAttached }?.windowRect() ?: continue
            val dx = chipWin.left - item.fromWin.left
            val dy = chipWin.top - item.fromWin.top
            val span =
                maxOf(
                    hypot(dx.toDouble(), dy.toDouble()).toFloat(),
                    abs(chipWin.width - item.fromWin.width),
                    abs(chipWin.height - item.fromWin.height),
                )
            maxSpanPx = max(maxSpanPx, span)
        }
        val spanDp = maxSpanPx / max(density, 0.5f).toDouble()
        motion.flightSpanDp = max(spanDp, PANEL_MIN_PIXELS)
    }

    private fun applyScroll(x: Double) {
        val flight = activeFlight ?: return
        if (!flight.scrollInitialized || !flight.needsScroll) return
        val scroll = chipsState?.scroll ?: return
        val desired = mix(flight.startScroll.toDouble(), flight.targetScroll.toDouble(), x).roundToInt()
        val delta = desired - scroll.value
        if (delta != 0) scroll.dispatchRawDelta(delta.toFloat())
    }

    /** Computes the live interpolated frame for [item] in window coordinates at progress [x]. */
    fun frameFor(
        item: CapturedFlightItem,
        x: Float,
        layoutDirection: LayoutDirection,
    ): FlightFrame? {
        val bar = barCoords?.takeIf { it.isAttached } ?: return null
        if (bar.size.width < 1) {
            cancel(finishClose = true)
            return null
        }
        val scroll = scrollCoords?.takeIf { it.isAttached } ?: return null
        val chip = chipCoords[item.sessionId]?.takeIf { it.isAttached } ?: return null

        val sr = scroll.windowRect()
        val chipWin = chip.windowRect()
        val state = chipsState
        val around = state?.around?.toFloat() ?: 0f
        val heldStartRaw = state?.heldAt(RowEnd.START, currentOpenId) ?: 0
        val heldEndRaw = state?.heldAt(RowEnd.END, currentOpenId) ?: 0
        val heldStart = if (heldStartRaw > 0) around + heldStartRaw else 0f
        val heldEnd = if (heldEndRaw > 0) around + heldEndRaw else 0f
        val isRtl = layoutDirection == LayoutDirection.Rtl
        val visEdges =
            if (isRtl) {
                VisibleEdges(left = sr.left + heldEnd, right = sr.right - heldStart)
            } else {
                VisibleEdges(left = sr.left + heldStart, right = sr.right - heldEnd)
            }
        val fullEdges = VisibleEdges(left = sr.left, right = sr.right)
        val edges = if (item.sessionId == currentOpenId) fullEdges else visEdges
        val target = resolveFlightTarget(chipWin, edges)
        return interpolateFlightBox(item.fromWin, target, x)
    }

    private fun finishFlight() {
        val flight = activeFlight ?: return
        activeFlight = null
        releaseFlightLayers(flight)
        if (flight.scrollInitialized && flight.needsScroll) {
            pendingFinalScroll = flight.targetScroll
            finalScrollTick++
        }
    }

    fun cancel(finishClose: Boolean) {
        val flight = activeFlight ?: return
        activeFlight = null
        releaseFlightLayers(flight)
        motion.cancelForkFlight(finishClose = finishClose)
    }

    fun dispose() {
        activeFlight?.let { flight ->
            activeFlight = null
            releaseFlightLayers(flight)
        }
        liveRows.values.forEach { it.releaseOwnedLayer() }
        liveRows.clear()
        chipCoords.clear()
        barCoords = null
        contentCoords = null
        scrollCoords = null
        bodyCoords = null
    }

    private fun releaseFlightLayers(flight: ActiveForkFlight) {
        for (item in flight.items) {
            item.rowLayer?.let { graphicsContext.releaseGraphicsLayer(it) }
        }
    }
}

/** Unclipped bounding box of [LayoutCoordinates] in window pixels. */
internal fun LayoutCoordinates.windowRect(): FlightRect {
    val tl = localToWindow(Offset.Zero)
    val br = localToWindow(Offset(size.width.toFloat(), size.height.toFloat()))
    val left = min(tl.x, br.x)
    val top = min(tl.y, br.y)
    return FlightRect(left = left, top = top, width = abs(br.x - tl.x), height = abs(br.y - tl.y))
}
