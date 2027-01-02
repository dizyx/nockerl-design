package com.dizyx.nockerl.design.components

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import com.dizyx.nockerl.design.components.ground.STILL
import com.dizyx.nockerl.design.components.ground.WAVE_LASTS
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Job
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

/**
 * Pure-JVM tests for [GroundClock], [NockerlWaves], and [GroundInstanceState] with a deterministic
 * virtual clock: 30 fps pacing on 60 Hz and 120 Hz screens, resting after two minutes with zero
 * delays or frames, waking on activity and on a wave during rest, and seamless handoff between two
 * grounds when one leaves.
 */
class GroundClockTest {
    /** Simulates a screen refresh rate (60 Hz or 120 Hz) and counts every delay and frame call. */
    private class FakeScreen(
        refreshHz: Int,
    ) {
        val framePeriodNanos: Long = (1_000_000_000.0 / refreshHz).toLong()
        var nowNanos: Long = 0L
            private set
        var delayCalls: Int = 0
            private set
        var frameCalls: Int = 0
            private set

        private var pendingWait: CompletableDeferred<Unit>? = null
        private var targetNanos: Long = Long.MAX_VALUE
        private var pendingFrame: CompletableDeferred<Long>? = null

        val clock: GroundClock =
            GroundClock(
                sleepMillis = { millis ->
                    delayCalls++
                    val wait = CompletableDeferred<Unit>()
                    pendingWait = wait
                    targetNanos = nowNanos + millis * 1_000_000L
                    try {
                        wait.await()
                    } catch (e: CancellationException) {
                        if (pendingWait === wait) pendingWait = null
                        throw e
                    }
                },
                nextFrameNanos = {
                    frameCalls++
                    val frame = CompletableDeferred<Long>()
                    pendingFrame = frame
                    try {
                        frame.await()
                    } catch (e: CancellationException) {
                        if (pendingFrame === frame) pendingFrame = null
                        throw e
                    }
                },
            )

        /** Advances virtual time by [durationMillis], delivering vsyncs and delays along the way. */
        suspend fun advanceMillis(durationMillis: Long) {
            val endNanos = nowNanos + durationMillis * 1_000_000L
            while (true) {
                repeat(4) { kotlinx.coroutines.yield() }
                val nextVsync = ((nowNanos / framePeriodNanos) + 1) * framePeriodNanos
                val delayDue = if (pendingWait != null) targetNanos else Long.MAX_VALUE
                val frameDue = if (pendingFrame != null) nextVsync else Long.MAX_VALUE
                val nextEvent = minOf(delayDue, frameDue)
                if (nextEvent > endNanos) break
                nowNanos = nextEvent
                if (pendingWait != null && targetNanos <= nowNanos) {
                    val w = pendingWait!!
                    pendingWait = null
                    targetNanos = Long.MAX_VALUE
                    w.complete(Unit)
                }
                if (pendingFrame != null && nextVsync <= nowNanos) {
                    val f = pendingFrame!!
                    pendingFrame = null
                    f.complete(nowNanos)
                }
            }
            nowNanos = endNanos
            kotlinx.coroutines.yield()
        }

        /** Jumps virtual time directly (simulating a long stall) and delivers one vsync. */
        suspend fun stallMillis(durationMillis: Long) {
            kotlinx.coroutines.yield()
            nowNanos += durationMillis * 1_000_000L
            pendingWait?.let {
                pendingWait = null
                targetNanos = Long.MAX_VALUE
                it.complete(Unit)
            }
            kotlinx.coroutines.yield()
            pendingFrame?.let {
                pendingFrame = null
                it.complete(nowNanos)
            }
            kotlinx.coroutines.yield()
        }
    }

    @Test
    fun `runs at 30 pictures a second on a 60 Hz screen`() =
        runBlocking {
            val screen = FakeScreen(refreshHz = 60)
            val job = launch(start = CoroutineStart.UNDISPATCHED) { screen.clock.runWhileAttached() }
            try {
                // Warm up first frame
                screen.advanceMillis(100)
                val startTick = screen.clock.tick
                val startTime = screen.clock.time
                screen.advanceMillis(2_000)
                val ticks = screen.clock.tick - startTick
                assertTrue("expected ~60 ticks in 2s on 60 Hz, got $ticks", ticks in 59..61)
                assertEquals(2.0, screen.clock.time - startTime, 0.08)
            } finally {
                job.cancel()
            }
        }

