package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import kotlin.math.abs
import kotlin.math.max

/**
 * Tracks the coordinates of the chips row, each session chip, the action button, and the divider line so the peak tip
 * can stay within half a dp of its session across scrolls, inserts, and resizes.
 */
@Stable
internal class SessionPeakTracker {
    var scrollCoords: LayoutCoordinates? = null
        private set
    var addCoords: LayoutCoordinates? = null
        private set
    var lineCoords: LayoutCoordinates? = null
        private set
    private val chipCoords = mutableMapOf<String, LayoutCoordinates>()
    private val chipBounds = mutableMapOf<String, Rect>()
    private var scrollBounds: Rect? = null
    private var addBounds: Rect? = null
    private var lineBounds: Rect? = null

    /** Increments only when a tracked element's window bounds actually change; read only in Canvas draw scope. */
    var version by mutableIntStateOf(0)
        private set

    fun updateScroll(coords: LayoutCoordinates) {
        scrollCoords = coords
        val b = coords.boundsInWindow()
        if (b != scrollBounds) {
            scrollBounds = b
            version++
        }
    }

    fun updateAdd(coords: LayoutCoordinates) {
        addCoords = coords
        val b = coords.boundsInWindow()
        if (b != addBounds) {
            addBounds = b
            version++
        }
    }

    fun updateLine(coords: LayoutCoordinates) {
        lineCoords = coords
        val b = coords.boundsInWindow()
        if (b != lineBounds) {
            lineBounds = b
            version++
        }
    }

    fun putChip(
        id: String,
        coords: LayoutCoordinates,
    ) {
        chipCoords[id] = coords
        val b = coords.boundsInWindow()
        if (b != chipBounds[id]) {
            chipBounds[id] = b
            version++
        }
    }

    fun removeChip(id: String) {
        chipCoords.remove(id)
        if (chipBounds.remove(id) != null) version++
    }

    fun bump() {
        version++
    }

    /** Computes the desired peak tip X in the divider line's local coordinates, in pixels. */
    fun measureTipX(
        about: String?,
        peakHalfWPx: Float,
    ): Float? {
        if (about == null) return null
        val line = lineCoords?.takeIf { it.isAttached } ?: return null
        val scroll = scrollCoords?.takeIf { it.isAttached } ?: return null
        val lineWidth = line.size.width.toFloat()
        if (lineWidth <= 0f) return null
        val target = (if (about == "new") addCoords else chipCoords[about])?.takeIf { it.isAttached } ?: return null
        val targetRect = line.localBoundingBoxOf(target, clipBounds = false)
        val scrollRect = line.localBoundingBoxOf(scroll, clipBounds = false)
        return clampedTipX(
            targetCenter = targetRect.center.x,
            scrollLeft = scrollRect.left,
            scrollRight = scrollRect.right,
            lineLeft = 0f,
            lineWidth = lineWidth,
            peakHalfW = peakHalfWPx,
        )
    }
}

/**
 * One clock for the panel opening out of [NockerlSessionChipsBar] and for its peak gliding to another session.
 * A single 0..1 progress drives height, width, corner, divider line, panel opacity, plus rotation/slide, and lower label.
 */
