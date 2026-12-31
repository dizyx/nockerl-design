package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp

/**
 * On a phone, the pill above a chat goes away while somebody reads on, and comes back on his way up. Only what he does
 * himself counts. A chat that follows an answer scrolls, too, and then nobody has asked for more room.
 */
@Stable
internal class ReadsOn(
    private val farEnough: Float,
) : NestedScrollConnection {
    /** The list with the messages. A box inside of one can scroll, too, and then the messages rest. */
    var messages: ScrollableState? = null

    /** Whether there is so little room that the pill makes some. */
    var isAsked by mutableStateOf(false)
    private var readsOn by mutableStateOf(false)

    /** So far his finger has gone in one direction. Below 0 is up, and with that he reads on. */
    private var way = 0f

    val isAway: Boolean get() = isAsked && readsOn

    fun comesBack() {
        readsOn = false
        way = 0f
    }

    override fun onPostScroll(
        consumed: Offset,
        available: Offset,
        source: NestedScrollSource,
    ): Offset {
        if (messages?.isScrollInProgress == false) return Offset.Zero
        val by = consumed.y
        if (by != 0f) way = if (by * way > 0f) way + by else by
        // He pulls, and nothing more comes: he is at the very beginning.
        val isAtBeginning = by >= 0f && available.y > 0f
        when {
            way > farEnough || isAtBeginning -> readsOn = false
            way < -farEnough -> readsOn = true
        }
        return Offset.Zero
    }
}

/**
 * [ReadsOn] for the chat with the session [open]. The pill also comes back for another session, when one more of the
 * [sessions] waits for an answer, and when there is nothing left to scroll.
 */
@Composable
internal fun rememberReadsOn(
    isAsked: Boolean,
    messages: ScrollableState?,
    sessions: List<NockerlSession>,
    open: String,
): ReadsOn {
    val farEnough = with(LocalDensity.current) { FAR_ENOUGH.toPx() }
    val reads = remember(farEnough) { ReadsOn(farEnough) }
    SideEffect {
        reads.isAsked = isAsked
        reads.messages = messages
    }
    LaunchedEffect(reads, open) { reads.comesBack() }
    val asking = remember(sessions) { sessions.filter { it.state == NockerlSessionState.ASKS }.map { it.id }.toSet() }
    var asked by remember { mutableStateOf(asking) }
    LaunchedEffect(reads, asking) {
        if (!asked.containsAll(asking)) reads.comesBack()
        asked = asking
    }
    LaunchedEffect(reads, messages) {
        if (messages == null) return@LaunchedEffect
        snapshotFlow { messages.canScrollForward || messages.canScrollBackward }.collect { if (!it) reads.comesBack() }
    }
    return reads
}

/** So far he has to go in one direction. */
private val FAR_ENOUGH = 14.dp
