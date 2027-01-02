package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk

/** A question that waits. Its edge and the hand in it are yellow, also while the box is open for it. */
@Composable
internal fun QuestionTag(
    state: MessageBoxState,
    onClick: () -> Unit,
) {
    val says = state.question.says ?: return
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    LineTag(
        state = state,
        tag = state.question,
        touches = touches,
        edge = colors.statusWarning,
        sign = { TagSign(HandSign, colors.statusWarning) },
        words = { TagText(says.line, TagStyle, colors.onChrome) },
        opens = BoxContent.QUESTION,
        modifier =
            Modifier
                .tagThatOpens("${says.line}: ${says.title}", state.isOpenFor(BoxContent.QUESTION), order = 1)
                .clickable(touches, indication = null, role = Role.Button, onClick = onClick),
    )
}

/**
 * The plan of a session: a small peak and how far it is ("3 of 5"). Keeps its words like a question and Stop, and only
 * shows its sign alone when there is still no room.
 */
@Composable
internal fun PlanTag(
    state: MessageBoxState,
    onClick: () -> Unit,
) {
    val says = state.plan.says ?: return
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    LineTag(
        state = state,
        tag = state.plan,
        touches = touches,
        sign = {
            TaskSign(
                state = says.signState,
                steps = says.steps,
                waits = says.waits,
                hasTasks = false,
                wide = 20.dp.grownWith(12.sp),
                thick = NockerlTaskSignSize.SM.thick,
                modifier = Modifier.offset(y = (-1).dp),
            )
        },
        words = { TagText(says.words, TagStyle.copy(fontFeatureSettings = "tnum"), colors.onChrome) },
        opens = BoxContent.PLAN,
        canEndEarly = false,
        modifier =
            Modifier
                .tagThatOpens(says.said, state.isOpenFor(BoxContent.PLAN), order = 2)
                .clickable(touches, indication = null, role = Role.Button, onClick = onClick),
    )
}

/**
 * What runs, and when it goes on. With little room the time goes first, then only the number stays, "2" for
 * "2 running", and then the tag is gone.
 */
@Composable
internal fun RunningTag(
    state: MessageBoxState,
    onClick: () -> Unit,
) {
    val says = state.running.says ?: return
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val time = @Composable { TagText(says.time.orEmpty(), TagStyle.nockerlMono(), colors.onChromeMuted) }
    val number = NUMBER.find(says.words())?.value
    val onlyTime = says.line == null && says.time != null
    LineTag(
        state = state,
        tag = state.running,
        touches = touches,
        sign = {
            // Nothing runs, and a time alone would say nothing. An alarm clock says what it is.
            if (onlyTime) {
                TagSign(AlarmSign, colors.onChromeMuted)
            } else {
                Spacer(Modifier.size(7.dp).background(colors.accentPrimary, CircleShape))
            }
        },
        besideSign = if (onlyTime) 6.dp else 8.dp,
        words = { TagText(if (onlyTime) says.time.orEmpty() else says.words(), TagStyle, colors.onChrome) },
        short = { if (!onlyTime && number != null) TagText(number, TagStyle, colors.onChrome) },
        time = { if (!onlyTime && says.time != null) time() },
        opens = BoxContent.JOBS,
        modifier =
            Modifier
                .tagThatOpens(says.said(), state.isOpenFor(BoxContent.JOBS), order = 3)
                .clickable(touches, indication = null, role = Role.Button, onClick = onClick),
    )
}

/**
 * Something short to know. With more to say, a tap opens the box, and an arrow takes the place of its cross then.
 * Otherwise only the cross in it is a button.
 */