@Stable
internal class SessionPanelMotion(
    initialOpen: Boolean,
    initialAbout: String?,
) : SpringClock(moves = false) {
    private val open = Moving(if (initialOpen) 1.0 else 0.0)
    private val peak = Moving(0.0)
    private val forkX = Moving(0.0)

    /** True while the panel is open or animating closed. */
    var isThere by mutableStateOf(initialOpen)
        private set

    /** Whether the app currently provides a panel. */
    var targetOpen by mutableStateOf(initialOpen)
        private set

    /** The session id (or "new") that the peak points to, kept while closing. */
    var activeAbout by mutableStateOf(initialAbout)
        private set

    /** True while closing is driven by the fork-flight spring (95 / 0.95) rather than [PANEL_CLOSE]. */
    var isForkFlying by mutableStateOf(false)
        private set

    /** Whether the panel is currently moving (opening, closing, or peak gliding). */
    val isMoving: Boolean get() = moves

    /** Pixel scale for deciding when the open/close spring has settled. */
    var scalePixels: Double = PANEL_MIN_PIXELS

    /** Extra pixel span of flying rows, kept separate from panel layout scale so layout passes do not erase it. */
    var flightSpanDp: Double = 0.0

    /** Captured frame height when closing begins, so height only falls smoothly to zero. */
    var closingFrameHeightPx: Int = 0

    /** Captured open width when closing begins, so width closes smoothly even if content changes. */
    var closingOpenWidthPx: Int = 0

    /** Closed pill height (dp) recorded at rest, so corner interpolation starts seamlessly from NockerlPillShape. */
    var closedPillHeightDp: Double = CORNER_CLOSED * 2.0

    /** Frozen pixel snapshot of the panel content while closing. */
    var contentLayer: GraphicsLayer? = null
    var hasRecordedContent: Boolean = false

    /** Live target provider for the peak tip X (in pixels along the divider line). */
    var peakTarget: () -> Float? = { null }

    private var hasPeak = false
    private var peakGlides = false
    private var lastOpenAbout: String? = if (initialOpen) initialAbout else null
    private var forkStartOpenP: Double = 1.0
    private var onForkBegin: (() -> Unit)? = null
    private var onForkStep: ((Double) -> Unit)? = null
    private var onForkRest: (() -> Unit)? = null

    private val effectiveScale: Double get() = max(scalePixels, flightSpanDp)

    /** Begins a fork flight on this clock, driving panel close and all flying rows from one 95/0.95 spring. */
    fun startForkFlight(
        onBegin: () -> Unit,
        onStep: (Double) -> Unit,
        onRest: () -> Unit,
    ) {
        isForkFlying = true
        targetOpen = false
        isThere = true
        peakGlides = false
        forkStartOpenP = open.at.coerceIn(0.0, 1.0)
        forkX.rest(0.0)
        flightSpanDp = PANEL_MIN_PIXELS
        onForkBegin = onBegin
        onForkStep = onStep
        onForkRest = onRest
        moves = true
        draw()
    }

    /** Ends an active fork flight immediately (e.g., panel reopened or flying session removed mid-flight). */
    fun cancelForkFlight(finishClose: Boolean) {
        if (!isForkFlying) return
        isForkFlying = false
        flightSpanDp = 0.0
        onForkBegin = null
        onForkStep = null
        onForkRest = null
        if (finishClose) {
            targetOpen = false
            moves = false
            open.rest(0.0)
            isThere = false
            hasPeak = false
            lastOpenAbout = null
            closingFrameHeightPx = 0
            closingOpenWidthPx = 0
            draw()
        }
    }

    /** Updates desired open state and peak target. */
    fun want(
        hasPanel: Boolean,
        about: String?,
    ) {
        val openChanged = hasPanel != targetOpen
        if (openChanged) {
            targetOpen = hasPanel
            if (hasPanel) {
                isThere = true
                activeAbout = about
                lastOpenAbout = about
                peakGlides = false
            }
            moves = true
            draw()
        }
        if (hasPanel && about != activeAbout) {
            val shouldGlide = hasPeak && lastOpenAbout != null && open.at > 0.05
            activeAbout = about
            lastOpenAbout = about
            if (shouldGlide) {
                peakGlides = true
                moves = true
            }
            draw()
        }
    }

    /** Current open progress (0 = closed, 1 = open). Reading this subscribes layout/draw to [frame]. */
    val progress: Double
        get() {
            frame
            return open.at.coerceIn(0.0, 1.0)
        }

    /** Current fork-flight progress x (0 = at row, 1 = at chip). Reading this subscribes layout/draw to [frame]. */
    val forkProgress: Double
        get() {
            frame
            return forkX.at.coerceIn(0.0, 1.0)
        }

    /** Current peak tip X along the divider line, in pixels. Reading this subscribes draw to [frame]. */
    fun tipX(live: Float?): Float? {
        frame
        if (peakGlides) return peak.at.toFloat()
        if (live != null) {
            peak.rest(live.toDouble())
            hasPeak = true
        }
        return live
    }

    /** Updates the spring pixel scale from measured dimensions. */
    fun updateScale(
        targetHeightDp: Double,
        widthDeltaDp: Double,
    ) {
        scalePixels = max(max(targetHeightDp, abs(widthDeltaDp)), PANEL_MIN_PIXELS)
    }

    override fun begin() {
        if (isForkFlying) onForkBegin?.invoke()
    }

    override fun step() {
        if (isForkFlying) {
            if (!isPanelStill(forkX, 1.0, effectiveScale)) {
                forkX.step(1.0, FORK_FLIGHT)
            } else {
                forkX.rest(1.0)
            }
            val x = forkX.at.coerceIn(0.0, 1.0)
            open.at = forkStartOpenP * (1.0 - x)
            open.speed = -forkStartOpenP * forkX.speed
            return
        }
        val target = if (targetOpen) 1.0 else 0.0
        if (!isPanelStill(open, target, scalePixels)) {
            open.step(target, if (targetOpen) PANEL_OPEN else PANEL_CLOSE)
        } else {
            open.rest(target)
        }
        if (peakGlides) {
            val live = peakTarget()
            if (live == null) {
                peakGlides = false
            } else {
                peak.step(live.toDouble(), PANEL_SWITCH)
                if (isPanelStill(peak, live.toDouble(), 1.0)) {
                    peak.rest(live.toDouble())
                    peakGlides = false
                }
            }
        }
    }

    override fun takesAlong() {
        if (isForkFlying) onForkStep?.invoke(forkX.at.coerceIn(0.0, 1.0))
    }

    override fun isStill(): Boolean {
        if (isForkFlying) return isPanelStill(forkX, 1.0, effectiveScale)
        val target = if (targetOpen) 1.0 else 0.0
        return isPanelStill(open, target, scalePixels) && !peakGlides
    }

    override fun rest() {
        if (isForkFlying) {
            forkX.rest(1.0)
            open.rest(0.0)
            isForkFlying = false
            flightSpanDp = 0.0
            val done = onForkRest
            onForkBegin = null
            onForkStep = null
            onForkRest = null
            isThere = false
            hasPeak = false
            lastOpenAbout = null
            closingFrameHeightPx = 0
            closingOpenWidthPx = 0
            done?.invoke()
            return
        }
        val target = if (targetOpen) 1.0 else 0.0
        open.rest(target)
        if (peakGlides) {
            peakTarget()?.let { peak.rest(it.toDouble()) }
            peakGlides = false
        }
        if (!targetOpen) {
            isThere = false
            hasPeak = false
            lastOpenAbout = null
            closingFrameHeightPx = 0
            closingOpenWidthPx = 0
        }
    }
}
