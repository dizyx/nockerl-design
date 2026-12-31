package com.dizyx.nockerl.design.components

import androidx.compose.runtime.BroadcastFrameClock
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.MotionDurationScale
import kotlinx.coroutines.cancelAndJoin
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.yield

/**
 * What [look] sees in each picture while something [moves], 60 of them in a second.
 *
 * @param most after so many of them, somebody stops it.
 * @param scale how long animations take in the settings of the system. It is 0 when somebody has turned them off.
 */
internal fun <T> pictures(
    look: () -> T,
    most: Int = 300,
    scale: Float = 1f,
    moves: suspend () -> Unit,
): List<T> =
    runBlocking {
        val clock = BroadcastFrameClock()
        val system =
            object : MotionDurationScale {
                override val scaleFactor = scale
            }
        val move = launch(clock + system) { moves() }
        repeat(5) { yield() }
        val all = mutableListOf<T>()
        while (move.isActive && all.size < most) {
            clock.sendFrame(all.size * PICTURE)
            Snapshot.sendApplyNotifications()
            repeat(5) { yield() }
            all += look()
        }
        move.cancelAndJoin()
        all
    }

private const val PICTURE = 16_666_667L
