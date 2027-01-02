package com.dizyx.nockerl.design.components

import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.focus.focusRequester
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.ClipOp
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.layoutId
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalGraphicsContext
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlFloatingBorderWidth
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.NockerlSurface
import kotlin.math.roundToInt

/**
 * All **sessions of a project in one floating pill**, for the upper end of a chat. The chat goes by below it.
 *
 * Behind the last session stands a plus for a new one, and at the end of the pill what belongs to the whole project, like
 * its tasks and its files. On a narrow screen those are only signs, and the pill is as wide as it can be.
 *
 * When [panel] is given, the pill opens downward with a thin divider line whose small peak points at [panelAbout] (a
 * session id or `"new"` for the plus). The plus turns into a plain gray x and slides into its held place at the end of
 * the row.
 *
 * One that comes grows into the row, and one that goes makes room for the others. With another [title] it is another project,
 * and all of its sessions are simply there.
 *
 * With more sessions than have room, they scroll. The open one never leaves: it stays at the edge, and the others go by
 * behind it. When somebody waits for an answer who is out of view, a yellow hand stands at that edge, and a tap on it
 * brings him to the middle.
 *
 * In the lower edge stands what the open session runs on, see [NockerlSession.runsOn]. It is gray, yellow when 15 percent
 * of the budget are left, and red when that is empty.
 *
 * @param sessions all of them, in the order in which they stand there. Each `id` only once.
 * @param open the `id` of the open one.
 * @param onOpen somebody wants to go to another one.
 * @param modifier outer modifier.
 * @param title the name of the project. It stands in the upper edge of the pill.
 * @param onTitle a tap on that name, for a list with all projects. In a [NockerlNavLine], a tap brings the names of the line
 *   by itself, and nothing has to be said here. The name is gone while all of them stand beside the page.
 * @param onAdd the plus, for a new session. Without it, there is none.
 * @param onHold a long press on a session, for what one can do with it, or a tap on what the open one runs on.
 * @param tools what stands at the end of the pill, two or three at most. They stay where they are when the sessions scroll.
 * @param tool the `id` of the one of them that is open.
 * @param onTool a tap on one of them, also on the open one.
 * @param panel what opens below the row, like a [NockerlSessionPanel]. While it is given, the pill is open.
 * @param panelAbout the `id` of the session the panel is about, or `"new"` for the plus. The peak points there.
 * @param onPanelClose called when somebody closes the panel with the x, Back, or Escape.
 * @param panelFreeBelow space left free below the open panel in its room, for the message box. Defaults to 96dp.
 */
