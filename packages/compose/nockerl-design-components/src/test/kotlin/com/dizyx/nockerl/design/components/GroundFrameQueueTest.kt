package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.components.ground.STILL
import com.dizyx.nockerl.design.tokens.NockerlGround
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Pure-JVM tests for [GroundFrameQueue] without `android.graphics.Mesh`: verifies tick-by-tick
 * promotion, late worker jobs, mid-job size/ground/density changes, pause without jumping to 24s,
 * rest, and page disposal.
 */
class GroundFrameQueueTest {
    private data class BuiltFrame(
        val ground: NockerlGround,
        val widthPx: Int,
        val heightPx: Int,
        val dpr: Double,
        val time: Double,
        val frameNanos: Long,
        val sync: Boolean,
    )

    private class ScheduledJob(
        val generation: Int,
        val ground: NockerlGround,
        val widthPx: Int,
        val heightPx: Int,
        val dpr: Double,
        val time: Double,
        val frameNanos: Long,
    )

    private class Harness {
        val syncBuilt = mutableListOf<BuiltFrame>()
        val scheduled = ArrayDeque<ScheduledJob>()
        var totalScheduled: Int = 0
            private set
        var cancelCalls: Int = 0
            private set

        val queue: GroundFrameQueue<BuiltFrame> =
            GroundFrameQueue(
                buildSync = { ground, widthPx, heightPx, dpr, time, frameNanos ->
                    BuiltFrame(ground, widthPx, heightPx, dpr, time, frameNanos, sync = true).also {
                        syncBuilt += it
                    }
                },
                scheduleAsync = { gen, ground, widthPx, heightPx, dpr, time, frameNanos ->
                    totalScheduled++
                    scheduled.addLast(ScheduledJob(gen, ground, widthPx, heightPx, dpr, time, frameNanos))
                },
                cancelAsync = { cancelCalls++ },
            )

        fun tick(
            tick: Int,
            ground: NockerlGround,
            widthPx: Int,
            heightPx: Int,
            dpr: Double = 2.0,
            nowTime: Double,
            nowFrameNanos: Long,
            nextTime: Double = nowTime + 0.033,
            nextFrameNanos: Long = nowFrameNanos + 33_000_000L,
            mode: GroundRunMode = GroundRunMode.RUNNING,
            scheduleNext: Boolean = mode == GroundRunMode.RUNNING,
        ): BuiltFrame? =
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
                mode = mode,
                scheduleNext = scheduleNext,
            )

