package com.dizyx.nockerl.design.components

import android.view.View
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.node.Ref
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Dp
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.dropWhile
import kotlinx.coroutines.flow.filterNotNull

/**
 * Remembers what the message box is open for, when the app does not do that. Only one thing is open at a time, and a
 * question comes first.
 *
 * It opens by itself when a question comes, and never for anything else. It closes when there is nothing left to show.
 */
@Composable
internal fun rememberMessageBox(says: OnLine): Pair<MessageBoxState, (BoxContent?) -> Unit> {
    var openHere by rememberSaveable { mutableStateOf<BoxContent?>(null) }

    fun isWanted(
        content: BoxContent,
        line: OnLine,
    ): Boolean = line.expanded(content) ?: (openHere == content)
    val open = BoxContent.entries.firstOrNull { says.has(it) && isWanted(it, says) }
    val state = remember { MessageBoxState(says, open) }
    val lastPlan = remember { Ref<NockerlPlan>() }
    SideEffect {
        state.show(says, open)
        if (says.plan != null) lastPlan.value = says.plan
    }

    // An app that takes something away hears that it has closed, too.
    val last by rememberUpdatedState(
        OnLine(
            question = says.question ?: state.question.says,
            plan = says.plan ?: lastPlan.value,
            running = says.running ?: state.running.says,
            notice = says.notice ?: state.notice.says,
        ),
    )
    val now by rememberUpdatedState(open)
    val change =
        remember(state) {
            { to: BoxContent? ->
                val before = now
                openHere = to
                if (before != null && before != to) last.tell(before, isOpen = false)
                if (to != null && before != to) last.tell(to, isOpen = true)
            }
        }

    for (content in BoxContent.entries) {
        val isThere = says.has(content) && !(content == BoxContent.JOBS && says.notice != null)
        LaunchedEffect(content, isThere) {
            if (isThere || !isWanted(content, last)) return@LaunchedEffect
            if (openHere == content) openHere = null
            last.tell(content, isOpen = false)
        }
    }

    QuestionComes(says.question) { change(BoxContent.QUESTION) }
    val view = LocalView.current
    LaunchedEffect(says.notice?.line) { says.notice?.let { view.readOut(it.line) } }
    return state to change
}

/**
 * Says how much higher the box gets, so that the chat can make room for it: once at the beginning of each movement, with
 * the height at its end, and 0 as soon as it closes. One that is closed from the start says nothing.
 */
@Composable
internal fun SaysHeight(
    state: MessageBoxState,
    onOpenHeight: ((Dp) -> Unit)?,
) {
    if (onOpenHeight == null) return
    val say by rememberUpdatedState(onOpenHeight)
    val density by rememberUpdatedState(LocalDensity.current)
    LaunchedEffect(state) {
        snapshotFlow { state.goesTo }
            .filterNotNull()
            .distinctUntilChanged()
            .dropWhile { it == 0 }
            .collect { say(with(density) { it.toDp() }) }
    }
}

/**
 * Whoever is in here with the keyboard while it closes or goes is at its [tag] then, or in the field. Otherwise he would
 * have to begin at the top of the app again.
 *
 * @param isLive whether somebody can use it.
 */
@Composable
internal fun Modifier.passesFocusOn(
    state: MessageBoxState,
    tag: TagState<*>,
    isLive: Boolean,
): Modifier {
    val isIn = remember { booleanArrayOf(false) }
    // It has to know that before anything is taken away. Then nobody is in here any more.
    val wasIn = remember(isLive) { !isLive && isIn[0] }
    LaunchedEffect(isLive) { if (wasIn) state.focusOn(tag) }
    return onFocusChanged { isIn[0] = it.hasFocus }
}

/** Whether the app says that it is open for this. Without a word from it, the box decides. */
private fun OnLine.expanded(content: BoxContent): Boolean? =
    when (content) {
        BoxContent.QUESTION -> question?.expanded
        BoxContent.PLAN -> plan?.expanded
        BoxContent.NOTICE -> notice?.expanded
        BoxContent.JOBS -> running?.expanded
    }

private fun OnLine.tell(
    content: BoxContent,
    isOpen: Boolean,
) = when (content) {
    BoxContent.QUESTION -> question?.onExpandedChange?.invoke(isOpen)
    BoxContent.PLAN -> plan?.onExpandedChange?.invoke(isOpen)
    BoxContent.NOTICE -> notice?.onExpandedChange?.invoke(isOpen)
    BoxContent.JOBS -> running?.onExpandedChange?.invoke(isOpen)
}

/**
 * Notices when a question comes, or one more than before. Whoever has put three away and answers one of them somewhere
 * else has the other two still put away.
 */
@Composable
private fun QuestionComes(
    question: NockerlQuestion?,
    onCome: () -> Unit,
) {
    val waiting = question?.of ?: 0
    var seen by rememberSaveable { mutableStateOf<String?>(null) }
    var seenWaiting by rememberSaveable { mutableStateOf(0) }
    val view = LocalView.current
    LaunchedEffect(question?.id, waiting) {
        val isAnother = question != null && question.id != seen
        val comes = waiting > seenWaiting || isAnother && waiting == seenWaiting
        seen = question?.id
        seenWaiting = waiting
        if (isAnother) view.readOut("Question: ${question.title}")
        if (comes) onCome()
    }
}

/**
 * Lets a screen reader say something once. Android 16 calls this function old, and names a live region instead. But that
 * only speaks when its words change while it is there, and a question or a notice has just come.
 */
private fun View.readOut(words: String) = announceForAccessibility(words)
