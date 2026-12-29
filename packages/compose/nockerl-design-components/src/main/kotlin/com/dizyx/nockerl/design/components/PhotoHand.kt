package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Stable
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.PointerInputChange
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.util.VelocityTracker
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

    /** Where the fingers were when it began, and how far the first two of them are apart. */
    private class Grip(
        fingers: List<PointerInputChange>,
        val zoom: Zoom,
        val wants: Wants,
    ) {
        val count = fingers.size
        val middle = fingers.middle()
        val apart = fingers.apart()
    }

    /**
     * To the side it leads to the next photo, down it closes, and two fingers go closer. Once somebody is closer, one
     * finger moves the photo. A double tap goes closer, too, and back.
     */
    suspend fun PointerInputScope.feels() {
        var lastTap: PointerInputChange? = null
        val (far, quick) = FAR_ENOUGH.toPx() to QUICK.toPx()
        awaitEachGesture {
            val first = awaitFirstDown(requireUnconsumed = false)
            var fingers = listOf(first)
            var grip = Grip(fingers, look.now, if (look.now.scale > 1) Wants.CLOSE_ONE else Wants.NOTHING)
            var isClear = false
            val speed = VelocityTracker()
            while (true) {
                val event = awaitPointerEvent()
                val pressed = event.changes.filter { it.pressed }
                if (pressed.isEmpty()) break
                val before = fingers
                fingers = pressed
                if (before.size != fingers.size) {
                    // One more, or one less. The photo stays where it is, and goes on from there.
                    look.take()
                    isClear = true
                    speed.resetTracking()
                    grip = Grip(fingers, look.now, if (fingers.size > 1) Wants.CLOSER else Wants.CLOSE_ONE)
                    continue
                }
                if (!isClear) {
                    val way = fingers.middle() - grip.middle
                    if (way.getDistance() < viewConfiguration.touchSlop) continue
                    isClear = true
                    look.take()
                    val wants =
                        when {
                            grip.wants != Wants.NOTHING -> grip.wants
                            abs(way.x) > abs(way.y) -> Wants.SIDE
                            else -> Wants.DOWN
                        }
                    // From here, so that it does not jump by the way that it took to be clear.
                    grip = Grip(fingers, look.now, wants)
                }
                speed.addPosition(event.changes.first().uptimeMillis, fingers.middle())
                follow(grip, fingers)
                event.changes.forEach { it.consume() }
            }
            if (isClear) {
                letGo(grip.wants, fingers.middle() - grip.middle, speed.calculateVelocity(), far, quick)
                lastTap = null
            } else {
                val last = lastTap
                val isSecond =
                    last != null &&
                        first.uptimeMillis - last.uptimeMillis < viewConfiguration.doubleTapTimeoutMillis &&
                        (first.position - last.position).getDistance() < NEAR_ENOUGH.toPx()
                if (isSecond) look.zoomTo(first.position.run { closer(look.now, x.px, y.px, pixels, photo, room) })
                lastTap = first.takeUnless { isSecond }
            }
        }
    }

    private fun follow(
        grip: Grip,
        fingers: List<PointerInputChange>,
    ) {
        val (x, y) = fingers.middle() - grip.middle
        when (grip.wants) {
            Wants.NOTHING -> Unit
            // Where there is no other one, it follows only a little.
            Wants.SIDE -> look.move(side = if (hasOther(if (x < 0) 1 else -1)) x.px else x.px / 4, down = 0.0)
            Wants.DOWN -> look.move(side = x.px, down = y.px)
            Wants.CLOSE_ONE -> look.hold(held(grip.zoom.moved(x.px, y.px), photo, room))
            Wants.CLOSER -> {
                val scale = grip.zoom.scale * fingers.apart() / max(1f, grip.apart)
                val next = grip.middle.run { zoomed(grip.zoom, scale, this.x.px, this.y.px, photo, room) }
                look.hold(held(next.moved(x.px, y.px), photo, room))
            }
        }
    }

    private fun letGo(
        wants: Wants,
        way: Offset,
        speed: Velocity,
        far: Float,
        quick: Float,
    ) {
        fun isFar(
            way: Float,
            speed: Float,
        ) = abs(way) > far || abs(speed) > quick && way * speed > 0
        val next = if (way.x < 0) 1 else -1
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

private fun List<PointerInputChange>.apart(): Float =
    if (size <
        2
    ) {
        0f
    } else {
        (this[0].position - this[1].position).getDistance()
    }
