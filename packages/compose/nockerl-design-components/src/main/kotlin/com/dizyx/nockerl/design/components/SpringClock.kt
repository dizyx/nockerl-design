package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.MotionDurationScale
import kotlinx.coroutines.flow.first
import kotlin.coroutines.coroutineContext
import kotlin.math.min

/**
 * One clock for all that springs pull at in something that is as large as the screen, like a photo or a file. Whoever
 * draws reads [frame]. Nothing is composed or measured again meanwhile.
 */
@Stable
internal abstract class SpringClock(
    moves: Boolean,
) {
    /** Whether something has to move. A finger that takes over sets it back. */
    protected var moves by mutableStateOf(moves)

    /** Goes up with each picture. */
    var frame by mutableLongStateOf(0L)
        private set
    private var left = 0.0

    /** Before each picture. Whoever is asked for something new begins here, because by now everything has its size. */
    protected open fun begin() = Unit

    /** One thousandth of a second further. */
    protected abstract fun step()

    /** What goes along with all of this does it here, such as the page around it. Once for each picture, after its last step. */
    protected open fun takesAlong() = Unit

    /** Whether nobody can see it move any more. */
    protected abstract fun isStill(): Boolean

    /** Puts everything where it has to go. */
    protected abstract fun rest()

    /** Something is somewhere else, and no spring has pulled at it. Whoever says so does not want to hear it himself. */
    protected fun draw() {
        Snapshot.withoutReadObservation { frame++ }
    }

    /**
     * Runs for as long as it is on the screen, and only works while something has to move. Somebody who wants less motion
     * sees at once where everything ends.
     *
     * @param onRest called each time when everything is where it has to go.
     */
    suspend fun live(onRest: () -> Unit = {}) {
        while (true) {
            snapshotFlow { moves }.first { it }
            var last: Long? = null
            var isThere = false
            while (moves && !isThere) {
                val speed = coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f
                withFrameNanos { now ->
                    // A finger may have taken over meanwhile.
                    if (!moves) return@withFrameNanos
                    begin()
                    isThere = speed == 0f || isStill()
                    if (isThere) {
                        moves = false
                        rest()
                        takesAlong()
                        draw()
                    } else {
                        advance(min(64.0, (now - (last ?: now)) / 1_000_000.0 / speed))
                    }
                    last = now
                }
            }
            if (isThere && !moves) onRest()
        }
    }

    private fun advance(milliseconds: Double) {
        left += milliseconds
        while (left >= 1) {
            step()
            left -= 1
        }
        takesAlong()
        draw()
    }
}
