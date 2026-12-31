package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.vector.ImageVector

/**
 * **A question that somebody has to answer,** for a [NockerlChatInput]: whether a command may run, or which way to go.
 * When it comes, the box opens by itself with the question in it. Whoever writes right then goes on writing.
 *
 * Whoever puts it away has not answered it. Its tag stays on the line, and a tap brings it back.
 */
@Immutable
data class NockerlQuestion(
    /**
     * What it is called for the app. With another one it is another question, also when it has the same [title]. Its
     * answers do nothing for a moment then, so that nobody says yes to something that he has not seen yet.
     */
    val id: String,
    /** The words on the tag: "1 question", "3 questions". */
    val line: String,
    /** What it asks: "Run this command?" */
    val title: String,
    /** The answers, as [NockerlApprovalActions]. They are always in view, also below a long [content]. */
    val actions: @Composable () -> Unit,
    /** What it is about, exactly as it was typed: a code block, a few facts. It scrolls when it has no room. */
    val content: (@Composable () -> Unit)? = null,
    /** What cannot be undone: "2 commits of 27 December get lost". It stands above the answers, always in view. */
    val riskNote: String? = null,
    /** Which one it is of several that wait, counted from 1. */
    val at: Int = 1,
    /** How many wait. With more than one, "1 of 3" stands beside the title. */
    val of: Int = 1,
    /** Called with the place of the one that somebody wants to see: [at], one further or one back. */
    val onMove: ((Int) -> Unit)? = null,
    /** Whether the box is open for it, when the app keeps track of that. Without it, it opens by itself. */
    val expanded: Boolean? = null,
    /** Called when somebody puts it away or takes it back, and with `true` when it opens by itself. */
    val onExpandedChange: ((Boolean) -> Unit)? = null,
)

/**
 * **Something short to know,** on the line of a [NockerlChatInput]: that a recording gave no text, or that there is no
 * connection. It takes the place of what still runs, until it is gone.
 *
 * With a [fullText], a tap on it opens the box, and there stands all of it. It never opens by itself.
 */
@Immutable
data class NockerlNotice(
    /** The words: "The recording gave no text". With a [fullText], two or three are enough. */
    val line: String,
    /** The sign in front of them. An error has one of its own. */
    val icon: ImageVector? = null,
    /** Whether something went wrong. Then it is red. */
    val isError: Boolean = false,
    /** Shows a small cross, and is called when somebody taps on it. While the box is open for it, an arrow stands there. */
    val onDismiss: (() -> Unit)? = null,
    /** All of it: what has happened, and what somebody can do now. */
    val fullText: String? = null,
    /** Whether the box is open for it, when the app keeps track of that. */
    val expanded: Boolean? = null,
    /** Called when somebody opens or closes it, and with `false` when it is gone while the box is open for it. */
    val onExpandedChange: ((Boolean) -> Unit)? = null,
) {
    /** Whether there is something to open. */
    internal val saysMore: Boolean get() = !fullText.isNullOrBlank()
}

/**
 * **What the round button of a [NockerlChatInput] does,** when that is neither the microphone nor "Send": a check that
 * ends a recording, or "Try again" after one that went wrong.
 */
@Immutable
data class NockerlChatAction(
    /** Its sign. */
    val icon: ImageVector,
    /** What a screen reader calls it. */
    val contentDescription: String,
    /**
     * Something takes a moment, like the words of a recording that are on their way. A ring turns in the place of the sign,
     * and nobody can press the button.
     */
    val busy: Boolean = false,
    val onClick: () -> Unit,
) {
    constructor(icon: ImageVector, contentDescription: String, onClick: () -> Unit) :
        this(icon, contentDescription, busy = false, onClick)
}
