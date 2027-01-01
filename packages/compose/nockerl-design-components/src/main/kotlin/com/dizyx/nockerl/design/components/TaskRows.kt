package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.listSaver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/** Which tasks of a list show the ones below them. The list keeps that by itself, and tells the app. */
@Stable
internal class UnfoldedTasks(
    first: List<String>,
) {
    /** Their `id`s. */
    var ids by mutableStateOf(first.toSet())
        private set

    fun toggle(id: String) {
        ids = if (id in ids) ids - id else ids + id
    }

    companion object {
        val Saved = listSaver<UnfoldedTasks, String>(save = { it.ids.toList() }, restore = { UnfoldedTasks(it) })
    }
}

/** What the rows of a list can do. It stays the same, so no row is drawn again because of it. */
@Immutable
internal data class TaskRowsCan(
    val onOpen: ((id: String) -> Unit)?,
    val onHold: ((id: String) -> Unit)?,
    val unfolded: UnfoldedTasks,
    val onToggle: (id: String) -> Unit,
)

/**
 * @param first the `id`s of the tasks that show theirs at the beginning.
 * @param onChange called with all of these `id`s whenever that changes.
 */
@Composable
internal fun rememberTaskRowsCan(
    onOpen: ((id: String) -> Unit)?,
    onHold: ((id: String) -> Unit)?,
    first: List<String>,
    onChange: ((ids: List<String>) -> Unit)?,
): TaskRowsCan {
    val unfolded = rememberSaveable(saver = UnfoldedTasks.Saved) { UnfoldedTasks(first) }
    val tells by rememberUpdatedState(onChange)
    val onToggle =
        remember(unfolded) {
            { id: String ->
                unfolded.toggle(id)
                tells?.invoke(unfolded.ids.toList()) ?: Unit
            }
        }
    return remember(onOpen, onHold, unfolded) { TaskRowsCan(onOpen, onHold, unfolded, onToggle) }
}

/**
 * A few tasks below each other, in something else that scrolls. A new one unfolds, one that is gone folds up, and one that gets
 * another place slides there.
 *
 * @param label what a screen reader calls them.
 * @param open the `id` of the task that is open beside the list.
 */
@Composable
internal fun TaskRows(
    label: String,
    tasks: List<NockerlTask>,
    can: TaskRowsCan,
    open: String? = null,
) {
    val rows = rememberComesAndGoes(tasks, most = 10) { it.id }
    val said =
        Modifier.semantics {
            contentDescription = label
            collectionInfo = CollectionInfo(rowCount = tasks.size, columnCount = 1)
        }
    SlidingRows(rows.seen, idOf = { it.id }, said) { row ->
        rows.Moves(row)
        TaskWithItsTasks(row.item, open, can, Modifier.comesDown(row))
    }
}

/**
 * One task of a list, and the tasks below it. When it has some, an arrow at the end of its row shows and hides them. They stand
 * one step further in, on a thin line that comes down from its sign.
 *
 * @param open the `id` of the task that is open beside the list.
 */
@Composable
internal fun TaskWithItsTasks(
    task: NockerlTask,
    open: String?,
    can: TaskRowsCan,
    modifier: Modifier = Modifier,
) {
    val (id, name) = task
    val tasks = task.tasks
    val isEpic = tasks.isNotEmpty()
    val isUnfolded by remember(id, isEpic, can.unfolded) { derivedStateOf { isEpic && id in can.unfolded.ids } }
    val row = remember(task, isUnfolded) { task.alone(isUnfolded) }
    val turn =
        animateFloatAsState(
            targetValue = if (isUnfolded) 1f else 0f,
            animationSpec = tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
            label = "nockerlTasksBelow",
        )
    val arrow = remember { FocusRequester() }
    var isInside by remember { mutableStateOf(false) }
    Column(modifier) {
        Box(Modifier.beginsLine { turn.value }) {
            TaskRow(
                task = row,
                isOpen = id == open,
                onOpen = can.onOpen,
                onHold = can.onHold,
                hasTasks = task.hasTasks,
                arrow = if (isEpic) ({ OpensArrow(turn = { 180 * turn.value }) }) else null,
            )
            if (isEpic) {
                TasksButton(
                    said = projectSaid("Tasks of $name", countOf(tasks).open, countWaiting(tasks)),
                    isUnfolded = isUnfolded,
                    modifier = Modifier.focusRequester(arrow),
                ) {
                    // Whoever has the keyboard in there does not lose it.
                    if (isUnfolded && isInside) arrow.requestFocus()
                    can.onToggle(id)
                }
            }
        }
        Unfolds(isUnfolded, Modifier.onFocusChanged { isInside = it.hasFocus }) {
            Box(Modifier.hangsOnLine()) {
                TaskRows("Tasks of $name", tasks, can, open?.takeIf { at -> allOf(tasks).any { it.id == at } })
            }
        }
    }
}