@Composable
internal fun NoticeTag(
    state: MessageBoxState,
    onClick: () -> Unit,
) {
    val says = state.notice.says ?: return
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val red = colors.statusError
    val sign = says.icon ?: if (says.isError) CrossSign else null
    // In a box as large as the one of the other signs, an x would look smaller than they do.
    val size = if (sign === CrossSign) 14.dp else 12.dp
    val ink = if (says.isError) colors.softInk(red) else colors.onChrome
    LineTag(
        state = state,
        tag = state.notice,
        touches = touches,
        edge = if (says.isError) red else colors.accentPrimary,
        sign = { if (sign != null) TagSign(sign, if (says.isError) ink else colors.onChromeMuted, size) },
        words = { TagText(says.line, TagStyle, ink) },
        cross = { if (says.onDismiss != null) TagCross(state, says.line, says.onDismiss) },
        opens = BoxContent.NOTICE.takeIf { says.saysMore },
        modifier =
            if (says.saysMore) {
                Modifier
                    .tagThatOpens(says.line, state.isOpenFor(BoxContent.NOTICE), order = 4)
                    .clickable(touches, indication = null, role = Role.Button, onClick = onClick)
            } else {
                Modifier
                    .semantics(mergeDescendants = true) {
                        contentDescription = says.line
                        traversalIndex = order(4)
                        // A tap on the words does nothing, also not in the chat behind them.
                    }.pointerInput(Unit) {}
            },
    )
}

/**
 * Its sign is small, and a finger has 48 for it, over the end of the words. While the box is open for the notice, an arrow
 * stands there, and a tap on that closes the box.
 */
@Composable
private fun TagCross(
    state: MessageBoxState,
    about: String,
    onDismiss: () -> Unit,
) {
    val reach = Reach.of(state.isOpen)
    val button =
        if (state.isOpenFor(BoxContent.NOTICE)) {
            Modifier.clearAndSetSemantics {}
        } else {
            Modifier
                .clickable(enabled = state.notice.isWanted, role = Role.Button, onClick = onDismiss)
                .semantics {
                    contentDescription = "Dismiss: $about"
                    // Right behind the notice that it belongs to.
                    traversalIndex = order(4)
                }
        }
    Box(
        modifier =
            button
                .fillMaxSize()
                .padding(top = reach.above, bottom = reach.below, end = Reach.BESIDE + FROM_EDGE),
        contentAlignment = Alignment.CenterEnd,
    ) {
        val gray = LocalNockerlColors.current.onChromeMuted
        Icon(CrossSign, contentDescription = null, Modifier.size(CROSS), tint = gray)
    }
}

/** "Stop" at the end of the line. It grows out of it toward the middle. */
@Composable
internal fun StopTag(state: MessageBoxState) {
    val says = state.stop.says ?: return
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val word = if (says.isStopping) "Stopping" else "Stop"
    val ink = if (says.isStopping) colors.onChromeMuted else colors.onChrome
    val isLive = state.stop.isWanted && !says.isStopping
    LineTag(
        state = state,
        tag = state.stop,
        touches = touches,
        sign = { TagSign(FullSquareSign, ink, size = 10.dp) },
        words = { TagText(word, TagStyle, ink) },
        isLive = isLive,
        isAtEnd = true,
        canEndEarly = false,
        modifier =
            Modifier
                .semantics {
                    contentDescription = "$word the reply"
                    traversalIndex = order(5)
                }.clickable(touches, indication = null, enabled = isLive, role = Role.Button, onClick = says.onStop),
    )
}

private fun Modifier.tagThatOpens(
    said: String,
    isOpen: Boolean,
    order: Int,
): Modifier =
    semantics {
        contentDescription = said
        stateDescription = if (isOpen) "Expanded" else "Collapsed"
        traversalIndex = order(order)
    }

/** A screen reader comes by the tags first, and then by everything below them. */
private fun order(place: Int): Float = place - 10f

private fun NockerlRunning.words(): String = line ?: "${jobs.size} running"

/** "2 running, next at 15:30", also while the time does not stand there. */
private fun NockerlRunning.said(): String =
    when (time) {
        null -> words()
        else -> if (line == null) "Goes on at $time" else "$line, next at $time"
    }

/** Whether this tag can shorten to a dot and a number when room is tight. */
internal val NockerlRunning.hasShort: Boolean
    get() = !(line == null && time != null) && NUMBER.containsMatchIn(words())

/** The number in "2 running". */
private val NUMBER = Regex("[0-9]+")
