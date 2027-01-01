package com.dizyx.nockerl.design.components

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalGraphicsContext
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Moves smoothly between named pages inside [NockerlSessionPanel].
 * Height follows [PANEL_SWITCH]; the old page fades out by 1/3 and the new page fades in from 40 percent on so both
 * are never visible at once, even when switching back mid-flight.
 */
@Stable
internal class SessionPageSwitchMotion : SpringClock(moves = false) {
    private val move = Moving(1.0)
    var isSwitching by mutableStateOf(false)
        private set
    var fromHeightPx: Int = 0
    var toHeightPx: Int = 0
    var lastStageHeightPx: Int = 0
    var scalePixels: Double = PANEL_MIN_PIXELS
    var leavingLayer: GraphicsLayer? = null
    var onReleaseLeaving: ((GraphicsLayer) -> Unit)? = null

    val progress: Double
        get() {
            frame
            return move.at.coerceIn(0.0, 1.0)
        }

    fun start(
        fromPx: Int,
        leaving: GraphicsLayer?,
    ) {
        fromHeightPx = fromPx
        if (leaving != null && leaving !== leavingLayer) {
            leavingLayer?.let { onReleaseLeaving?.invoke(it) }
            leavingLayer = leaving
        }
        move.rest(0.0)
        isSwitching = true
        moves = true
        draw()
    }

    fun updateToHeight(
        toPx: Int,
        density: Float,
    ) {
        toHeightPx = toPx
        val deltaDp = abs(toPx - fromHeightPx) / max(density, 0.5f).toDouble()
        scalePixels = max(deltaDp, PANEL_MIN_PIXELS)
    }

    override fun step() {
        move.step(1.0, PANEL_SWITCH)
    }

    override fun isStill(): Boolean = isPanelStill(move, 1.0, scalePixels)

    override fun rest() {
        move.rest(1.0)
        isSwitching = false
        leavingLayer?.let { onReleaseLeaving?.invoke(it) }
        leavingLayer = null
    }
}

/**
 * Hosts the scrollable page content of [NockerlSessionPanel] and animates transitions whenever [page] changes.
 */
@Composable
internal fun SessionPanelPages(
    page: String?,
    scrollState: ScrollState,
    content: @Composable ColumnScope.() -> Unit,
) {
    val graphicsContext = LocalGraphicsContext.current
    val density = LocalDensity.current.density
    val motion =
        remember {
            SessionPageSwitchMotion().apply {
                onReleaseLeaving = { graphicsContext.releaseGraphicsLayer(it) }
            }
        }
    var currentPageKey by remember { mutableStateOf(page) }
    var visitId by remember { mutableIntStateOf(1) }
    var currentLayer by remember { mutableStateOf(graphicsContext.createGraphicsLayer()) }
    var hasRecordedCurrent by remember { mutableStateOf(false) }

    // Detect page switch synchronously during composition so visitId and leaving snapshot update together.
    if (page != currentPageKey) {
        currentPageKey = page
        visitId += 1
        val keepExistingLeaving = motion.isSwitching && motion.progress < 1.0 / 3.0 && motion.leavingLayer != null
        val fromH = motion.lastStageHeightPx
        if (keepExistingLeaving) {
            motion.start(fromPx = fromH, leaving = motion.leavingLayer)
        } else if (hasRecordedCurrent) {
            val promoted = currentLayer
            currentLayer = graphicsContext.createGraphicsLayer()
            hasRecordedCurrent = false
            motion.start(fromPx = fromH, leaving = promoted)
        } else {
            motion.start(fromPx = fromH, leaving = null)
        }
    }

    LaunchedEffect(motion) { motion.live() }
    LaunchedEffect(visitId) { scrollState.scrollTo(0) }

    DisposableEffect(Unit) {
        onDispose {
            motion.leavingLayer?.let { graphicsContext.releaseGraphicsLayer(it) }
            motion.leavingLayer = null
            graphicsContext.releaseGraphicsLayer(currentLayer)
        }
    }

    val stageModifier =
        Modifier
            .fillMaxWidth()
            .then(if (motion.isSwitching) Modifier.clipToBounds() else Modifier)
            .drawWithContent {
                drawContent()
                if (motion.isSwitching) {
                    val oldOp = pageOpacities(motion.progress).first.toFloat()
                    val leaving = motion.leavingLayer
                    if (leaving != null && oldOp > 0.001f) {
                        leaving.alpha = oldOp
                        drawLayer(leaving)
                    }
                }
            }

    val layoutPolicy = remember(motion, density) { SessionPanelStageLayout(motion, density) }

    Layout(
        contents =
            listOf(
                {
                    key(visitId) {
                        val layer = currentLayer
                        val blockHiddenTouches =
                            if (motion.isSwitching) {
                                Modifier.pointerInput(motion) {
                                    awaitPointerEventScope {
                                        while (true) {
                                            val event = awaitPointerEvent(PointerEventPass.Initial)
                                            if (pageOpacities(motion.progress).second <= 0.001) {
                                                event.changes.forEach { it.consume() }
                                            }
                                        }
                                    }
                                }
                            } else {
                                Modifier
                            }
                        Box(
                            modifier =
                                blockHiddenTouches
                                    .fillMaxWidth()
                                    .drawWithContent {
                                        layer.alpha = 1f
                                        layer.record { this@drawWithContent.drawContent() }
                                        hasRecordedCurrent = true
                                        val newOp =
                                            if (motion.isSwitching) {
                                                pageOpacities(motion.progress).second.toFloat()
                                            } else {
                                                1f
                                            }
                                        if (newOp > 0.001f) {
                                            layer.alpha = newOp
                                            drawLayer(layer)
                                        }
                                    },
                        ) {
                            SessionPanelPagePadding(content = content)
                        }
                    }
                },
            ),
        modifier = stageModifier,
        measurePolicy = layoutPolicy,
    )
}