/** What its own row shows. As long as nobody sees the tasks below it, it also waits when one of them does. */
private fun NockerlTask.alone(isUnfolded: Boolean): NockerlTask =
    if (tasks.isEmpty() && more == NONE) {
        this
    } else {
        val waitsHere = isWaiting || (!isUnfolded && countWaiting(tasks) > 0)
        copy(steps = itsSteps, waits = waitsHere, tasks = emptyList(), more = NONE)
    }

/** It lies over the end of the row, and a finger hits more than one sees. What lights up below it stands around its arrow. */
@Composable
private fun BoxScope.TasksButton(
    said: String,
    isUnfolded: Boolean,
    modifier: Modifier,
    onToggle: () -> Unit,
) {
    val touches = remember { MutableInteractionSource() }
    val toggles = {
        onToggle()
        true
    }
    Box(Modifier.matchParentSize().offset(x = TASK_LIGHT), contentAlignment = Alignment.CenterEnd) {
        Box(
            modifier =
                modifier
                    .fillMaxHeight()
                    .width(FINGER_WIDE)
                    .semantics {
                        contentDescription = said
                        if (isUnfolded) collapse(action = toggles) else expand(action = toggles)
                    }.clickable(touches, indication = null, role = Role.Button, onClick = onToggle),
            contentAlignment = Alignment.CenterEnd,
        ) {
            val around = opensArrow() + TASK_LIGHT * 2
            Box(Modifier.fillMaxHeight().width(around).lightsUp(touches, beside = { 0f }))
        }
    }
}

/** What unfolds is cut off above itself, so the first piece of the line belongs to the row. */
@Composable
private fun Modifier.beginsLine(ink: () -> Float): Modifier {
    val (color, sign) = LocalNockerlColors.current.divider to taskSign()
    return drawBehind {
        val (now, begins) = ink() to size.height - THREAD_BEGINS.toPx()
        if (now > 0f) drawLineBelow(sign, color.copy(alpha = color.alpha * now), from = begins)
    }
}

/** The tasks below another one stand further in, and their line ends before the last one does. */
@Composable
private fun Modifier.hangsOnLine(): Modifier {
    val (color, sign) = LocalNockerlColors.current.divider to taskSign()
    return drawBehind { drawLineBelow(sign, color, to = size.height - THREAD_ENDS.toPx()) }
        .padding(start = STEP.grownWith(16.sp))
}

/** Below the middle of a [sign]. It stands on whole pixels, or it would be wide and pale. */
private fun DrawScope.drawLineBelow(
    sign: Dp,
    color: Color,
    from: Float = 0f,
    to: Float = size.height,
) {
    val wide = THREAD.toPx().roundToInt().coerceAtLeast(1)
    val x = ((sign.toPx() - wide) / 2).roundToInt()
    val left = if (layoutDirection == LayoutDirection.Rtl) size.width - x - wide else x.toFloat()
    if (to > from) drawRect(color, Offset(left, from), Size(wide.toFloat(), to - from))
}

private val NONE = NockerlTaskCounts()

/** So wide is what a finger hits at the end of a row. */
private val FINGER_WIDE = 48.dp

/** So far the tasks below another one stand further in. Their line begins above the first one, and ends before the end of the last one. */
private val STEP = 32.dp
private val THREAD = 1.dp
private val THREAD_BEGINS = Space.space1
private val THREAD_ENDS = Space.space3