@Composable
fun NockerlSessionChipsBar(
    sessions: List<NockerlSession>,
    open: String,
    onOpen: (String) -> Unit,
    modifier: Modifier = Modifier,
    title: String? = null,
    onTitle: (() -> Unit)? = null,
    onAdd: (() -> Unit)? = null,
    onHold: ((String) -> Unit)? = null,
    tools: List<NockerlTool> = emptyList(),
    tool: String? = null,
    onTool: (String) -> Unit = {},
    panel: (@Composable () -> Unit)? = null,
    panelAbout: String? = null,
    onPanelClose: (() -> Unit)? = null,
    panelFreeBelow: Dp = 96.dp,
) {
    val colors = LocalNockerlColors.current
    val density = LocalDensity.current
    val graphicsContext = LocalGraphicsContext.current
    // The window decides, and not the room that is left. So nothing changes when something opens beside the chat.
    val isNarrow = isWindowNarrow()
    val runsOn = sessions.firstOrNull { it.id == open }?.runsOn
    val frame = LocalNavFrame.current
    val hasNames = frame?.hasNames == true
    val name = rememberNameInEdge(title, isAway = hasNames)

    val hasPanel = panel != null
    val animationsOff = animationsAreOff()
    val windowSize = LocalWindowInfo.current.containerSize
    val windowWidthPx = windowSize.width
    val windowHeightPx = windowSize.height
    val motion = remember { SessionPanelMotion(initialOpen = hasPanel, initialAbout = panelAbout) }
    val edgeWidth = remember { EdgeWidthState() }
    edgeWidth.animationsOff = animationsOff
    val forkFlight = remember(motion, graphicsContext) { ForkFlightController(motion, graphicsContext) }
    val peakTracker = remember { SessionPeakTracker() }
    val peakHalfWPx = with(density) { PEAK_HALF_W.dp.toPx() }
    motion.peakTarget = { peakTracker.measureTipX(motion.activeAbout, peakHalfWPx) }
    forkFlight.sync(
        sessions = sessions,
        hasPanel = hasPanel,
        title = title,
        animationsOff = animationsOff,
        colors = colors,
        density = density,
        windowWidthPx = windowWidthPx,
        windowHeightPx = windowHeightPx,
    )
    motion.want(hasPanel = hasPanel, about = panelAbout)

    val isThere = motion.isThere
    val latestOnClose by rememberUpdatedState(onPanelClose)

    // Registered before the panel slot so Back closes the panel only after rename and any app-owned page BackHandler.
    if (LocalOnBackPressedDispatcherOwner.current != null) {
        BackHandler(enabled = hasPanel && latestOnClose != null) { latestOnClose?.invoke() }
    }

    LaunchedEffect(motion) { motion.live() }
    LaunchedEffect(edgeWidth) { edgeWidth.run() }
    DisposableEffect(Unit) {
        onDispose {
            forkFlight.dispose()
            motion.contentLayer?.let { graphicsContext.releaseGraphicsLayer(it) }
            motion.contentLayer = null
        }
    }

    var barTopInWindowPx by remember { mutableIntStateOf(-1) }
    val imeBottomPx = WindowInsets.ime.getBottom(density)
    val chipsStateRef = remember { arrayOfNulls<SessionChipsState>(1) }
    val toolsWidthRef = remember { IntArray(1) }
    val progressProvider = remember(motion) { { motion.progress.toFloat() } }

    val pillShape: Shape =
        if (!isThere) {
            NockerlPillShape
        } else {
            remember(motion) {
                PanelPillShape { panelCorner(motion.progress, motion.closedPillHeightDp / 2.0).toFloat() }
            }
        }

    val escapeCloses =
        if (hasPanel && onPanelClose != null) {
            Modifier.onKeyEvent { event ->
                if (event.key == Key.Escape && event.type == KeyEventType.KeyDown) {
                    latestOnClose?.invoke()
                    true
                } else {
                    false
                }
            }
        } else {
            Modifier
        }

    val outerPolicy =
        if (!isThere) {
            remember(isNarrow, hasNames, edgeWidth) { BarLayout(isNarrow, hasNames, edgeWidth) }
        } else {
            remember(
                isNarrow,
                hasNames,
                motion,
                edgeWidth,
                panelFreeBelow,
                imeBottomPx,
                windowHeightPx,
                barTopInWindowPx,
            ) {
                PanelBarLayout(
                    isNarrow = isNarrow,
                    isUpperAway = hasNames,
                    motion = motion,
                    edgeWidth = edgeWidth,
                    freeBelow = panelFreeBelow,
                    shoulder = BAR_SHOULDER,
                    imeBottomPx = imeBottomPx,
                    windowHeightPx = windowHeightPx,
                    barTopInWindowPx = { barTopInWindowPx },
                )
            }
        }

    val surfacePolicy =
        remember(
            isNarrow,
            isThere,
            hasPanel,
            runsOn != null,
            motion,
            edgeWidth,
            forkFlight,
            chipsStateRef,
            density.density,
        ) {
            BarSurfaceLayout(
                isNarrow = isNarrow,
                isThere = isThere,
                hasPanel = hasPanel,
                hasRunsOn = runsOn != null,
                motion = motion,
                edgeWidth = edgeWidth,
                closedRowWidthPx = { chipsStateRef[0]?.naturalClosedWidthPx ?: 0 },
                toolsWidthPx = { toolsWidthRef[0] },
                widestClosed = BAR_WIDEST,
                sideInset = BAR_INSIDE - AROUND_CHIPS,
                density = density.density,
                onFinalViewWidthPx = { forkFlight.finalViewWidthPx = it },
            )
        }

    Layout(
        content = {
            NockerlSurface(
                shape = pillShape,
                color = colors.chromeSurface,
                elevation = NockerlElevation.Level3,
                border = colors.accentPrimary,
                borderWidth = NockerlFloatingBorderWidth,
            ) {
                Layout(
                    contents =
                        listOf(
                            {
                                Row(
                                    modifier =
                                        Modifier
                                            .semantics {
                                                isTraversalGroup = true
                                                traversalIndex = 0f
                                            }.onGloballyPositioned {
                                                if (!isThere) {
                                                    motion.closedPillHeightDp =
                                                        it.size.height / density.density.toDouble()
                                                }
                                            }.below(name.above)
                                            .padding(
                                                start = BAR_INSIDE - AROUND_CHIPS,
                                                end = BAR_INSIDE - AROUND_CHIPS,
                                            ).belowBottomPx {
                                                val closedPx = (BAR_AT_LABEL - AROUND_CHIPS).roundToPx()
                                                val openPx = (BAR_INSIDE - AROUND_CHIPS).roundToPx()
                                                if (runsOn == null) {
                                                    openPx
                                                } else if (!isThere) {
                                                    closedPx
                                                } else {
                                                    closedPx -
                                                        ((closedPx - openPx) * motion.progress.toFloat()).roundToInt()
                                                }
                                            },
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    // In another project all of them are other ones, and those are simply there.
                                    key(title) {
                                        SessionChips(
                                            sessions = sessions,
                                            open = open,
                                            onOpen = onOpen,
                                            onHold = onHold,
                                            onAdd = onAdd,
                                            isTight = isNarrow,
                                            modifier = Modifier.weight(1f, fill = isNarrow),
                                            hasPanel = hasPanel,
                                            isPanelThere = isThere,
                                            panelAbout = panelAbout,
                                            panelProgress = if (isThere) progressProvider else ZERO_PROGRESS,
                                            onPanelClose = onPanelClose,
                                            peakTracker = if (isThere) peakTracker else null,
                                            forkFlight = forkFlight,
                                            stateHolder = { chipsStateRef[0] = it },
                                        )
                                    }
                                    Box(Modifier.onGloballyPositioned { toolsWidthRef[0] = it.size.width }) {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            SessionTools(tools, tool, onTool, isNarrow)
                                        }
                                    }
                                }
                            },
                            {
                                if (isThere) {
                                    SessionPanelDivider(
                                        motion = motion,
                                        peakTracker = peakTracker,
                                        dividerColor = colors.divider,
                                    )
                                }
                            },
                            {
                                if (isThere) {
                                    Box(
                                        modifier =
                                            Modifier
                                                .semantics {
                                                    isTraversalGroup = true
                                                    traversalIndex = 1f
                                                }.onGloballyPositioned { forkFlight.contentCoords = it }
                                                .clipToBounds()
                                                .drawWithContent {
                                                    val alpha =
                                                        if (motion.isForkFlying) {
                                                            panelRestOpacity(motion.forkProgress).toFloat()
                                                        } else {
                                                            panelOpacity(motion.progress).toFloat()
                                                        }
                                                    if (hasPanel) {
                                                        val layer =
                                                            motion.contentLayer
                                                                ?: graphicsContext.createGraphicsLayer().also {
                                                                    motion.contentLayer = it
                                                                }
                                                        layer.alpha = 1f
                                                        layer.record { this@drawWithContent.drawContent() }
                                                        motion.hasRecordedContent = true
                                                        if (alpha > 0.001f) {
                                                            layer.alpha = alpha
                                                            drawLayer(layer)
                                                        }
                                                    } else if (motion.hasRecordedContent && alpha > 0.001f) {
                                                        motion.contentLayer?.let { layer ->
                                                            layer.alpha = alpha
                                                            val holes =
                                                                if (motion.isForkFlying) {
                                                                    forkFlight.items
                                                                } else {
                                                                    emptyList()
                                                                }
                                                            if (holes.isEmpty()) {
                                                                drawLayer(layer)
                                                            } else {
                                                                val canvas = drawContext.canvas
                                                                canvas.save()
                                                                try {
                                                                    for (item in holes) {
                                                                        val c = item.clipOutInContent
                                                                        if (c.width > 0f && c.height > 0f) {
                                                                            canvas.clipRect(
                                                                                c.left,
                                                                                c.top,
                                                                                c.right,
                                                                                c.bottom,
                                                                                ClipOp.Difference,
                                                                            )
                                                                        }
                                                                    }
                                                                    drawLayer(layer)
                                                                } finally {
                                                                    canvas.restore()
                                                                }
                                                            }
                                                        }
                                                    }
                                                },
                                    ) {
                                        if (hasPanel) {
                                            CompositionLocalProvider(LocalForkFlightRegistry provides forkFlight) {
                                                panel()
                                            }
                                        }
                                    }
                                }
                            },
                        ),
                    modifier = Modifier.align(Alignment.TopCenter),
                    measurePolicy = surfacePolicy,
                )
            }
            if (title != null) {
                val opens = onTitle ?: frame?.let { { it.toggleNames() } }
                val toolKeys = LocalToolKeys.current
                TagInEdge(
                    colors.accentPrimary,
                    opens.takeUnless { hasNames },
                    Modifier
                        .layoutId(BarEdge.UPPER)
                        .semantics { traversalIndex = -1f }
                        .then(if (toolKeys != null) Modifier.focusRequester(toolKeys.title) else Modifier)
                        .then(name.seen),
                ) {
                    WordsInTag(AnnotatedString(title), colors.onChrome)
                }
            }
            if (runsOn != null) {
                val lowerMod =
                    Modifier
                        .layoutId(BarEdge.LOWER)
                        .then(
                            if (isThere) {
                                Modifier
                                    .isGone()
                                    .graphicsLayer { alpha = runsOpacity(motion.progress).toFloat() }
                            } else {
                                Modifier
                            },
                        )
                RunsOnInEdge(
                    runsOn = runsOn,
                    onClick = if (isThere) null else onHold?.let { { it(open) } },
                    modifier = lowerMod,
                )
            }
            if (forkFlight.isActive) {
                ForkFlightOverlay(
                    controller = forkFlight,
                    sessions = sessions,
                    open = open,
                    isTight = isNarrow,
                    modifier = Modifier.layoutId(FlightOverlayId),
                )
            }
        },
        modifier =
            modifier
                .semantics { isTraversalGroup = true }
                .onPlaced { coords ->
                    forkFlight.barCoords = coords
                }.onGloballyPositioned { coords ->
                    forkFlight.barCoords = coords
                    barTopInWindowPx = coords.positionInWindow().y.roundToInt()
                }.then(escapeCloses),
        measurePolicy = outerPolicy,
    )
}

private val ZERO_PROGRESS: () -> Float = { 0f }
