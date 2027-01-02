package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalGraphicsContext
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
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
 * Hosts the scrollable page content of [NockerlSessionPanel] (and its optional sticky [foot] line) and animates
 * transitions whenever [page] changes.
 */
@Composable
internal fun SessionPanelPages(
    page: String?,
    foot: (@Composable () -> Unit)?,
    startSlot: (@Composable () -> Unit)?,
    forkRegistry: ForkFlightRegistry?,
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
                        val pageScroll = rememberScrollState()
                        val bodyCoordsMod =
                            if (forkRegistry != null) {
                                Modifier.onGloballyPositioned { forkRegistry.updateBodyCoords(it) }
                            } else {
                                Modifier
                            }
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
                            Layout(
                                contents =
                                    listOf(
                                        {
                                            Box(
                                                modifier =
                                                    Modifier
                                                        .fillMaxWidth()
                                                        .then(bodyCoordsMod)
                                                        .verticalScroll(pageScroll),
                                            ) {
                                                SessionPanelPagePadding(content = content, hasFoot = foot != null)
                                            }
                                        },
                                        {
                                            if (foot != null) {
                                                SessionPanelFootBar(foot = foot, startSlot = startSlot)
                                            }
                                        },
                                    ),
                                modifier = Modifier.fillMaxWidth(),
                                measurePolicy = PanelFootPageLayout,
                            )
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
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val current = parts.first().singleOrNull() ?: return IntSize(0, 0)
        if (width == Constraints.Infinity) {
            current.fit(width)
        } else if (high.last == Constraints.Infinity || !current.isReal) {
            current.across(width)
        } else {
            current.across(width, 0..high.last)
        }
        val naturalHeight = current.height
        if (!current.isReal || !motion.isSwitching) {
            if (current.isReal) motion.lastStageHeightPx = naturalHeight
            current.at(0, 0)
            return IntSize(current.width, naturalHeight)
        }
        motion.updateToHeight(naturalHeight, density)
        val p = motion.progress
        val rawH = (motion.fromHeightPx + (naturalHeight - motion.fromHeightPx) * p).coerceAtLeast(0.0).roundToInt()
        val stageH = if (high.last == Constraints.Infinity) rawH else rawH.coerceAtMost(high.last)
        motion.lastStageHeightPx = stageH
        current.at(0, 0)
        return IntSize(current.width, stageH)
    }
}

/**
 * Places the scrollable rows above the pinned foot bar so the foot stays at the lower edge on solid chrome ground
 * while scrolling, and any focused or growing text field inside the scroll viewport stays strictly above the foot.
 */
private object PanelFootPageLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val body = parts[0].singleOrNull()
        val foot = parts[1].singleOrNull()
        if (width == Constraints.Infinity) {
            foot?.fit(width)
            body?.fit(width)
        } else {
            foot?.across(width)
            val footH = foot?.height ?: 0
            if (high.last == Constraints.Infinity || body?.isReal != true) {
                body?.across(width)
            } else {
                body.across(width, 0..(high.last - footH).coerceAtLeast(0))
            }
        }
        val bodyH = body?.height ?: 0
        val footH = foot?.height ?: 0
        body?.at(0, 0)
        foot?.at(0, bodyH)
        val wide = if (width == Constraints.Infinity) maxOf(body?.width ?: 0, foot?.width ?: 0) else width
        return IntSize(wide, bodyH + footH)
    }
}

/** The last line of a page when `foot` is given: `foot` at the start, optional start arrow at the end. */
@Composable
private fun SessionPanelFootBar(
    foot: @Composable () -> Unit,
    startSlot: (@Composable () -> Unit)?,
) {
    val colors = LocalNockerlColors.current
    Layout(
        contents =
            listOf(
                foot,
                { startSlot?.invoke() ?: Unit },
            ),
        modifier = Modifier.fillMaxWidth().background(colors.chromeSurface),
        measurePolicy = SessionPanelFootRowLayout,
    )
}

private object SessionPanelFootRowLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val foot = parts[0].singleOrNull()
        val start = parts[1].singleOrNull()
        val isWide = width != Constraints.Infinity && width >= PANEL_WIDE.dp.roundToPx()
        val padSide = (if (isWide) Space.space5 else PAGE_PAD_NARROW).roundToPx()
        val padTop = FOOT_TOP_PAD.roundToPx()
        val padBottom = (if (isWide) Space.space5 else PAGE_PAD_NARROW).roundToPx()
        val gap = Space.space3.roundToPx()
        val innerW = width.without(padSide * 2)

        start?.fit(innerW)
        val startTakes = if (start != null) start.width + gap else 0
        foot?.fit(innerW.without(startTakes))

        val rowH = maxOf(foot?.height ?: 0, start?.height ?: 0)
        foot?.at(padSide, padTop + (rowH - foot.height) / 2)
        if (start != null) {
            val sx =
                if (innerW == Constraints.Infinity) {
                    padSide + (foot?.width ?: 0) + if (foot != null) gap else 0
                } else {
                    padSide + innerW - start.width
                }
            start.at(sx, padTop + (rowH - start.height) / 2)
        }
        val totalW =
            if (width == Constraints.Infinity) {
                padSide * 2 + (foot?.width ?: 0) + (if (foot != null && start != null) gap else 0) + (start?.width ?: 0)
            } else {
                width
            }
        return IntSize(totalW, padTop + rowH + padBottom)
    }
}

/**
 * Applies the panel page padding based on the panel's own width (14dp below 600dp; 20dp horizontal, 16dp top, 20dp
 * bottom from 600dp on) without using BoxWithConstraints, so IntrinsicSize.Min stays exact.
 */
@Composable
private fun SessionPanelPagePadding(
    content: @Composable ColumnScope.() -> Unit,
    hasFoot: Boolean,
) {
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
        measurePolicy = if (hasFoot) PanelPageAboveFootLayout else PanelPagePaddingLayout,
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

private object PanelPageAboveFootLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val body = parts.first().singleOrNull() ?: return IntSize(0, 0)
        val isWide = width != Int.MAX_VALUE && width >= PANEL_WIDE.dp.roundToPx()
        val horiz = (if (isWide) Space.space5 else PAGE_PAD_NARROW).roundToPx()
        val top = (if (isWide) Space.space4 else PAGE_PAD_NARROW).roundToPx()
        val footTop = FOOT_TOP_PAD.roundToPx()
        val gap = (if (isWide) Space.space4 else PAGE_PAD_NARROW).roundToPx()
        val innerW = width.without(horiz * 2)
        body.across(innerW)
        if (body.height == 0) {
            body.at(horiz, 0)
            return IntSize(body.width + horiz * 2, (top - footTop).coerceAtLeast(0))
        }
        body.at(horiz, top)
        val bottom = (gap - footTop).coerceAtLeast(0)
        return IntSize(body.width + horiz * 2, body.height + top + bottom)
    }
}

private val PAGE_PAD_NARROW = 14.dp
private val FOOT_TOP_PAD = Space.space2
