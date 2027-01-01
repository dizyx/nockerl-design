package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Immutable

/**
 * **The plan of a session** on the line of a [NockerlChatInput]. Closed, it shows a small peak and how far the session
 * is, like "3 of 5". A tap opens the list of [items] out of the line.
 *
 * Without any step there is no tag, and the box is unchanged. When the plan is gone while the list is open, the box
 * closes by itself.
 */
@Immutable
data class NockerlPlan(
    /** The steps, from the first to the last. Without any of them, there is no tag. */
    val items: List<NockerlTodoItem>,
    /** Whether the list is open, when the app keeps track of it. */
    val expanded: Boolean? = null,
    /** Called when somebody opens or closes the list, and when it closes because the plan is gone. */
    val onExpandedChange: ((Boolean) -> Unit)? = null,
)