        fun finishNextJob(): BuiltFrame {
            val job = scheduled.removeFirst()
            val frame =
                BuiltFrame(
                    ground = job.ground,
                    widthPx = job.widthPx,
                    heightPx = job.heightPx,
                    dpr = job.dpr,
                    time = job.time,
                    frameNanos = job.frameNanos,
                    sync = false,
                )
            queue.completeAsync(job.generation, job.ground, job.widthPx, job.heightPx, job.dpr, frame)
            return frame
        }
    }

    @Test
    fun `shows sync first frame, promotes off-thread frames on each tick, and skips rebuild on same tick`() {
        val h = Harness()
        val step = 1.0 / 30.0
        val stepNanos = 33_333_333L

        // Tick 0: first frame built synchronously, next frame scheduled for tick 1.
        val f0 =
            h.tick(
                tick = 0,
                ground = NockerlGround.PLATES,
                widthPx = 1000,
                heightPx = 2000,
                nowTime = STILL,
                nowFrameNanos = 0L,
                nextTime = STILL + step,
                nextFrameNanos = stepNanos,
            )!!
        assertTrue(f0.sync)
        assertEquals(STILL, f0.time, 1e-9)
        assertEquals(1, h.syncBuilt.size)
        assertEquals(1, h.scheduled.size)
        assertEquals(STILL + step, h.scheduled.first().time, 1e-9)
        assertEquals(stepNanos, h.scheduled.first().frameNanos)

        // Worker finishes tick 1 before tick 1 arrives.
        val f1Built = h.finishNextJob()

        // Redraw on the same tick (e.g. color uniform change) keeps f0 and launches no new job.
        val f0Again =
            h.tick(
                tick = 0,
                ground = NockerlGround.PLATES,
                widthPx = 1000,
                heightPx = 2000,
                nowTime = STILL,
                nowFrameNanos = 0L,
                nextTime = STILL + step,
                nextFrameNanos = stepNanos,
            )!!
        assertSame(f0, f0Again)
        assertEquals(1, h.totalScheduled)
        assertEquals(1, h.syncBuilt.size)

        // Tick 1: promotes f1Built (zero sync work!) and launches tick 2.
        val f1 =
            h.tick(
                tick = 1,
                ground = NockerlGround.PLATES,
                widthPx = 1000,
                heightPx = 2000,
                nowTime = STILL + step,
                nowFrameNanos = stepNanos,
                nextTime = STILL + 2 * step,
                nextFrameNanos = 2 * stepNanos,
            )!!
        assertSame(f1Built, f1)
        assertFalse(f1.sync)
        assertEquals(1, h.syncBuilt.size)
        assertEquals(2, h.totalScheduled)
        assertEquals(STILL + 2 * step, h.scheduled.first().time, 1e-9)
    }

    @Test
    fun `late job keeps the old frame for one more tick without waiting or launching duplicates`() {
        val h = Harness()
        val f0 = h.tick(0, NockerlGround.PAPER, 800, 1200, nowTime = 24.0, nowFrameNanos = 0L)!!
        assertEquals(1, h.totalScheduled)

        // Tick 1 arrives before job 1 finishes: keeps f0, does not build sync, does not queue a duplicate.
        val atTick1 = h.tick(1, NockerlGround.PAPER, 800, 1200, nowTime = 24.033, nowFrameNanos = 33_000_000L)!!
        assertSame(f0, atTick1)
        assertEquals(1, h.syncBuilt.size)
        assertEquals(1, h.totalScheduled)

        // Now the late job finishes; tick 2 promotes it and launches the next job.
        val f1Built = h.finishNextJob()
        val atTick2 = h.tick(2, NockerlGround.PAPER, 800, 1200, nowTime = 24.066, nowFrameNanos = 66_000_000L)!!
        assertSame(f1Built, atTick2)
        assertEquals(2, h.totalScheduled)
    }

    @Test
    fun `size or ground change mid-job builds synchronously and discards the stale job result`() {
        val h = Harness()
        val f0 = h.tick(0, NockerlGround.TWIST, 443, 970, dpr = 2.4, nowTime = 24.0, nowFrameNanos = 0L)!!
        assertEquals(443, f0.widthPx)
        val staleJobGen = h.scheduled.first().generation
        assertTrue(h.queue.isCurrent(staleJobGen))

        // Screen unfolds to 852x883 while the 443x970 job is still in flight.
        val resized =
            h.tick(
                1,
                NockerlGround.TWIST,
                852,
                883,
                dpr = 2.4,
                nowTime = 24.033,
                nowFrameNanos = 33_000_000L,
            )!!
        assertTrue(resized.sync)
        assertEquals(852, resized.widthPx)
        assertEquals(883, resized.heightPx)
        assertFalse("stale job marked non-current", h.queue.isCurrent(staleJobGen))
        assertEquals(2, h.scheduled.size)

        // Even if the stale 443x970 job finishes now, its frame must be ignored.
        h.finishNextJob()
        val atTick2 =
            h.tick(
                2,
                NockerlGround.TWIST,
                852,
                883,
                dpr = 2.4,
                nowTime = 24.066,
                nowFrameNanos = 66_000_000L,
            )!!
        assertEquals(852, atTick2.widthPx)
        assertSame(resized, atTick2)

        // Now the new 852x883 job finishes and is promoted on tick 3.
        val freshBuilt = h.finishNextJob()
        val atTick3 =
            h.tick(
                3,
                NockerlGround.TWIST,
                852,
                883,
                dpr = 2.4,
                nowTime = 24.100,
                nowFrameNanos = 100_000_000L,
            )!!
        assertSame(freshBuilt, atTick3)
    }

    @Test
    fun `pause keeps the shown frame, builds resizes at clock time, and resuming starts a job again`() {
        val h = Harness()
        // Running at clock time 42.5s.
        h.tick(
            10,
            NockerlGround.PLATES,
            600,
            900,
            nowTime = 42.5,
            nowFrameNanos = 100L,
            nextTime = 42.533,
            nextFrameNanos = 133L,
        )
        val movingFrame = h.finishNextJob()
        val shownBeforePause =
            h.tick(
                11,
                NockerlGround.PLATES,
                600,
                900,
                nowTime = 42.533,
                nowFrameNanos = 133L,
                nextTime = 42.566,
                nextFrameNanos = 166L,
            )!!
        assertSame(movingFrame, shownBeforePause)
        val syncBeforePause = h.syncBuilt.size
        val scheduledBeforePause = h.totalScheduled

        // Pausing keeps the exact same frame without jumping to 24s, cancels pending work, and schedules nothing.
        val whilePaused =
            h.tick(
                tick = -1,
                ground = NockerlGround.PLATES,
                widthPx = 600,
                heightPx = 900,
                nowTime = 42.533,
                nowFrameNanos = GroundClock.INVALID_NANOS,
                nextTime = 42.533,
                nextFrameNanos = GroundClock.INVALID_NANOS,
                mode = GroundRunMode.PAUSED,
            )!!
        assertSame("pause must keep the shown picture", shownBeforePause, whilePaused)
        assertEquals("pause must not rebuild synchronously", syncBeforePause, h.syncBuilt.size)
        assertEquals("pause must launch no job", scheduledBeforePause, h.totalScheduled)
        assertEquals("pause cancels pending off-thread job", 1, h.cancelCalls)

        // Resuming without a resize starts an off-thread job again right away, even on the same tick.
        val resumedDirectly =
            h.tick(
                11,
                NockerlGround.PLATES,
                600,
                900,
                nowTime = 42.533,
                nowFrameNanos = 150L,
                nextTime = 42.566,
                nextFrameNanos = 183L,
            )!!
        assertSame("resuming directly keeps the paused picture for this tick", shownBeforePause, resumedDirectly)
        assertEquals("resuming directly starts a new off-thread job", scheduledBeforePause + 1, h.totalScheduled)

        // Pause again, then resize during pause: builds synchronously at the clock's time (42.533s), not at 24s.
        val scheduledBeforeResizePause = h.totalScheduled
        val resizedDuringPause =
            h.tick(
                tick = -1,
                ground = NockerlGround.PLATES,
                widthPx = 800,
                heightPx = 1000,
                nowTime = 42.533,
                nowFrameNanos = GroundClock.INVALID_NANOS,
                nextTime = 42.533,
                nextFrameNanos = GroundClock.INVALID_NANOS,
                mode = GroundRunMode.PAUSED,
            )!!
        assertTrue(resizedDuringPause.sync)
        assertEquals(800, resizedDuringPause.widthPx)
        assertEquals("resize while paused uses clock time, not STILL", 42.533, resizedDuringPause.time, 1e-9)
        assertEquals("resize while paused launches no job", scheduledBeforeResizePause, h.totalScheduled)

        // Resuming after a paused resize starts an off-thread job again right away.
        val onResume =
            h.tick(
                11,
                NockerlGround.PLATES,
                800,
                1000,
                nowTime = 42.533,
                nowFrameNanos = 200L,
                nextTime = 42.566,
                nextFrameNanos = 233L,
            )!!
        assertSame("resuming keeps the resized paused picture for this tick", resizedDuringPause, onResume)
        assertEquals("resuming starts a new off-thread job", scheduledBeforeResizePause + 1, h.totalScheduled)
        assertEquals(42.566, h.scheduled.last().time, 1e-9)
    }

    @Test
    fun `at rest no job is launched and still mode caches a single STILL frame`() {
        val h = Harness()
        h.tick(
            0,
            NockerlGround.LINES,
            600,
            900,
            nowTime = 30.0,
            nowFrameNanos = 0L,
            nextTime = 30.033,
            nextFrameNanos = 33L,
        )
        h.finishNextJob()

        // Final tick before rest: scheduleNext == false -> promotes tick 1, launches ZERO jobs.
        val countBefore = h.totalScheduled
        val lastActive =
            h.tick(
                tick = 1,
                ground = NockerlGround.LINES,
                widthPx = 600,
                heightPx = 900,
                nowTime = 30.033,
                nowFrameNanos = 33L,
                nextTime = 30.033,
                nextFrameNanos = 33L,
                scheduleNext = false,
            )!!
        assertEquals("no job scheduled when entering rest", countBefore, h.totalScheduled)
        assertEquals(30.033, lastActive.time, 1e-9)

        // Switching to STILL mode (animate = false / system animations off) builds STILL (24s) once and reuses it.
        val still1 =
            h.tick(
                tick = -1,
                ground = NockerlGround.LINES,
                widthPx = 600,
                heightPx = 900,
                nowTime = STILL,
                nowFrameNanos = Long.MIN_VALUE,
                nextTime = STILL,
                nextFrameNanos = Long.MIN_VALUE,
                mode = GroundRunMode.STILL,
            )!!
        assertEquals(STILL, still1.time, 1e-9)
        val syncCountAfterStill = h.syncBuilt.size
        val still2 =
            h.tick(
                tick = -1,
                ground = NockerlGround.LINES,
                widthPx = 600,
                heightPx = 900,
                nowTime = STILL,
                nowFrameNanos = Long.MIN_VALUE,
                nextTime = STILL,
                nextFrameNanos = Long.MIN_VALUE,
                mode = GroundRunMode.STILL,
            )!!
        assertSame(still1, still2)
        assertEquals(syncCountAfterStill, h.syncBuilt.size)
        assertEquals(countBefore, h.totalScheduled)
    }

    @Test
    fun `dispose cancels pending work and ignores late completion`() {
        val h = Harness()
        h.tick(
            0,
            NockerlGround.NEEDLES,
            500,
            800,
            nowTime = 24.0,
            nowFrameNanos = 0L,
            nextTime = 24.033,
            nextFrameNanos = 33L,
        )
        val gen = h.scheduled.first().generation

        h.queue.dispose()
        assertEquals(1, h.cancelCalls)
        assertFalse(h.queue.isCurrent(gen))

        // Late job finishes after dispose: ignored and future frameForTick returns null.
        h.finishNextJob()
        assertNull(
            h.tick(
                1,
                NockerlGround.NEEDLES,
                500,
                800,
                nowTime = 24.033,
                nowFrameNanos = 33L,
                nextTime = 24.066,
                nextFrameNanos = 66L,
            ),
        )
    }
}
