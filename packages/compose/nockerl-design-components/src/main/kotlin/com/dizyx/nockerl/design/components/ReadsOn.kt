package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.ScrollableState
import androidx.compose.foundation.lazy.LazyListState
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
import androidx.compose.ui.unit.Velocity
import androidx.compose.ui.unit.dp

/**
 * On a phone, the pill above a chat is there at the newest message. It goes away when somebody goes up into what came
 * before, so that he has all of the room to read, and it stays away while he reads on from there. It comes back at the
 * newest message, and already on the way there when he goes down a long way in one go.
 *
 * Only what he does himself sends it away. A chat scrolls by itself, too, when something in it gets longer.
 */
@Stable
internal class ReadsOn(
    private val farEnough: Float,
) : NestedScrollConnection {
    /** The list with the messages. A box inside of one can scroll, too, and then the messages rest. */
    var messages: ScrollableState? = null

    /** How high the chat is. */
    var high = 0

    /** Whether there is so little room that the pill makes some. */
    var isAsked by mutableStateOf(false)
    private var isInPast by mutableStateOf(false)

    /** So far he has gone up since he went down the last time, and so far down in one go. */
    private var up = 0f
    private var down = 0f
    private var swings = false

    val isAway: Boolean get() = isAsked && isInPast

    fun comesBack() {
        isInPast = false
        up = 0f
    }

    override fun onPostScroll(
        consumed: Offset,
        available: Offset,
        source: NestedScrollSource,
    ): Offset {
        if (messages?.isScrollInProgress == false) return Offset.Zero
        // His finger comes down again while the list still swings. That is another go.
        if (swings && source == NestedScrollSource.UserInput) down = 0f
        swings = source != NestedScrollSource.UserInput
        val by = consumed.y
        if (by > 0f) {
            up += by
            down = 0f
        } else if (by < 0f) {
            down -= by
            up = 0f
        }
        // He pulls, and nothing more comes.
        val isAtNewest = by <= 0f && available.y < 0f
        when {
            isAtNewest || high > 0 && down > high / 2f -> comesBack()
            up > farEnough -> isInPast = true
        }
        return Offset.Zero
    }

    override suspend fun onPostFling(
        consumed: Velocity,
        available: Velocity,
    ): Velocity {
        down = 0f
        return Velocity.Zero
    }
}

/**
 * [ReadsOn] for the chat with the session [open]. The pill also comes back for another session, when one more of the
 * [sessions] waits for an answer, and when something else than his finger brings the chat to the newest message. Nothing
 * left to scroll is the same.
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
        if (messages != null) snapshotFlow { messages.isAtNewest() }.collect { if (it) reads.comesBack() }
    }
    return reads
}

/** Nothing of the chat is below what one sees. Most chats begin at their end, so that the last message stands there. */
private fun ScrollableState.isAtNewest(): Boolean =
    if (this is LazyListState && layoutInfo.reverseLayout) !canScrollBackward else !canScrollForward

/** So far he has to go up. */
private val FAR_ENOUGH = 14.dp
