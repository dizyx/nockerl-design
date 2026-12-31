package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.vector.ImageVector

/**
 * **What still runs** while somebody writes, for a [NockerlChatInput]. It shows a small tag in its edge, and a tap on
 * that opens the box: the edge rises to a peak, and the list of the [jobs] comes out behind the message.
 *
 * Without a job there is no tag. When the last one is gone, an open box closes by itself.
 */
@Immutable
data class NockerlRunning(
    /** Everything that runs, or that comes later. */
    val jobs: List<NockerlRunningJob>,
    /**
     * The words on the tag: "2 running". When only a timer is left, pass `null`. Then the tag has just the [time], behind
     * an alarm clock.
     */
    val line: String? = null,
    /** When it goes on, ready to read: "15:30". */
    val time: String? = null,
    /** Whether the box is open, when the app keeps track of it, for example to close it with "Back". */
    val expanded: Boolean? = null,
    /** Called when somebody opens or closes the box, and when it closes because the last job is gone. */
    val onExpandedChange: ((Boolean) -> Unit)? = null,
)

/** One thing that runs, or a timer, in the list of a [NockerlRunning]. */
@Suppress("DEPRECATION") // the family
@Immutable
data class NockerlRunningJob(
    /** What it is called for the app. It has to stay the same, so that its row does while the [time] counts. */
    val id: String,
    /** What it does. When it has no room, a tap shows all of it. */
    val line: String,
    /** The sign in the tile. */
    val icon: ImageVector,
    /** Outdated: the tile of every tool is gray, so this changes nothing any more. */
    val family: NockerlToolFamily = NockerlToolFamily.DEFAULT,
    /** How long it runs, or when it comes, ready to read: "4m 12s", "in 10 min". */
    val time: String? = null,
    /** For a timer that comes again. It has a small sign beside its time. */
    val repeats: Boolean = false,
    /** Stops it. Without it there is no button, as for a timer. */
    val onStop: (() -> Unit)? = null,
    /** Somebody has tapped on "Stop", and the answer is not there yet. The button is off meanwhile. */
    val stopping: Boolean = false,
    /** Leads to where it was started, like its card in the chat. Without it, the row is no button. */
    val onOpen: (() -> Unit)? = null,
)
