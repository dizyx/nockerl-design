package com.dizyx.nockerl.design.components

import androidx.compose.runtime.ProvidableCompositionLocal
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.pointerInput
import com.dizyx.nockerl.design.components.ground.STILL
import com.dizyx.nockerl.design.components.ground.WAVE_LASTS
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlin.math.exp
import kotlin.math.min

/**
 * One clock shared by every [NockerlFacetedBackground] in the app, so the full-page ground and
 * smaller previews stay in lockstep and opening a new page never resets the motion.
 *
 * Paced to 30 pictures a second (`delay(24)` followed by `withFrameNanos`, advancing only when at
 * least 31.8 ms have elapsed). After 120 seconds without user activity, speed decays smoothly with
 * a 0.9 s time constant; once below 0.004, the loop parks completely with no delay and no frame
 * callbacks until activity or a wave arrives.
 *
 * All idle and wave intervals are measured on the frame clock itself so production (`Choreographer`)
 * and virtual test clocks behave identically.
 */
internal class GroundClock(
    private val sleepMillis: suspend (Long) -> Unit = { delay(it) },
    private val nextFrameNanos: suspend () -> Long = { withFrameNanos { it } },
) {
    /** Current ground time in seconds. Starts at [STILL] so nothing jumps on startup or pause. */
    var time: Double = STILL
        private set

    /** Current speed multiplier in 0..1. */
    var speed: Double = 1.0
        private set

    /** True while the loop is parked at rest with no pending delay or frame request. */
    var isResting: Boolean = false
        private set

    /** Timestamp of the most recent frame tick, in nanoseconds on the active frame clock. */
    var currentFrameNanos: Long = INVALID_NANOS
        private set

    /** Predicted ground time for the next tick (1/30 s ahead), used by the off-thread builder. */
    var nextTime: Double = STILL
        private set

    /** Predicted frame timestamp for the next tick (1/30 s ahead), so waves match when shown. */
    var nextTickNanos: Long = INVALID_NANOS
        private set

    /** False on the final tick before entering rest, so no speculative next frame is queued. */
    var hasNextTick: Boolean = true
        private set

    /** Monotonic counter incremented on each rendered frame; read only inside draw blocks. */
    var tick: Int by mutableIntStateOf(0)
        private set

    private var lastActivityNanos: Long = INVALID_NANOS
    private var lastWaveNanos: Long = INVALID_NANOS
    private var lastFrameNanos: Long = INVALID_NANOS
    private var pendingWake: Boolean = true
    private var pendingWave: Boolean = false
    private var subscribers: Int = 0
    private val leader = Mutex()
    private val wakeSignal = Channel<Unit>(Channel.CONFLATED)

    /** Records user activity (pointer, typing, window focus) and wakes a resting clock. */
    fun wake() {
        pendingWake = true
        wakeSignal.trySend(Unit)
    }

    /** Wakes a resting clock so an incoming wave runs in real time and then lets it rest again. */
    fun wakeForWave() {
        pendingWave = true
        wakeSignal.trySend(Unit)
    }

    /**
     * Drives the clock for as long as this coroutine is alive. Multiple grounds call this
     * concurrently; the [leader] mutex ensures only one runs the frame loop, and if that ground
     * leaves composition another waiting ground seamlessly takes over.
     */
    suspend fun runWhileAttached() {
        subscribers++
        try {
            leader.withLock {
                try {
                    loop()
                } finally {
                    isResting = false
                }
            }
        } finally {
            subscribers--
            if (subscribers == 0) {
                lastFrameNanos = INVALID_NANOS
                lastActivityNanos = INVALID_NANOS
                lastWaveNanos = INVALID_NANOS
                currentFrameNanos = INVALID_NANOS
                nextTickNanos = INVALID_NANOS
                nextTime = time
                hasNextTick = true
                speed = 1.0
                pendingWake = true
                pendingWave = false
            }
        }
    }

    private fun isActive(now: Long): Boolean =
        pendingWake || (lastActivityNanos != INVALID_NANOS && (now - lastActivityNanos) < IDLE_NANOS)

    private fun hasWave(now: Long): Boolean =
        pendingWave || (lastWaveNanos != INVALID_NANOS && (now - lastWaveNanos) < WAVE_LASTS_NANOS)

    private fun shouldRun(now: Long): Boolean = isActive(now) || hasWave(now) || speed >= STOP_SPEED

    private fun consumePending(now: Long) {
        if (pendingWake) {
            lastActivityNanos = now
            pendingWake = false
        }
        if (pendingWave) {
            lastWaveNanos = now
            pendingWave = false
        }
    }

    private fun updatePrediction(now: Long) {
        val runsNext = shouldRun(now)
        hasNextTick = runsNext
        if (!runsNext) {
            nextTime = time
            nextTickNanos = now
            return
        }
        val activeNext = isActive(now + TARGET_STEP_NANOS)
        val goal = if (activeNext) 1.0 else 0.0
        var predictedSpeed = speed + (goal - speed) * (1.0 - exp(-TARGET_STEP_SECONDS / SPEED_TAU_SECONDS))
        if (!activeNext && predictedSpeed < STOP_SPEED) {
            predictedSpeed = 0.0
        }
        nextTime = time + TARGET_STEP_SECONDS * predictedSpeed
        nextTickNanos = now + TARGET_STEP_NANOS
    }

    private suspend fun loop() {
        while (true) {
            wakeSignal.tryReceive()
            if (lastFrameNanos == INVALID_NANOS) {
                val now = nextFrameNanos()
                consumePending(now)
                lastFrameNanos = now
                currentFrameNanos = now
                if (!shouldRun(now)) {
                    speed = 0.0
                    hasNextTick = false
                    isResting = true
                    lastFrameNanos = INVALID_NANOS
                    wakeSignal.receive()
                    isResting = false
                    continue
                }
                updatePrediction(now)
                tick++
                continue
            }
            if (!shouldRun(lastFrameNanos)) {
                speed = 0.0
                hasNextTick = false
                isResting = true
                lastFrameNanos = INVALID_NANOS
                wakeSignal.receive()
                isResting = false
                continue
            }
            sleepMillis(DELAY_MILLIS)
            var frame = nextFrameNanos()
            while (frame >= lastFrameNanos && frame - lastFrameNanos < MIN_FRAME_NANOS) {
                frame = nextFrameNanos()
            }
            val past =
                if (frame < lastFrameNanos) {
                    0.0
                } else {
                    min((frame - lastFrameNanos) / 1e9, MAX_STEP_SECONDS)
                }
            lastFrameNanos = frame
            currentFrameNanos = frame
            consumePending(frame)
            val active = isActive(frame)
            val goal = if (active) 1.0 else 0.0
            speed += (goal - speed) * (1.0 - exp(-past / SPEED_TAU_SECONDS))
            if (!active && speed < STOP_SPEED) {
                speed = 0.0
            }
            time += past * speed
            updatePrediction(frame)
            tick++
        }
    }

    internal companion object {
        val shared: GroundClock by lazy { GroundClock() }

        const val IDLE_NANOS: Long = 120_000_000_000L
        const val WAVE_LASTS_NANOS: Long = (WAVE_LASTS * 1_000_000_000.0).toLong()
        const val DELAY_MILLIS: Long = 24L
        const val MIN_FRAME_NANOS: Long = 31_800_000L
        const val TARGET_STEP_NANOS: Long = 33_333_333L
        const val TARGET_STEP_SECONDS: Double = 1.0 / 30.0
        const val MAX_STEP_SECONDS: Double = 0.120
        const val SPEED_TAU_SECONDS: Double = 0.9
        const val STOP_SPEED: Double = 0.004
        const val INVALID_NANOS: Long = Long.MIN_VALUE
    }
}

internal val LocalGroundClock: ProvidableCompositionLocal<GroundClock> =
    staticCompositionLocalOf { GroundClock.shared }

/**
 * Observes finger or mouse events in the [PointerEventPass.Initial] pass without consuming them,
 * waking [clock] whenever somebody interacts with the screen. Programmatic or inertial scrolling
 * produces no pointer events and therefore does not wake the ground.
 */
internal fun Modifier.wakeGroundOnPointer(clock: GroundClock): Modifier =
    pointerInput(clock) {
        awaitPointerEventScope {
            while (true) {
                awaitPointerEvent(PointerEventPass.Initial)
                clock.wake()
            }
        }
    }
