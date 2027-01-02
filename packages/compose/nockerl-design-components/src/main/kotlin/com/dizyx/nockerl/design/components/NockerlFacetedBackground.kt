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
import com.dizyx.nockerl.design.components.ground.Shapes
import com.dizyx.nockerl.design.components.ground.View
import com.dizyx.nockerl.design.components.ground.WAVE_LASTS
import com.dizyx.nockerl.design.components.ground.Wave
import com.dizyx.nockerl.design.components.ground.buildGround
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
 * On older Android, in previews, on software bitmaps, and in Robolectric tests it draws one still
 * picture at 24 seconds from the software rasterizer, kept while size, density, color, and ground
 * stay the same.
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
    val canRun = animate && !paused && !isInspection && Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
    var runs by remember { mutableStateOf(false) }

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

    LaunchedEffect(clock, state, canRun) {
        val system = coroutineContext[MotionDurationScale]
        snapshotFlow { canRun && system?.scaleFactor != 0f }
            .distinctUntilChanged()
            .collectLatest { active ->
                state.isRunning = active
                runs = active
                if (!active) {
                    state.clearWaves()
                } else {
                    clock.runWhileAttached()
                }
            }
    }

    val rateModifier = if (canRun) Modifier.preferredFrameRate(TARGET_FRAME_RATE) else Modifier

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
                    val active = runs
                    if (active) {
                        // Reading tick here subscribes only the draw phase, never recomposition.
                        clock.tick
                    }
                    val nativeCanvas = drawContext.canvas.nativeCanvas
                    val useMesh =
                        Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE &&
                            !isInspection &&
                            !IS_ROBOLECTRIC &&
                            nativeCanvas.isHardwareAccelerated
                    var drewMesh = false
                    if (useMesh) {
                        val w = size.width / effectiveDpr
                        val h = size.height / effectiveDpr
                        val view = state.view
                        view.w = w
                        view.h = h
                        view.dpr = effectiveDpr
                        if (active) {
                            view.time = clock.time
                            state.fillViewWaves(clock.currentFrameNanos, w, h, effectiveDpr)
                        } else {
                            view.time = STILL
                            view.waveCount = 0
                        }
                        state.shapes.begin(effectiveDpr)
                        buildGround(ground, state.shapes, view)
                        drewMesh =
                            state.meshDrawer().draw(
                                canvas = nativeCanvas,
                                shapes = state.shapes,
                                widthPx = size.width,
                                heightPx = size.height,
                                dpr = effectiveDpr.toFloat(),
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

/** Per-ground mutable buffers and wave list; kept across frames so drawing allocates nothing. */
internal class GroundInstanceState {
    val shapes = Shapes()
    val view = View(waves = Array(MAX_WAVES) { Wave() }, waveCount = 0)
    val stillCache = GroundStillCache()
    private var mesh: Any? = null

    var windowPosX: Float = 0f
    var windowPosY: Float = 0f
    var hasPosition: Boolean = false
    var isRunning: Boolean = false

    private var lastW: Double = 0.0
    private var lastH: Double = 0.0
    private var lastDpr: Double = 1.0

    fun updateGeometry(
        windowX: Float,
        windowY: Float,
        w: Double,
        h: Double,
        dpr: Double,
    ) {
        windowPosX = windowX
        windowPosY = windowY
        hasPosition = true
        lastW = w
        lastH = h
        lastDpr = dpr
    }

    private val waveX = DoubleArray(MAX_WAVES)
    private val waveY = DoubleArray(MAX_WAVES)
    private val waveStartNanos = LongArray(MAX_WAVES)
    private val waveMuch = DoubleArray(MAX_WAVES)
    private val wavePending = BooleanArray(MAX_WAVES)
    private val waveFraction = FloatArray(MAX_WAVES)
    private var activeCount = 0

    internal val activeWaveCount: Int get() = activeCount

    @androidx.annotation.RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    fun meshDrawer(): GroundMeshDrawer {
        val existing = mesh
        if (existing != null) return existing as GroundMeshDrawer
        val created = GroundMeshDrawer()
        mesh = created
        return created
    }

    fun clearWaves() {
        activeCount = 0
        view.waveCount = 0
    }

    fun onWave(
        event: NockerlWaves.WaveEvent,
        nowNanos: Long,
    ) {
        if (nowNanos != GroundClock.INVALID_NANOS) prune(nowNanos)
        val idx =
            if (activeCount < MAX_WAVES) {
                activeCount++
            } else {
                // Drop the oldest wave when the small ring buffer is full.
                for (i in 1 until MAX_WAVES) {
                    waveX[i - 1] = waveX[i]
                    waveY[i - 1] = waveY[i]
                    waveStartNanos[i - 1] = waveStartNanos[i]
                    waveMuch[i - 1] = waveMuch[i]
                    wavePending[i - 1] = wavePending[i]
                    waveFraction[i - 1] = waveFraction[i]
                }
                MAX_WAVES - 1
            }
        val pos = event.windowPosition
        if (pos != null && hasPosition && lastW > 0.0) {
            waveX[idx] = (pos.x - windowPosX).toDouble() / lastDpr
            waveY[idx] = (pos.y - windowPosY).toDouble() / lastDpr
            wavePending[idx] = false
        } else if (pos == null && lastW > 0.0 && lastH > 0.0) {
            waveX[idx] = lastW * event.widthFraction
            waveY[idx] = lastH
            wavePending[idx] = false
        } else {
            waveX[idx] = (pos?.x ?: Float.NaN).toDouble()
            waveY[idx] = (pos?.y ?: Float.NaN).toDouble()
            waveFraction[idx] = event.widthFraction
            wavePending[idx] = true
        }
        waveStartNanos[idx] = GroundClock.INVALID_NANOS
        waveMuch[idx] = event.much
    }

    fun fillViewWaves(
        nowNanos: Long,
        w: Double,
        h: Double,
        dpr: Double,
    ) {
        lastW = w
        lastH = h
        lastDpr = dpr
        if (nowNanos == GroundClock.INVALID_NANOS) {
            view.waveCount = 0
            return
        }
        var keep = 0
        val dst = view.waves
        for (i in 0 until activeCount) {
            if (waveStartNanos[i] == GroundClock.INVALID_NANOS) {
                waveStartNanos[i] = nowNanos
            }
            val age = ((nowNanos - waveStartNanos[i]) / 1e9).coerceAtLeast(0.0)
            if (age > WAVE_LASTS) continue
            if (wavePending[i]) {
                if (!waveX[i].isNaN() && hasPosition) {
                    waveX[i] = (waveX[i] - windowPosX) / dpr
                    waveY[i] = (waveY[i] - windowPosY) / dpr
                } else {
                    waveX[i] = w * waveFraction[i]
                    waveY[i] = h
                }
                wavePending[i] = false
            }
            if (keep != i) {
                waveX[keep] = waveX[i]
                waveY[keep] = waveY[i]
                waveStartNanos[keep] = waveStartNanos[i]
                waveMuch[keep] = waveMuch[i]
                wavePending[keep] = false
            }
            val target = dst[keep]
            target.x = waveX[keep]
            target.y = waveY[keep]
            target.age = age
            target.much = waveMuch[keep]
            keep++
        }
        activeCount = keep
        view.waveCount = keep
    }

    private fun prune(nowNanos: Long) {
        var keep = 0
        for (i in 0 until activeCount) {
            val started = waveStartNanos[i]
            if (started != GroundClock.INVALID_NANOS && ((nowNanos - started) / 1e9) > WAVE_LASTS) continue
            if (keep != i) {
                waveX[keep] = waveX[i]
                waveY[keep] = waveY[i]
                waveStartNanos[keep] = waveStartNanos[i]
                waveMuch[keep] = waveMuch[i]
                wavePending[keep] = wavePending[i]
                waveFraction[keep] = waveFraction[i]
            }
            keep++
        }
        activeCount = keep
    }

    private companion object {
        const val MAX_WAVES = 8
    }
}

private const val TARGET_FRAME_RATE = 30f
private val IS_ROBOLECTRIC: Boolean = Build.FINGERPRINT.equals("robolectric", ignoreCase = true)
