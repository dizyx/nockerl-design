package com.dizyx.nockerl.design.components

import com.dizyx.nockerl.design.tokens.NockerlGround

/** Lifecycle mode passed into [GroundFrameQueue.frameForTick]. */
internal enum class GroundRunMode {
    /** Clock advances at 30 fps; next frame is built off the main thread. */
    RUNNING,

    /** Clock is paused; keeps the last frame on screen and builds resizes at the clock's current time. */
    PAUSED,

    /** Animations disabled (`animate = false` or system setting off); always shows the still frame at 24s. */
    STILL,
}

/**
 * Decides which built frame [NockerlFacetedBackground] shows at each tick and when the next frame
 * is built off the main thread. Kept free of `android.graphics.Mesh` so pure-JVM tests can drive
 * every transition with a clock and scheduler of their own.
 *
 * Rules:
 * - If no cached frame matches the wanted `(ground, widthPx, heightPx, dpr)` (or still mode), build
 *   synchronously at once so a page is never blank or stretched.
 * - Color changes never invalidate a frame: the caller only updates the shader uniform.
 * - In [GroundRunMode.PAUSED], keep the last shown frame without jumping to 24s; if a new frame is
 *   needed (size, ground, density, or first draw), build it synchronously at the clock's time.
 * - At each new clock tick while [GroundRunMode.RUNNING], promote the finished off-thread frame (if
 *   one arrived in time) and start building the frame for the next tick. If the previous job is
 *   still running, keep the last frame for one more tick without waiting.
 * - At rest (`scheduleNext == false`), launch no job. When the page leaves (`dispose`), cancel any
 *   pending job and drop stale results.
 */
