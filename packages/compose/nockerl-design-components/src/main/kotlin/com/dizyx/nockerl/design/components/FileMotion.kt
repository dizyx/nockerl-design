package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.util.VelocityTracker
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.unit.Velocity
import androidx.compose.ui.unit.dp
import kotlin.math.max

/**
 * How the window for a file grows out of the name of the file, and goes back into it. It can turn around at any moment,
 * and a finger can take it over. The numbers behind it are in `FileWindow.kt`.
 */
@Stable
internal class FileMotion(
    isThere: Boolean,
) : SpringClock(moves = !isThere) {
    /** 0 in the name, and 1 as the window. */
    private val grown = Moving(if (isThere) 1.0 else 0.0)

    /** How far a finger has pulled it, in pixels. */
    private val down = Moving(0.0)
    private var isOpen = true

    /** It stands there. A long file waits for that, so that the window moves as easily with it as with a short one. */
    var isThere by mutableStateOf(isThere)
        private set

    /** What it grows out of. */
    var from: NockerlPlace? = null

    /** Where that was last on the screen, as long as it goes there. Without it, the window comes and goes in its place. */
    private var name: Frame? = null

    /** Where the window stands, and where all of this begins on the screen. */
    var stands by mutableStateOf(WindowStands())
    var origin by mutableStateOf(Offset.Zero)

    /** All of the screen that the window lies in. */
    var stage: LayoutCoordinates? = null

    /** Where its head ends. Above that, a finger can take it. */
    var headEnds = 0f

    val isGoingBack: Boolean get() = !isOpen

    /** How it looks in this moment. Whoever draws asks for it, and is called again with the next picture. */
    fun look(): WindowLook {
        frame
        // The app behind it may have moved meanwhile.
        val name = name?.let { from?.box() ?: it }.also { name = it }
        val seen = name?.run { copy(x = x - origin.x, y = y - origin.y) }
        val look =
            stands.run {
                onItsWay(if (seen == null) 1.0 else grown.at, seen ?: place, place, isWhole, down.at, dp)
            }
        return if (seen == null) look.inItsPlace(grown.at) else look
    }

    /** Lets it come to rest: as the window, or back in the name. */
    fun settle(isOpen: Boolean) {
        // It takes the same way to the end, also when it turns around.
        if (grown.at == if (isOpen) 0.0 else 1.0) name = from?.seen()
        this.isOpen = isOpen
        moves = true
    }

    /** The way back of the system has begun, and shows [part] of it. */
    fun peek(part: Float) {
        // As long as it grows, the finger only says at its end what it wants.
        if (moves && !isUp) return
        if (grown.at == 1.0) name = from?.seen()
        take()
        grown.rest(1 - PEEKS * part)
        draw()
    }

    /** A finger has taken it, and has pulled it so far. */
    fun pull(way: Double) {
        take()
        grown.rest(1.0)
        down.rest(max(0.0, way))
        draw()
    }

    /** A finger lets go of it, and it goes on as quickly as that was, in pixels for each second. */
    fun letGo(speed: Double = 0.0) {
        down.speed = speed
        settle(isOpen = true)
    }

    private fun take() {
        moves = false
    }

    /** Whether a finger can take it. While it still grows, nobody can aim at anything. */
    val isUp: Boolean get() = isOpen && grown.at > 0.99

    override fun step() {
        grown.step(if (isOpen) 1.0 else 0.0, GROWS)
        down.step(0.0, GROWS)
    }

    override fun isStill(): Boolean {
        // A quarter of a pixel is nothing that one sees.
        val close = 0.25 / stands.place.run { max(width, height) }
        return grown.isStill(if (isOpen) 1.0 else 0.0, close) && down.isStill(0.0, 0.25)
    }

    override fun rest() {
        grown.rest(if (isOpen) 1.0 else 0.0)
        down.rest(0.0)
        if (isOpen) isThere = true
    }

    private companion object {
        val GROWS = Pull(380.0, 0.9)

        /** So much of its way back one sees while the finger is still at the edge of the screen. */
        const val PEEKS = 0.12
    }
}

/**
 * Pulling a window at its head closes it, as long as it takes all of the room. It follows the finger, and goes back into
 * the name when that was far enough, or quick. Otherwise it comes back, also when the phone takes the finger away. This
 * belongs on something that stands still.
 *
 * @param onFar called when it is far enough, so that one can feel it.
 */
internal suspend fun PointerInputScope.pullsDown(
    motion: FileMotion,
    onFar: () -> Unit,
    onDismiss: () -> Unit,
) = awaitEachGesture {
    val first = awaitFirstDown(requireUnconsumed = false)
    val isOnHead = motion.stands.isWhole && first.type == PointerType.Touch && first.position.y < motion.headEnds
    if (!isOnHead || !motion.isUp) return@awaitEachGesture
    val speed = VelocityTracker().apply { addPosition(first.uptimeMillis, first.position) }
    val enough = (motion.stands.place.height * FAR).toFloat()
    var from: Float? = null
    var way = 0f
    var last = first.uptimeMillis
    var isLost = false
    while (true) {
        val finger = awaitPointerEvent().changes.firstOrNull { it.id == first.id } ?: break
        if (!finger.pressed) {
            isLost = finger.isConsumed
            // A finger that has not moved for a moment is not quick any more.
            if (finger.uptimeMillis - last > RESTS) speed.resetTracking()
            break
        }
        last = finger.uptimeMillis
        speed.addPosition(finger.uptimeMillis, finger.position)
        if (from == null && finger.position.y - first.position.y < viewConfiguration.touchSlop) continue
        // From here, so that it does not jump by the way that it took to be clear.
        val begins = from ?: finger.position.y.also { from = it }
        val before = way
        way = finger.position.y - begins
        if (before < enough && way >= enough) onFar()
        motion.pull(way.toDouble())
        finger.consume()
    }
    if (from == null) return@awaitEachGesture
    if (isLost) return@awaitEachGesture motion.letGo(0.0)
    val most = QUICKEST.toPx()
    val quick = speed.calculateVelocity(Velocity(most, most)).y
    motion.letGo(quick.toDouble())
    if (quick > QUICK.toPx() || way > enough && quick > -QUICK.toPx()) onDismiss()
}

/** After this part of its height, it is far enough to close. */
private const val FAR = 0.25

/** A quick finger needs less. */
private val QUICK = 500.dp

/** It is never quicker than that. And after so many milliseconds without a movement, a finger rests. */
private val QUICKEST = 4000.dp
private const val RESTS = 80L
