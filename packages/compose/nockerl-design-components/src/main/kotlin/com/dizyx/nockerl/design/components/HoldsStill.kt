package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerEventType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collectLatest
import kotlin.math.abs

/**
 * A list that changes by itself, and somebody who is about to press something in it. While he scrolls, or has a finger
 * on it, no row comes, goes or gets another place. What stands in the rows is still the newest.
 */
@Stable
internal class HoldsStill {
    var isBusy by mutableStateOf(false)
        private set
    private var isHeld = false
    private var lastY: Float? = null

    /** Bumped each time a rest period should begin or restart. */
    var restTurn by mutableIntStateOf(0)
        private set

    fun onTouch(down: Boolean) {
        if (down) {
            isHeld = true
            isBusy = true
        } else if (isHeld) {
            isHeld = false
            restTurn++
        }
    }

    fun onScrolled() {
        isBusy = true
        restTurn++
    }

    fun onPositionY(y: Float) {
        val before = lastY
        lastY = y
        if (before != null && abs(y - before) > 0.5f) onScrolled()
    }

    fun settle() {
        if (!isHeld) isBusy = false
    }

    companion object {
        /** So long after the last movement, in milliseconds, somebody is done. */
        const val RESTS_MS = 200L
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
@Composable
internal fun rememberHoldsStill(): HoldsStill {
    val state = remember { HoldsStill() }
    LaunchedEffect(state) {
        snapshotFlow { state.restTurn }.collectLatest { turn ->
            if (turn == 0) return@collectLatest
            delay(HoldsStill.RESTS_MS)
            state.settle()
        }
    }
    return state
}

/** Keeps the order and membership of [items] still while [holds] is busy, while updating each item's fields. */
@Composable
internal fun <T> HoldsStill.itemsOf(
    items: List<T>,
    idOf: (T) -> String,
): List<T> {
    val before = remember { arrayOf(items) }
    if (!isBusy) before[0] = items
    return remember(items, isBusy) {
        if (!isBusy) {
            items
        } else {
            val now = items.associateBy(idOf)
            before[0].map { now[idOf(it)] ?: it }
        }
    }
}

/** Watches touches on the list and scrolling of anything around it without consuming either. */
internal fun Modifier.watchesTouchAndScroll(holds: HoldsStill): Modifier =
    onGloballyPositioned { holds.onPositionY(it.positionInWindow().y) }
        .pointerInput(holds) {
            awaitPointerEventScope {
                while (true) {
                    val event = awaitPointerEvent(PointerEventPass.Initial)
                    when (event.type) {
                        PointerEventType.Scroll -> holds.onScrolled()
                        else -> holds.onTouch(event.changes.any { it.pressed })
                    }
                }
            }
        }