    @Test
    fun `runs at 30 pictures a second on a 120 Hz screen`() =
        runBlocking {
            val screen = FakeScreen(refreshHz = 120)
            val job = launch(start = CoroutineStart.UNDISPATCHED) { screen.clock.runWhileAttached() }
            try {
                screen.advanceMillis(100)
                val startTick = screen.clock.tick
                val startTime = screen.clock.time
                screen.advanceMillis(2_000)
                val ticks = screen.clock.tick - startTick
                assertTrue("expected ~60 ticks in 2s on 120 Hz, got $ticks", ticks in 59..61)
                assertEquals(2.0, screen.clock.time - startTime, 0.08)
            } finally {
                job.cancel()
            }
        }

    @Test
    fun `begins at STILL and clamps a single step to 120 ms`() =
        runBlocking {
            val screen = FakeScreen(refreshHz = 60)
            assertEquals(STILL, screen.clock.time, 0.0)
            val job = launch(start = CoroutineStart.UNDISPATCHED) { screen.clock.runWhileAttached() }
            try {
                screen.advanceMillis(50)
                val before = screen.clock.time
                screen.stallMillis(800)
                val step = screen.clock.time - before
                assertTrue("step $step should be clamped to <= 0.120s", step <= 0.1201 && step >= 0.119)
            } finally {
                job.cancel()
            }
        }

    @Test
    fun `comes to rest after 120 seconds and schedules zero delays or frames`() =
        runBlocking {
            val screen = FakeScreen(refreshHz = 60)
            val job = launch(start = CoroutineStart.UNDISPATCHED) { screen.clock.runWhileAttached() }
            try {
                // Still running at 119 seconds.
                screen.advanceMillis(119_000)
                assertFalse("should still be active before 120s", screen.clock.isResting)
                assertTrue("speed should stay near 1 before 120s", screen.clock.speed > 0.99)
                assertTrue("hasNextTick while active", screen.clock.hasNextTick)
                assertEquals(
                    "nextTickNanos predicts 1/30s ahead",
                    screen.clock.currentFrameNanos + GroundClock.TARGET_STEP_NANOS,
                    screen.clock.nextTickNanos,
                )
                assertTrue("nextTime advances past current time", screen.clock.nextTime > screen.clock.time + 0.02)

                // Slows down smoothly with tau = 0.9s after 120s (at 122s speed ~= exp(-2/0.9) ~= 0.11).
                screen.advanceMillis(3_000)
                assertFalse("still slowing down at 122s", screen.clock.isResting)
                assertTrue("speed decaying smoothly at 122s: ${screen.clock.speed}", screen.clock.speed in 0.05..0.20)

                // Stops completely within ~6 seconds of 120s (0.9 * ln(250) ~= 4.97s).
                screen.advanceMillis(4_000)
                assertTrue("should be resting after 126s", screen.clock.isResting)
                assertFalse("hasNextTick is false at rest", screen.clock.hasNextTick)
                assertEquals(0.0, screen.clock.speed, 0.0)

                val ticksAtRest = screen.clock.tick
                val delaysAtRest = screen.delayCalls
                val framesAtRest = screen.frameCalls
                val timeAtRest = screen.clock.time

                // Advance another 60 seconds: nothing may run at all.
                screen.advanceMillis(60_000)
                assertEquals("no ticks while resting", ticksAtRest, screen.clock.tick)
                assertEquals("no delays while resting", delaysAtRest, screen.delayCalls)
                assertEquals("no frames while resting", framesAtRest, screen.frameCalls)
                assertEquals("time frozen while resting", timeAtRest, screen.clock.time, 0.0)

                // Waking resumes smoothly without jumping.
                screen.clock.wake()
                screen.advanceMillis(1_000)
                assertFalse("should be awake after wake()", screen.clock.isResting)
                assertTrue("ticks advance after wake()", screen.clock.tick > ticksAtRest + 20)
                assertTrue("speed ramps smoothly", screen.clock.speed in 0.5..0.85)
                assertTrue("time advances after wake()", screen.clock.time > timeAtRest + 0.3)
            } finally {
                job.cancel()
            }
        }

    @Test
    fun `wave wakes a resting ground for WAVE_LASTS and then lets it rest again`() =
        runBlocking {
            val screen = FakeScreen(refreshHz = 60)
            val job = launch(start = CoroutineStart.UNDISPATCHED) { screen.clock.runWhileAttached() }
            try {
                screen.advanceMillis(127_000)
                assertTrue("resting before wave", screen.clock.isResting)

                val ticksBeforeWave = screen.clock.tick
                screen.clock.wakeForWave()
                screen.advanceMillis(2_000)
                assertFalse("awake while wave runs", screen.clock.isResting)
                val ticksMidWave = screen.clock.tick
                assertTrue("draws ~60 frames in 2s of wave", ticksMidWave - ticksBeforeWave in 55..65)

                // After WAVE_LASTS (4.5s) it must return to rest with zero delays or frames.
                screen.advanceMillis(3_000)
                assertTrue("resting again after wave", screen.clock.isResting)

                val ticksAfter = screen.clock.tick
                val delaysAfter = screen.delayCalls
                val framesAfter = screen.frameCalls
                screen.advanceMillis(10_000)
                assertEquals(ticksAfter, screen.clock.tick)
                assertEquals(delaysAfter, screen.delayCalls)
                assertEquals(framesAfter, screen.frameCalls)
            } finally {
                job.cancel()
            }
        }

