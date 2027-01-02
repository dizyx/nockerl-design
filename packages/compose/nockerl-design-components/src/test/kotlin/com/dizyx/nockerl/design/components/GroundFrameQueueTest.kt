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
 * promotion, late worker jobs, mid-job size/ground/density changes, rest, and page disposal.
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
            h.queue.frameForTick(
                tick = 0,
                ground = NockerlGround.PLATES,
                widthPx = 1000,
                heightPx = 2000,
                dpr = 2.0,
                nowTime = STILL,
                nowFrameNanos = 0L,
                nextTime = STILL + step,
                nextFrameNanos = stepNanos,
                running = true,
                scheduleNext = true,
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
            h.queue.frameForTick(
                tick = 0,
                ground = NockerlGround.PLATES,
                widthPx = 1000,
                heightPx = 2000,
                dpr = 2.0,
                nowTime = STILL,
                nowFrameNanos = 0L,
                nextTime = STILL + step,
                nextFrameNanos = stepNanos,
                running = true,
                scheduleNext = true,
            )!!
        assertSame(f0, f0Again)
        assertEquals(1, h.totalScheduled)
        assertEquals(1, h.syncBuilt.size)

        // Tick 1: promotes f1Built (zero sync work!) and launches tick 2.
        val f1 =
            h.queue.frameForTick(
                tick = 1,
                ground = NockerlGround.PLATES,
                widthPx = 1000,
                heightPx = 2000,
                dpr = 2.0,
                nowTime = STILL + step,
                nowFrameNanos = stepNanos,
                nextTime = STILL + 2 * step,
                nextFrameNanos = 2 * stepNanos,
                running = true,
                scheduleNext = true,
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
        val f0 =
            h.queue.frameForTick(
                tick = 0,
                ground = NockerlGround.PAPER,
                widthPx = 800,
                heightPx = 1200,
                dpr = 2.0,
                nowTime = 24.0,
                nowFrameNanos = 0L,
                nextTime = 24.033,
                nextFrameNanos = 33_000_000L,
                running = true,
                scheduleNext = true,
            )!!
        assertEquals(1, h.totalScheduled)

        // Tick 1 arrives before job 1 finishes: keeps f0, does not build sync, does not queue a duplicate.
        val atTick1 =
            h.queue.frameForTick(
                tick = 1,
                ground = NockerlGround.PAPER,
                widthPx = 800,
                heightPx = 1200,
                dpr = 2.0,
                nowTime = 24.033,
                nowFrameNanos = 33_000_000L,
                nextTime = 24.066,
                nextFrameNanos = 66_000_000L,
                running = true,
                scheduleNext = true,
            )!!
        assertSame(f0, atTick1)
        assertEquals(1, h.syncBuilt.size)
        assertEquals(1, h.totalScheduled)

        // Now the late job finishes; tick 2 promotes it and launches the next job.
        val f1Built = h.finishNextJob()
        val atTick2 =
            h.queue.frameForTick(
                tick = 2,
                ground = NockerlGround.PAPER,
                widthPx = 800,
                heightPx = 1200,
                dpr = 2.0,
                nowTime = 24.066,
                nowFrameNanos = 66_000_000L,
                nextTime = 24.100,
                nextFrameNanos = 100_000_000L,
                running = true,
                scheduleNext = true,
            )!!
        assertSame(f1Built, atTick2)
        assertEquals(2, h.totalScheduled)
    }

    @Test
    fun `size or ground change mid-job builds synchronously and discards the stale job result`() {
        val h = Harness()
        val f0 =
            h.queue.frameForTick(
                tick = 0,
                ground = NockerlGround.TWIST,
                widthPx = 443,
                heightPx = 970,
                dpr = 2.4,
                nowTime = 24.0,
                nowFrameNanos = 0L,
                nextTime = 24.033,
                nextFrameNanos = 33_000_000L,
                running = true,
                scheduleNext = true,
            )!!
        assertEquals(443, f0.widthPx)
        val staleJobGen = h.scheduled.first().generation
        assertTrue(h.queue.isCurrent(staleJobGen))

        // Screen unfolds to 852x883 while the 443x970 job is still in flight.
        val resized =
            h.queue.frameForTick(
                tick = 1,
                ground = NockerlGround.TWIST,
                widthPx = 852,
                heightPx = 883,
                dpr = 2.4,
                nowTime = 24.033,
                nowFrameNanos = 33_000_000L,
                nextTime = 24.066,
                nextFrameNanos = 66_000_000L,
                running = true,
                scheduleNext = true,
            )!!
        assertTrue(resized.sync)
        assertEquals(852, resized.widthPx)
        assertEquals(883, resized.heightPx)
        assertFalse("stale job marked non-current", h.queue.isCurrent(staleJobGen))
        assertEquals(2, h.scheduled.size)

        // Even if the stale 443x970 job finishes now, its frame must be ignored.
        h.finishNextJob()
        val atTick2 =
            h.queue.frameForTick(
                tick = 2,
                ground = NockerlGround.TWIST,
                widthPx = 852,
                heightPx = 883,
                dpr = 2.4,
                nowTime = 24.066,
                nowFrameNanos = 66_000_000L,
                nextTime = 24.100,
                nextFrameNanos = 100_000_000L,
                running = true,
                scheduleNext = true,
            )!!
        assertEquals(852, atTick2.widthPx)
        assertSame(resized, atTick2)

        // Now the new 852x883 job finishes and is promoted on tick 3.
        val freshBuilt = h.finishNextJob()
        val atTick3 =
            h.queue.frameForTick(
                tick = 3,
                ground = NockerlGround.TWIST,
                widthPx = 852,
                heightPx = 883,
                dpr = 2.4,
                nowTime = 24.100,
                nowFrameNanos = 100_000_000L,
                nextTime = 24.133,
                nextFrameNanos = 133_000_000L,
                running = true,
                scheduleNext = true,
            )!!
        assertSame(freshBuilt, atTick3)
    }

    @Test
    fun `at rest no job is launched and still mode caches a single STILL frame`() {
        val h = Harness()
        // Running tick 0 schedules tick 1.
        h.queue.frameForTick(
            tick = 0,
            ground = NockerlGround.LINES,
            widthPx = 600,
            heightPx = 900,
            dpr = 2.0,
            nowTime = 24.0,
            nowFrameNanos = 0L,
            nextTime = 24.033,
            nextFrameNanos = 33L,
            running = true,
            scheduleNext = true,
        )
        h.finishNextJob()

        // Final tick before rest: scheduleNext == false -> promotes tick 1, launches ZERO jobs.
        val countBefore = h.totalScheduled
        val lastActive =
            h.queue.frameForTick(
                tick = 1,
                ground = NockerlGround.LINES,
                widthPx = 600,
                heightPx = 900,
                dpr = 2.0,
                nowTime = 24.033,
                nowFrameNanos = 33L,
                nextTime = 24.033,
                nextFrameNanos = 33L,
                running = true,
                scheduleNext = false,
            )!!
        assertEquals("no job scheduled when entering rest", countBefore, h.totalScheduled)
        assertEquals(24.033, lastActive.time, 1e-9)

        // Switching to still mode (animate = false / paused) builds STILL once and reuses it.
        val still1 =
            h.queue.frameForTick(
                tick = -1,
                ground = NockerlGround.LINES,
                widthPx = 600,
                heightPx = 900,
                dpr = 2.0,
                nowTime = STILL,
                nowFrameNanos = Long.MIN_VALUE,
                nextTime = STILL,
                nextFrameNanos = Long.MIN_VALUE,
                running = false,
                scheduleNext = false,
            )!!
        assertEquals(STILL, still1.time, 1e-9)
        val syncCountAfterStill = h.syncBuilt.size
        val still2 =
            h.queue.frameForTick(
                tick = -1,
                ground = NockerlGround.LINES,
                widthPx = 600,
                heightPx = 900,
                dpr = 2.0,
                nowTime = STILL,
                nowFrameNanos = Long.MIN_VALUE,
                nextTime = STILL,
                nextFrameNanos = Long.MIN_VALUE,
                running = false,
                scheduleNext = false,
            )!!
        assertSame(still1, still2)
        assertEquals(syncCountAfterStill, h.syncBuilt.size)
        assertEquals(countBefore, h.totalScheduled)
    }

    @Test
    fun `dispose cancels pending work and ignores late completion`() {
        val h = Harness()
        h.queue.frameForTick(
            tick = 0,
            ground = NockerlGround.NEEDLES,
            widthPx = 500,
            heightPx = 800,
            dpr = 2.0,
            nowTime = 24.0,
            nowFrameNanos = 0L,
            nextTime = 24.033,
            nextFrameNanos = 33L,
            running = true,
            scheduleNext = true,
        )
        val gen = h.scheduled.first().generation

        h.queue.dispose()
        assertEquals(1, h.cancelCalls)
        assertFalse(h.queue.isCurrent(gen))

        // Late job finishes after dispose: ignored and future frameForTick returns null.
        h.finishNextJob()
        assertNull(
            h.queue.frameForTick(
                tick = 1,
                ground = NockerlGround.NEEDLES,
                widthPx = 500,
                heightPx = 800,
                dpr = 2.0,
                nowTime = 24.033,
                nowFrameNanos = 33L,
                nextTime = 24.066,
                nextFrameNanos = 66L,
                running = true,
                scheduleNext = true,
            ),
        )
    }
}
