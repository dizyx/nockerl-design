package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Stable
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Velocity
import androidx.compose.ui.unit.dp
import kotlin.math.abs
import kotlin.math.max

/** What the hand of somebody can do with a photo that is as large as the screen. */
@Stable
internal class PhotoHand(
    private val look: PhotoLook,
) {
    /** How large the screen is, and the photo on it, and how many pixels the photo itself has. */
    var room = Extent(1.0, 1.0)
    var photo = Extent(1.0, 1.0)
    var pixels = Extent(1.0, 1.0)

    /** Whether there is one further on: 1 for the next one, and -1 for the one before. */
    var hasOther: (Int) -> Boolean = { false }
    var onGo: (Int) -> Unit = {}
    var onDismiss: () -> Unit = {}

    private enum class Wants { NOTHING, SIDE, DOWN, CLOSE_ONE, CLOSER }

    /**
     * Where the fingers and the photo were when it began, and how far the first two of them were apart. A finger can catch
     * a photo on its way.
     */
    private inner class Grip(
        fingers: List<PointerInputChange>,
        val wants: Wants,
    ) {
        val middle = fingers.middle()
        val apart = fingers.apart()
        val zoom = look.now
        val moved = look.moved
    }

    /**
     * To the side it leads to the next photo, down it closes, and two fingers go closer. Once somebody is closer, one
     * finger moves the photo. A double tap goes closer, too, and back. When the phone takes the finger away, for a way back
     * of its own for example, the photo goes back to its place.
     */
    suspend fun PointerInputScope.feels() {
        var lastTap: PointerInputChange? = null
        awaitEachGesture {
            val first = awaitFirstDown(requireUnconsumed = false)
            if (!look.isUp) return@awaitEachGesture
            look.take()
            var fingers = listOf(first)
            var grip = Grip(fingers, if (look.now.scale > 1) Wants.CLOSE_ONE else Wants.NOTHING)
            var isClear = false
            var isLost = false
            var last = first.uptimeMillis
            val speed = VelocityTracker().apply { addPosition(first.uptimeMillis, first.position) }
            while (true) {
                val event = awaitPointerEvent()
                val now = event.changes.first().uptimeMillis
                val pressed = event.changes.filter { it.pressed }
                if (pressed.isEmpty()) {
                    isLost = event.changes.any { it.isConsumed }
                    // A finger that has not moved for a moment is not quick any more.
                    if (now - last > RESTS) speed.resetTracking()
                    break
                }
                last = now
                val before = fingers
                fingers = pressed
                if (before.size != fingers.size) {
                    // One more, or one less. The photo stays where it is, and goes on from there.
                    look.take()
                    isClear = true
                    speed.resetTracking()
                    grip = Grip(fingers, if (fingers.size > 1) Wants.CLOSER else Wants.CLOSE_ONE)
                    continue
                }
                speed.addPosition(now, fingers.middle())
                if (!isClear) {
                    val way = fingers.middle() - grip.middle
                    if (way.getDistance() < viewConfiguration.touchSlop) continue
                    isClear = true
                    val wants =
                        when {
                            grip.wants != Wants.NOTHING -> grip.wants
                            abs(way.x) > abs(way.y) -> Wants.SIDE
                            else -> Wants.DOWN
                        }
                    // From here, so that it does not jump by the way that it took to be clear.
                    grip = Grip(fingers, wants)
                }
                follow(grip, fingers)
                event.changes.forEach { it.consume() }
            }
            if (isLost) {
                lastTap = null
                return@awaitEachGesture letGo(grip.wants, Offset.Zero, Velocity.Zero)
            }
            if (isClear) {
                val most = QUICKEST.toPx()
                letGo(grip.wants, fingers.middle() - grip.middle, speed.calculateVelocity(Velocity(most, most)))
                lastTap = null
                return@awaitEachGesture
            }
            // It may have been caught on its way, also by a tap.
            look.settle(isLarge = true)
            val before = lastTap
            val isSecond =
                before != null &&
                    first.uptimeMillis - before.uptimeMillis < viewConfiguration.doubleTapTimeoutMillis &&
                    (first.position - before.position).getDistance() < NEAR_ENOUGH.toPx()
            if (isSecond) look.zoomTo(first.position.run { closer(look.now, x.px, y.px, pixels, photo, room) })
            lastTap = first.takeUnless { isSecond }
        }
    }

    private fun follow(
        grip: Grip,
        fingers: List<PointerInputChange>,
    ) {
        val (x, y) = fingers.middle() - grip.middle
        val (side, down) = grip.moved
        when (grip.wants) {
            Wants.NOTHING -> Unit
            // Where there is no other one, it follows only a little.
            Wants.SIDE -> look.move(side + if (hasOther(if (x < 0) 1 else -1)) x.px else x.px / 4, down)
            Wants.DOWN -> look.move(side + x.px, down + y.px)
            Wants.CLOSE_ONE -> look.hold(held(grip.zoom.moved(x.px, y.px), photo, room))
            Wants.CLOSER -> {
                val scale = grip.zoom.scale * fingers.apart() / max(1f, grip.apart)
                val next = grip.middle.run { zoomed(grip.zoom, scale, this.x.px, this.y.px, photo, room) }
                look.hold(held(next.moved(x.px, y.px), photo, room))
            }
        }
    }

    private fun Density.letGo(
        wants: Wants,
        way: Offset,
        speed: Velocity,
    ) {
        fun isFar(
            way: Float,
            speed: Float,
        ) = abs(way) > FAR_ENOUGH.toPx() || abs(speed) > QUICK.toPx() && way * speed > 0
        val next = if (way.x < 0) 1 else -1
        if (wants == Wants.SIDE || wants == Wants.DOWN) {
            look.letGo(speed.x.px, if (wants == Wants.DOWN) speed.y.px else 0.0)
        }
        when {
            wants == Wants.DOWN && way.y > 0 && isFar(way.y, speed.y) -> onDismiss()
            wants == Wants.SIDE && hasOther(next) && isFar(way.x, speed.x) -> onGo(next)
            wants == Wants.CLOSE_ONE && look.now.scale > 1 ->
                look.glideTo(held(look.now.moved(speed.x * GLIDES, speed.y * GLIDES), photo, room), 1 / GLIDES)
            else -> look.settle(isLarge = true)
        }
    }

    private companion object {
        /** So far a finger has to go until it is the next photo, or until the photo closes. A quick one needs less. */
        val FAR_ENOUGH = 90.dp
        val QUICK = 500.dp

        /** No photo is ever quicker than that. And after so many milliseconds without a movement, a finger rests. */
        val QUICKEST = 4000.dp
        const val RESTS = 80L

        /** So close the second tap of a double tap has to be to the first one. */
        val NEAR_ENOUGH = 30.dp

        /** So many seconds a photo glides on when a quick finger lets go of it. */
        const val GLIDES = 0.15
    }
}

private val Float.px: Double get() = toDouble()

private fun Zoom.moved(
    x: Double,
    y: Double,
) = copy(x = this.x + x, y = this.y + y)

private fun List<PointerInputChange>.middle(): Offset =
    fold(Offset.Zero) { sum, one -> sum + one.position } / size.toFloat()

private fun List<PointerInputChange>.apart(): Float {
    if (size < 2) return 0f
    return (this[0].position - this[1].position).getDistance()
}
