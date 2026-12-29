package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.MotionDurationScale
import kotlinx.coroutines.flow.first
import kotlin.coroutines.coroutineContext
import kotlin.math.max
import kotlin.math.min

/**
 * How a photo grows out of its place until it is as large as the screen, how one takes the place of another one, and how
 * somebody goes closer. One clock moves all of it, and a finger can take it over at any moment. All lengths are pixels.
 *
 * Whoever draws reads [frame]. Nothing is composed or measured again meanwhile.
 */
@Stable
internal class PhotoLook(
    isLarge: Boolean,
) {
    /** 0 in its place, and 1 as large as the screen. */
    private val grown = Moving(if (isLarge) 1.0 else 0.0)

    /** How far the photos are moved, by a finger, or because one takes the place of another one. */
    private val side = Moving(0.0)
    private val down = Moving(0.0)

    /** How close somebody is, where he comes from, and how far on the way there. */
    private var zoom = Zoom.FAR
    private var from = Zoom.FAR
    private val near = Moving(1.0)

    private var goal = 1.0
    private var moves by mutableStateOf(!isLarge)

    var frame by mutableLongStateOf(0L)
        private set

    val part: Double get() = grown.at

    /** Whether it is as large as the screen. While it still grows, nobody can aim at anything. */
    val isUp: Boolean get() = part > 0.99

    /** How far the photos are moved in this moment, to the side and down. */
    val moved: Pair<Double, Double> get() = side.at to down.at

    /** How close it is in this moment. */
    val now: Zoom get() = from.toward(zoom, near.at)

    /** How much of the screen it is pulled down. */
    fun pulled(room: Extent): Double = min(1.0, max(0.0, down.at) / room.height)

    /** A finger or a key takes over, from where everything is. */
    fun take() {
        zoom = now
        from = zoom
        near.rest(1.0)
        moves = false
    }

    fun move(
        side: Double,
        down: Double,
    ) {
        this.side.rest(side)
        this.down.rest(down)
        frame++
    }

    /** A finger has let go. The photos go on as quickly as it was, in pixels for each second. */
    fun letGo(
        side: Double,
        down: Double,
    ) {
        this.side.speed = side
        this.down.speed = down
    }

    fun hold(zoom: Zoom) {
        this.zoom = zoom
        from = zoom
        near.rest(1.0)
        frame++
    }

    /** Goes there with a movement. */
    fun zoomTo(next: Zoom) = glideTo(next, speed = 0.0)

    /** The same, but it begins as fast as a finger was that has just let go. */
    fun glideTo(
        next: Zoom,
        speed: Double,
    ) {
        from = now
        zoom = next
        near.rest(0.0)
        near.speed = speed
        moves = true
    }

    /** Another photo is shown. It stands where the next one stood, and comes from there. */
    fun comesFrom(way: Double) {
        side.at += way
        hold(Zoom.FAR)
        moves = true
    }

    /** Lets everything come to rest, as large as the screen or back in its place. */
    fun settle(isLarge: Boolean) {
        goal = if (isLarge) 1.0 else 0.0
        if (!isLarge) zoomTo(Zoom.FAR)
        moves = true
    }

    /**
     * Where the piece of a photo is that one sees, and where all of it is.
     *
     * @param offset 0 for the one that is shown, -1 for the one before, and 1 for the next one.
     */
    fun frames(
        size: Extent,
        place: SeenPhoto?,
        offset: Int,
        room: Extent,
        apart: Double,
    ): Pair<Frame, Frame> {
        val large = fitted(size, room)
        if (offset != 0) return large.moved(side.at + offset * (room.width + apart), 0.0).let { it to it }
        val whole = place?.run { whole ?: piece.coveredBy(size) }
        return listOf(place?.piece, whole)
            .map { if (it == null) large else between(it, large, grown.at) }
            .map { it.closer(now, room).moved(side.at, down.at) }
            .let { (piece, all) -> piece to all }
    }

    /**
     * Runs for as long as the photo is on the screen, and only works while something has to move.
     *
     * @param onBack called when it is back in its place.
     */
    suspend fun live(onBack: () -> Unit) {
        while (true) {
            snapshotFlow { moves }.first { it }
            var last: Long? = null
            while (moves && !isStill()) {
                val speed = coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f
                if (speed == 0f) break
                withFrameNanos { now ->
                    if (moves) advance(min(64.0, (now - (last ?: now)) / 1_000_000.0 / speed))
                    last = now
                }
            }
            if (!moves) continue
            withFrameNanos { rest() }
            if (goal == 0.0) onBack()
        }
    }

    private var left = 0.0

    private fun advance(milliseconds: Double) {
        left += milliseconds
        while (left >= 1) {
            step()
            left -= 1
        }
        frame++
    }

    /** One thousandth of a second further. */
    private fun step() {
        val isLarge = goal == 1.0
        grown.step(goal, if (isLarge) GROWS else SHRINKS)
        side.step(0.0, SLIDES)
        down.step(0.0, if (isLarge) SLIDES else SHRINKS)
        near.step(1.0, if (isLarge) SLIDES else SHRINKS)
    }

    private fun isStill(): Boolean =
        grown.isStill(goal, NOBODY_SEES) &&
            near.isStill(1.0, NOBODY_SEES) &&
            side.isStill(0.0, close = 0.5) &&
            down.isStill(0.0, close = 0.5)

    /** Everything is where it has to go. */
    private fun rest() {
        grown.rest(goal)
        side.rest(0.0)
        down.rest(0.0)
        near.rest(1.0)
        from = zoom
        moves = false
        frame++
    }

    private companion object {
        val GROWS = Pull(260.0, 0.86)
        val SHRINKS = Pull(420.0, 0.95)
        val SLIDES = Pull(300.0, 1.0)

        /** On a screen that is 2000 high, this is one pixel. */
        const val NOBODY_SEES = 0.0005
    }
}

private fun Frame.moved(
    x: Double,
    y: Double,
) = copy(x = this.x + x, y = this.y + y)

/** Everything goes away from the middle of the screen. */
private fun Frame.closer(
    zoom: Zoom,
    room: Extent,
): Frame {
    val (scale, x, y) = zoom
    val (across, down) = room.width / 2 to room.height / 2
    return Frame(
        x = across + (this.x - across) * scale + x,
        y = down + (this.y - down) * scale + y,
        width = width * scale,
        height = height * scale,
    )
}

/** Where all of a photo is that fills a place and is cut off for that, like with `ContentScale.Crop`. */
private fun Frame.coveredBy(size: Extent): Frame {
    val part = max(width / size.width, height / size.height)
    val (wide, high) = size.width * part to size.height * part
    return Frame(x + (width - wide) / 2, y + (height - high) / 2, wide, high)
}
