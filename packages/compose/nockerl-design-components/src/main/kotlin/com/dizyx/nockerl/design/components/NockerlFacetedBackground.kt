package com.dizyx.nockerl.design.components

import android.os.Build
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.colorspace.ColorSpaces
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.preferredFrameRate
import androidx.compose.ui.unit.IntSize
import com.dizyx.nockerl.design.components.ground.STILL
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.LocalNockerlGround
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlGround
import kotlinx.coroutines.flow.collectLatest
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlin.math.roundToInt

/**
 * The geometric ground behind every page. Draws one of the eight [NockerlGround] surfaces using
 * `chatBg` from [LocalNockerlColors], moving smoothly at 30 frames a second on Android 14+ with a
 * graphics chip, carrying waves from [LocalNockerlWaves], and resting after two minutes without
 * activity.
 *
 * While moving, the next frame's arithmetic and mesh are built on a worker thread so `drawBehind`
 * only calls `drawMesh`. On older Android, in previews, on software bitmaps, and in Robolectric
 * tests it draws one still picture at 24 seconds from the software rasterizer, kept while size,
 * density, color, and ground stay the same.
 *
 * Motion stops automatically when system animations are turned off, and follows changes to that
 * setting while on screen.
 *
 * @param modifier layout modifier: typically `Modifier.matchParentSize()`.
 * @param animate when `true` (default) the ground moves while active; when `false` it shows the
 *   still picture at 24 seconds with no waves and no clock.
 * @param paused when `true` the clock stops while the ground stays on screen. Composed with
 *   [animate]: motion runs only when `animate && !paused`.
 * @param ground which of the eight grounds to draw. Defaults to [LocalNockerlGround].
 */
@Composable
fun NockerlFacetedBackground(
    modifier: Modifier = Modifier,
    animate: Boolean = true,
    paused: Boolean = false,
    ground: NockerlGround = LocalNockerlGround.current,
) {
    GroundSurface(
        ground = ground,
        modifier = modifier.fillMaxSize(),
        animate = animate,
        paused = paused,
    )
}

/**
 * The same with content on top. Tells every part inside [content] that it stands directly on the
 * ground ([LocalNockerlOnTriangles]), and wakes a resting ground on pointer input.
 *
 * @param modifier how large it is. Without one, it is as large as its content.
 * @param animate when `true` (default) the ground moves while active; `false` freezes it at 24s.
 * @param paused when `true` the clock stops while the ground stays on screen.
 * @param ground which of the eight grounds to draw. Defaults to [LocalNockerlGround].
 * @param content what stands on the ground.
 */
@Composable
fun NockerlFacetedBackground(
    modifier: Modifier = Modifier,
    animate: Boolean = true,
    paused: Boolean = false,
    ground: NockerlGround = LocalNockerlGround.current,
    content: @Composable BoxScope.() -> Unit,
) {
    val clock = LocalGroundClock.current
    Box(modifier.wakeGroundOnPointer(clock)) {
        NockerlFacetedBackground(Modifier.matchParentSize(), animate, paused, ground)
        OnTriangles { content() }
    }
}

/**
 * Inner ground surface shared by [NockerlFacetedBackground] and the settings choice.
 *
 * @param zoom scale factor for the pattern: `0.5f` renders the pattern at half size (a virtual page
 *   twice as large at half density).
 */