internal class GroundFrameQueue<T : Any>(
    private val buildSync: (
        ground: NockerlGround,
        widthPx: Int,
        heightPx: Int,
        dpr: Double,
        time: Double,
        frameNanos: Long,
    ) -> T?,
    private val scheduleAsync: (
        generation: Int,
        ground: NockerlGround,
        widthPx: Int,
        heightPx: Int,
        dpr: Double,
        time: Double,
        frameNanos: Long,
    ) -> Unit,
    private val cancelAsync: () -> Unit = {},
) {
    private val lock = Any()

    private var shown: T? = null
    private var shownGround: NockerlGround? = null
    private var shownWidthPx: Int = 0
    private var shownHeightPx: Int = 0
    private var shownDpr: Double = 0.0
    private var shownStill: Boolean = false

    private var ready: T? = null
    private var readyGround: NockerlGround? = null
    private var readyWidthPx: Int = 0
    private var readyHeightPx: Int = 0
    private var readyDpr: Double = 0.0

    private var generation: Int = 0
    private var inFlightGeneration: Int = NO_JOB
    private var lastTick: Int = NO_TICK
    private var disposed: Boolean = false

    /** Returns the frame to draw right now, starting the next off-thread build when due. */
    fun frameForTick(
        tick: Int,
        ground: NockerlGround,
        widthPx: Int,
        heightPx: Int,
        dpr: Double,
        nowTime: Double,
        nowFrameNanos: Long,
        nextTime: Double,
        nextFrameNanos: Long,
        mode: GroundRunMode,
        scheduleNext: Boolean,
    ): T? {
        if (widthPx <= 0 || heightPx <= 0 || dpr <= 0.0) return null

        var needSync = false
        var shouldLaunch = false
        var launchGen = 0
        var result: T? = null

        synchronized(lock) {
            if (disposed) return null
            val tickAdvanced = tick != lastTick

            if (mode != GroundRunMode.RUNNING) {
                if (ready != null || inFlightGeneration != NO_JOB) {
                    generation++
                    ready = null
                    inFlightGeneration = NO_JOB
                    cancelAsync()
                }
                // Reset lastTick so resuming to RUNNING immediately queues the next off-thread job.
                lastTick = NO_TICK
                val matches =
                    matchesShown(ground, widthPx, heightPx, dpr) &&
                        (mode == GroundRunMode.PAUSED || shownStill)
                if (matches) {
                    return shown
                }
                generation++
                needSync = true
            } else {
                // Promote a completed off-thread frame only on a new tick (or when no valid frame is shown yet).
                if (ready != null) {
                    if (matchesReady(ground, widthPx, heightPx, dpr)) {
                        if (tickAdvanced || !matchesShown(ground, widthPx, heightPx, dpr)) {
                            shown = ready
                            shownGround = readyGround
                            shownWidthPx = readyWidthPx
                            shownHeightPx = readyHeightPx
                            shownDpr = readyDpr
                            shownStill = false
                            ready = null
                        }
                    } else {
                        ready = null
                    }
                }

                if (!matchesShown(ground, widthPx, heightPx, dpr)) {
                    generation++
                    ready = null
                    needSync = true
                } else {
                    result = shown
                    if (tickAdvanced) {
                        lastTick = tick
                        if (scheduleNext && inFlightGeneration != generation) {
                            inFlightGeneration = generation
                            launchGen = generation
                            shouldLaunch = true
                        }
                    }
                }
            }
        }

        if (needSync) {
            val built = buildSync(ground, widthPx, heightPx, dpr, nowTime, nowFrameNanos)
            synchronized(lock) {
                if (disposed) return null
                shown = built
                shownGround = ground
                shownWidthPx = widthPx
                shownHeightPx = heightPx
                shownDpr = dpr
                shownStill = mode == GroundRunMode.STILL
                lastTick = if (mode == GroundRunMode.RUNNING) tick else NO_TICK
                result = built
                if (
                    mode == GroundRunMode.RUNNING &&
                    scheduleNext &&
                    built != null &&
                    inFlightGeneration != generation
                ) {
                    inFlightGeneration = generation
                    launchGen = generation
                    shouldLaunch = true
                }
            }
        }

        if (shouldLaunch) {
            scheduleAsync(launchGen, ground, widthPx, heightPx, dpr, nextTime, nextFrameNanos)
        }
        return result
    }

    /** Returns true while [jobGeneration] is still the active, undisposed generation. */
    fun isCurrent(jobGeneration: Int): Boolean =
        synchronized(lock) {
            !disposed && jobGeneration == generation
        }

    /** Called by the worker when an off-thread build finishes. Drops stale or disposed results. */
    fun completeAsync(
        jobGeneration: Int,
        ground: NockerlGround,
        widthPx: Int,
        heightPx: Int,
        dpr: Double,
        frame: T?,
    ) {
        synchronized(lock) {
            if (inFlightGeneration == jobGeneration) {
                inFlightGeneration = NO_JOB
            }
            if (disposed || jobGeneration != generation || frame == null) return
            ready = frame
            readyGround = ground
            readyWidthPx = widthPx
            readyHeightPx = heightPx
            readyDpr = dpr
        }
    }

    /** Stops pending work and drops cached frames when the ground leaves composition. */
    fun dispose() {
        synchronized(lock) {
            disposed = true
            generation++
            inFlightGeneration = NO_JOB
            shown = null
            ready = null
        }
        cancelAsync()
    }

    private fun matchesShown(
        ground: NockerlGround,
        widthPx: Int,
        heightPx: Int,
        dpr: Double,
    ): Boolean =
        shown != null &&
            shownGround == ground &&
            shownWidthPx == widthPx &&
            shownHeightPx == heightPx &&
            shownDpr == dpr

    private fun matchesReady(
        ground: NockerlGround,
        widthPx: Int,
        heightPx: Int,
        dpr: Double,
    ): Boolean =
        ready != null &&
            readyGround == ground &&
            readyWidthPx == widthPx &&
            readyHeightPx == heightPx &&
            readyDpr == dpr

    private companion object {
        const val NO_JOB = -1
        const val NO_TICK = Int.MIN_VALUE
    }
}
