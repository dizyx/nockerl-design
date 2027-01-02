package com.dizyx.nockerl.design.components

import android.graphics.Canvas
import android.graphics.Mesh
import android.os.Build
import androidx.annotation.RequiresApi
import com.dizyx.nockerl.design.components.ground.STILL
import com.dizyx.nockerl.design.components.ground.Shapes
import com.dizyx.nockerl.design.components.ground.View
import com.dizyx.nockerl.design.components.ground.WAVE_LASTS
import com.dizyx.nockerl.design.components.ground.Wave
import com.dizyx.nockerl.design.components.ground.buildGround
import com.dizyx.nockerl.design.tokens.NockerlGround

/**
 * Per-ground mutable buffers, wave ring buffer, and off-main-thread hardware mesh pipeline.
 * Kept across frames so steady-state drawing allocates nothing.
 */
internal class GroundInstanceState {
    val shapes = Shapes()
    val view = View(waves = Array(MAX_WAVES) { Wave() }, waveCount = 0)
    val stillCache = GroundStillCache()
    private var hardwarePipeline: Any? = null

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

    fun dispose() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            (hardwarePipeline as? HardwarePipeline)?.dispose()
        }
        hardwarePipeline = null
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    fun drawHardware(
        canvas: Canvas,
        tick: Int,
        ground: NockerlGround,
        widthPx: Int,
        heightPx: Int,
        dpr: Double,
        nowTime: Double,
        nowFrameNanos: Long,
        nextTime: Double,
        nextFrameNanos: Long,
        running: Boolean,
        scheduleNext: Boolean,
        baseR: Float,
        baseG: Float,
        baseB: Float,
    ): Boolean {
        val pipeline = getOrCreatePipeline()
        return pipeline.draw(
            canvas = canvas,
            tick = tick,
            ground = ground,
            widthPx = widthPx,
            heightPx = heightPx,
            dpr = dpr,
            nowTime = nowTime,
            nowFrameNanos = nowFrameNanos,
            nextTime = nextTime,
            nextFrameNanos = nextFrameNanos,
            running = running,
            scheduleNext = scheduleNext,
            baseR = baseR,
            baseG = baseG,
            baseB = baseB,
        )
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private fun getOrCreatePipeline(): HardwarePipeline {
        val existing = hardwarePipeline
        if (existing != null) return existing as HardwarePipeline
        val created = HardwarePipeline(this)
        hardwarePipeline = created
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
        dstView: View = view,
    ) {
        lastW = w
        lastH = h
        lastDpr = dpr
        if (nowNanos == GroundClock.INVALID_NANOS) {
            dstView.waveCount = 0
            return
        }
        var keep = 0
        val dst = dstView.waves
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
        dstView.waveCount = keep
    }

    /** Copies active waves at [targetNanos] into [dstView], stamping uninitialized waves at [baseNanos]. */
    internal fun snapshotWavesFor(
        targetNanos: Long,
        baseNanos: Long,
        w: Double,
        h: Double,
        dpr: Double,
        dstView: View,
    ) {
        if (targetNanos == GroundClock.INVALID_NANOS) {
            dstView.waveCount = 0
            return
        }
        val stampBase = if (baseNanos != GroundClock.INVALID_NANOS) baseNanos else targetNanos
        var out = 0
        val dst = dstView.waves
        for (i in 0 until activeCount) {
            if (waveStartNanos[i] == GroundClock.INVALID_NANOS) {
                waveStartNanos[i] = stampBase
            }
            val age = ((targetNanos - waveStartNanos[i]) / 1e9).coerceAtLeast(0.0)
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
            val target = dst[out++]
            target.x = waveX[i]
            target.y = waveY[i]
            target.age = age
            target.much = waveMuch[i]
        }
        dstView.waveCount = out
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

    /**
     * API 34+ hardware pipeline: keeps separate sync and worker buffers so `drawBehind` only calls
     * `drawMesh` while moving, and builds the next frame on [GroundWorker.executor].
     */
    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private class HardwarePipeline(
        private val owner: GroundInstanceState,
    ) {
        private val syncDrawer = GroundMeshDrawer()
        private val workerDrawer = GroundMeshDrawer()
        private val workerShapes = Shapes()
        private val workerView = View(waves = Array(MAX_WAVES) { Wave() }, waveCount = 0)

        private val pendingLock = Any()
        private var pendingGen: Int = 0
        private var pendingGround: NockerlGround = NockerlGround.PLATES
        private var pendingWidthPx: Int = 0
        private var pendingHeightPx: Int = 0
        private var pendingDpr: Double = 1.0
        private var pendingTime: Double = STILL
        private val pendingWavesView = View(waves = Array(MAX_WAVES) { Wave() }, waveCount = 0)
        private var currentBaseNanos: Long = GroundClock.INVALID_NANOS

        private val workerRunnable: Runnable =
            Runnable {
                val gen: Int
                val g: NockerlGround
                val wp: Int
                val hp: Int
                val d: Double
                synchronized(pendingLock) {
                    gen = pendingGen
                    g = pendingGround
                    wp = pendingWidthPx
                    hp = pendingHeightPx
                    d = pendingDpr
                    workerView.w = wp / d
                    workerView.h = hp / d
                    workerView.dpr = d
                    workerView.time = pendingTime
                    val count = pendingWavesView.waveCount
                    workerView.waveCount = count
                    for (i in 0 until count) {
                        val src = pendingWavesView.waves[i]
                        val dst = workerView.waves[i]
                        dst.x = src.x
                        dst.y = src.y
                        dst.age = src.age
                        dst.much = src.much
                    }
                }
                if (!queue.isCurrent(gen)) return@Runnable
                workerShapes.begin(d)
                buildGround(g, workerShapes, workerView)
                if (!queue.isCurrent(gen)) return@Runnable
                val built = workerDrawer.buildMesh(workerShapes, wp.toFloat(), hp.toFloat(), d.toFloat())
                queue.completeAsync(gen, g, wp, hp, d, built)
            }

        private val queue: GroundFrameQueue<Mesh> =
            GroundFrameQueue(
                buildSync = { ground, widthPx, heightPx, dpr, time, frameNanos ->
                    val w = widthPx / dpr
                    val h = heightPx / dpr
                    val v = owner.view
                    v.w = w
                    v.h = h
                    v.dpr = dpr
                    v.time = time
                    if (frameNanos != GroundClock.INVALID_NANOS) {
                        owner.fillViewWaves(frameNanos, w, h, dpr, v)
                    } else {
                        v.waveCount = 0
                    }
                    owner.shapes.begin(dpr)
                    buildGround(ground, owner.shapes, v)
                    syncDrawer.buildMesh(owner.shapes, widthPx.toFloat(), heightPx.toFloat(), dpr.toFloat())
                },
                scheduleAsync = { gen, ground, widthPx, heightPx, dpr, time, frameNanos ->
                    synchronized(pendingLock) {
                        pendingGen = gen
                        pendingGround = ground
                        pendingWidthPx = widthPx
                        pendingHeightPx = heightPx
                        pendingDpr = dpr
                        pendingTime = time
                        owner.snapshotWavesFor(
                            targetNanos = frameNanos,
                            baseNanos = currentBaseNanos,
                            w = widthPx / dpr,
                            h = heightPx / dpr,
                            dpr = dpr,
                            dstView = pendingWavesView,
                        )
                        GroundWorker.executor.execute(workerRunnable)
                    }
                },
            )

        fun draw(
            canvas: Canvas,
            tick: Int,
            ground: NockerlGround,
            widthPx: Int,
            heightPx: Int,
            dpr: Double,
            nowTime: Double,
            nowFrameNanos: Long,
            nextTime: Double,
            nextFrameNanos: Long,
            running: Boolean,
            scheduleNext: Boolean,
            baseR: Float,
            baseG: Float,
            baseB: Float,
        ): Boolean {
            currentBaseNanos = nowFrameNanos
            val mesh =
                queue.frameForTick(
                    tick = tick,
                    ground = ground,
                    widthPx = widthPx,
                    heightPx = heightPx,
                    dpr = dpr,
                    nowTime = nowTime,
                    nowFrameNanos = nowFrameNanos,
                    nextTime = nextTime,
                    nextFrameNanos = nextFrameNanos,
                    running = running,
                    scheduleNext = scheduleNext,
                ) ?: return false
            syncDrawer.drawMesh(canvas, mesh, baseR, baseG, baseB)
            return true
        }

        fun dispose() {
            queue.dispose()
        }
    }

    private companion object {
        const val MAX_WAVES = 8
    }
}