/** Measures the current page and interpolates stage height during a page switch while staying intrinsic-safe. */
private class SessionPanelStageLayout(
    private val motion: SessionPageSwitchMotion,
    private val density: Float,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val current = parts.first().singleOrNull() ?: return IntSize(0, 0)
        current.across(width)
        val naturalHeight = current.height
        if (!current.isReal || !motion.isSwitching) {
            if (current.isReal) motion.lastStageHeightPx = naturalHeight
            current.at(0, 0)
            return IntSize(current.width, naturalHeight)
        }
        motion.updateToHeight(naturalHeight, density)
        val p = motion.progress
        val stageH = (motion.fromHeightPx + (naturalHeight - motion.fromHeightPx) * p).coerceAtLeast(0.0).roundToInt()
        motion.lastStageHeightPx = stageH
        current.at(0, 0)
        return IntSize(current.width, stageH)
    }
}

/**
 * Applies the panel page padding based on the panel's own width (14dp below 600dp; 20dp horizontal, 16dp top, 20dp
 * bottom from 600dp on) without using BoxWithConstraints, so IntrinsicSize.Min stays exact.
 */
@Composable
private fun SessionPanelPagePadding(content: @Composable ColumnScope.() -> Unit) {
    val gap = if (windowWidth() >= PANEL_WIDE.dp) Space.space4 else PAGE_PAD_NARROW
    Layout(
        contents =
            listOf(
                {
                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(gap),
                        content = content,
                    )
                },
            ),
        measurePolicy = PanelPagePaddingLayout,
    )
}

private object PanelPagePaddingLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val body = parts.first().singleOrNull() ?: return IntSize(0, 0)
        val isWide = width != Int.MAX_VALUE && width >= PANEL_WIDE.dp.roundToPx()
        val horiz = (if (isWide) Space.space5 else PAGE_PAD_NARROW).roundToPx()
        val top = (if (isWide) Space.space4 else PAGE_PAD_NARROW).roundToPx()
        val bottom = (if (isWide) Space.space5 else PAGE_PAD_NARROW).roundToPx()
        val innerW = width.without(horiz * 2)
        body.across(innerW)
        body.at(horiz, top)
        return IntSize(body.width + horiz * 2, body.height + top + bottom)
    }
}

private val PAGE_PAD_NARROW = 14.dp