    @Test
    fun `two grounds share one clock and hand off cleanly when the first leaves`() =
        runBlocking {
            val screen = FakeScreen(refreshHz = 60)
            val first: Job = launch(start = CoroutineStart.UNDISPATCHED) { screen.clock.runWhileAttached() }
            val second: Job = launch(start = CoroutineStart.UNDISPATCHED) { screen.clock.runWhileAttached() }
            try {
                screen.advanceMillis(500)
                val tickWhenFirstLeaves = screen.clock.tick
                val timeWhenFirstLeaves = screen.clock.time
                first.cancelAndJoin()

                screen.advanceMillis(1_000)
                val ticksAfterHandoff = screen.clock.tick - tickWhenFirstLeaves
                assertTrue("second ground keeps 30 fps running: $ticksAfterHandoff", ticksAfterHandoff in 28..32)
                assertEquals(1.0, screen.clock.time - timeWhenFirstLeaves, 0.08)

                second.cancel()
                val delaysStopped = screen.delayCalls
                val framesStopped = screen.frameCalls
                screen.advanceMillis(2_000)
                assertEquals(delaysStopped, screen.delayCalls)
                assertEquals(framesStopped, screen.frameCalls)
            } finally {
                first.cancel()
                second.cancel()
            }
        }

    @Test
    fun `waves resolve from last used box, sole box, or lower edge fallback`() {
        val waves = NockerlWaves()
        val seen = mutableListOf<NockerlWaves.WaveEvent>()
        val listener = NockerlWaves.WaveListener { seen += it }
        waves.addListener(listener)

        // No box: null windowPosition, fallback fractions 0.8 / 0.1.
        waves.sent()
        waves.answer()
        assertEquals(null, seen[0].windowPosition)
        assertEquals(0.8f, seen[0].widthFraction, 1e-6f)
        assertEquals(1.0, seen[0].much, 1e-6)
        assertEquals(null, seen[1].windowPosition)
        assertEquals(0.1f, seen[1].widthFraction, 1e-6f)
        assertEquals(0.7, seen[1].much, 1e-6)

        // One box registered: automatically used.
        val boxA = Any()
        waves.registerBox(boxA, Rect(100f, 800f, 500f, 860f), density = 2f)
        waves.sent()
        waves.answer()
        assertEquals(Offset(420f, 800f), seen[2].windowPosition)
        assertEquals(Offset(140f, 680f), seen[3].windowPosition)

        // Second box registered: last used wins.
        val boxB = Any()
        waves.registerBox(boxB, Rect(20f, 500f, 320f, 560f), density = 3f)
        waves.markUsed(boxB)
        waves.answer()
        assertEquals(Offset(50f, 320f), seen[4].windowPosition)

        // Explicit position overrides any box.
        waves.sent(Offset(12f, 34f))
        assertEquals(Offset(12f, 34f), seen[5].windowPosition)

        // GroundInstanceState keeps waves in its own coordinates and expires them after WAVE_LASTS.
        val state = GroundInstanceState()
        state.updateGeometry(windowX = 10f, windowY = 20f, w = 200.0, h = 400.0, dpr = 2.0)
        state.onWave(seen[5], nowNanos = 1_000_000_000L)
        state.fillViewWaves(nowNanos = 1_000_000_000L, w = 200.0, h = 400.0, dpr = 2.0)
        assertEquals(0.0, state.view.waves[0].age, 1e-6)
        state.fillViewWaves(nowNanos = 2_000_000_000L, w = 200.0, h = 400.0, dpr = 2.0)
        assertEquals(1, state.view.waveCount)
        assertTrue(abs(state.view.waves[0].x - 1.0) < 1e-6)
        assertTrue(abs(state.view.waves[0].y - 7.0) < 1e-6)
        assertEquals(1.0, state.view.waves[0].age, 1e-6)

        val afterExpiry = 1_000_000_000L + ((WAVE_LASTS + 0.1) * 1e9).toLong()
        state.fillViewWaves(nowNanos = afterExpiry, w = 200.0, h = 400.0, dpr = 2.0)
        assertEquals(0, state.view.waveCount)
    }
}