@Composable
internal fun GroundSurface(
    ground: NockerlGround,
    modifier: Modifier = Modifier,
    animate: Boolean = true,
    paused: Boolean = false,
    zoom: Float = 1f,
) {
    val colors = LocalNockerlColors.current
    val baseColor = colors.chatBg
    val srgb = remember(baseColor) { baseColor.convert(ColorSpaces.Srgb) }
    val baseArgb = remember(srgb) { srgb.toArgb() }
    val density = LocalDensity.current.density
    val isInspection = LocalInspectionMode.current
    val clock = LocalGroundClock.current
    val waves = LocalNockerlWaves.current
    val windowInfo = LocalWindowInfo.current

    val state = remember { GroundInstanceState() }
    val canAnimate = animate && !isInspection && Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
    var animationsEnabled by remember { mutableStateOf(true) }

    DisposableEffect(state) {
        onDispose { state.dispose() }
    }

    DisposableEffect(waves, clock, state) {
        val listener =
            NockerlWaves.WaveListener { event ->
                if (state.isRunning) {
                    state.onWave(event, clock.currentFrameNanos)
                    clock.wakeForWave()
                }
            }
        waves.addListener(listener)
        onDispose { waves.removeListener(listener) }
    }

    LaunchedEffect(clock, windowInfo) {
        var wasFocused = windowInfo.isWindowFocused
        snapshotFlow { windowInfo.isWindowFocused }
            .distinctUntilChanged()
            .collect { focused ->
                if (focused && !wasFocused) clock.wake()
                wasFocused = focused
            }
    }

    LaunchedEffect(clock, state, canAnimate, paused) {
        val system = coroutineContext[MotionDurationScale]
        snapshotFlow { system?.scaleFactor != 0f }
            .distinctUntilChanged()
            .collectLatest { enabled ->
                animationsEnabled = enabled
                val active = canAnimate && !paused && enabled
                state.isRunning = active
                if (!active) {
                    state.clearWaves()
                } else {
                    clock.runWhileAttached()
                }
            }
    }

    val rateModifier = if (canAnimate && !paused) Modifier.preferredFrameRate(TARGET_FRAME_RATE) else Modifier

    Spacer(
        modifier =
            modifier
                .then(rateModifier)
                .clipToBounds()
                .onGloballyPositioned { coords ->
                    val pos = coords.positionInWindow()
                    val effectiveDpr = (density * zoom).toDouble().coerceAtLeast(0.01)
                    state.updateGeometry(
                        windowX = pos.x,
                        windowY = pos.y,
                        w = coords.size.width / effectiveDpr,
                        h = coords.size.height / effectiveDpr,
                        dpr = effectiveDpr,
                    )
                }.drawBehind {
                    val widthPx = size.width.roundToInt()
                    val heightPx = size.height.roundToInt()
                    if (widthPx <= 0 || heightPx <= 0) return@drawBehind
                    val effectiveDpr = (density * zoom).toDouble().coerceAtLeast(0.01)
                    val runMode =
                        when {
                            !canAnimate || !animationsEnabled -> GroundRunMode.STILL
                            paused -> GroundRunMode.PAUSED
                            else -> GroundRunMode.RUNNING
                        }
                    // Reading tick here subscribes only the draw phase, never recomposition.
                    val currentTick = if (runMode == GroundRunMode.RUNNING) clock.tick else STILL_TICK
                    val nativeCanvas = drawContext.canvas.nativeCanvas
                    val useMesh =
                        Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE &&
                            !isInspection &&
                            !IS_ROBOLECTRIC &&
                            nativeCanvas.isHardwareAccelerated
                    var drewMesh = false
                    if (useMesh) {
                        drewMesh =
                            state.drawHardware(
                                canvas = nativeCanvas,
                                tick = currentTick,
                                ground = ground,
                                widthPx = widthPx,
                                heightPx = heightPx,
                                dpr = effectiveDpr,
                                nowTime = if (runMode == GroundRunMode.STILL) STILL else clock.time,
                                nowFrameNanos =
                                    if (runMode == GroundRunMode.RUNNING) {
                                        clock.currentFrameNanos
                                    } else {
                                        GroundClock.INVALID_NANOS
                                    },
                                nextTime = clock.nextTime,
                                nextFrameNanos = clock.nextTickNanos,
                                mode = runMode,
                                scheduleNext = runMode == GroundRunMode.RUNNING && clock.hasNextTick,
                                baseR = srgb.red,
                                baseG = srgb.green,
                                baseB = srgb.blue,
                            )
                    }
                    if (!drewMesh) {
                        val bitmap =
                            state.stillCache.get(
                                shapes = state.shapes,
                                ground = ground,
                                widthPx = widthPx,
                                heightPx = heightPx,
                                dpr = effectiveDpr,
                                baseArgb = baseArgb,
                                baseR = srgb.red.toDouble(),
                                baseG = srgb.green.toDouble(),
                                baseB = srgb.blue.toDouble(),
                            )
                        if (bitmap != null) {
                            drawImage(bitmap, dstSize = IntSize(widthPx, heightPx))
                        } else {
                            drawRect(color = baseColor)
                        }
                    }
                },
    )
}

private const val STILL_TICK = -1
private const val TARGET_FRAME_RATE = 30f
private val IS_ROBOLECTRIC: Boolean = Build.FINGERPRINT.equals("robolectric", ignoreCase = true)
