package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.calculateEndPadding
import androidx.compose.foundation.layout.calculateStartPadding
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.Space

/**
 * The tasks of a project: the whole of it as one line, and below that a row for each task, in the order of the app. When a task
 * gets another place its row slides there, a new one unfolds, and one that is gone folds up.
 *
 * A task that holds others has an arrow at the end of its row, which shows and hides them. As long as they are hidden and one of
 * them waits, it has the yellow hand itself.
 *
 * It scrolls by itself, and only the rows near the window exist, so it does not matter how many there are. It is as high as
 * what is in it, and never higher than its room. So in a `Column`, give it `Modifier.weight(1f, fill = false)`.
 *
 * @param label what a screen reader calls the list, like "Tasks of the mountain hut".
 * @param tasks the tasks, in the order in which they stand.
 * @param modifier outer modifier.
 * @param more how many more there are that the list does not show, like `NockerlTaskCounts(done = 240)`. The line of the project
 *   counts them, too.
 * @param open the `id` of the task that is open beside the list. Its name is cyan.
 * @param onOpen called with the `id` of a task on a tap.
 * @param onHold called with the `id` of a task on a long press, on the right button of a mouse, and on the menu key.
 * @param contentPadding so much is free around what scrolls, and scrolls along, like the room for a bar of the system.
 * @param firstUnfolded the `id`s of the tasks that show the ones below them at the beginning. Without it, none do.
 * @param onUnfoldedChange called with the `id`s of all tasks that show the ones below them, whenever that changes. An app that
 *   keeps them gives them back as [firstUnfolded].
 */
@Composable
fun NockerlTaskList(
    label: String,
    tasks: List<NockerlTask>,
    modifier: Modifier = Modifier,
    more: NockerlTaskCounts = NockerlTaskCounts(),
    open: String? = null,
    onOpen: ((id: String) -> Unit)? = null,
    onHold: ((id: String) -> Unit)? = null,
    contentPadding: PaddingValues = PaddingValues(),
    firstUnfolded: List<String> = emptyList(),
    onUnfoldedChange: ((ids: List<String>) -> Unit)? = null,
) {
    val rows = rememberComesAndGoes(tasks, most = 10) { it.id }
    // Also the ones that are too far away to exist in the list.
    for (row in rows.seen) if (row.isMoving || !row.isWanted) key(row.id) { rows.Moves(row) }
    val opens by rememberUpdatedState(onOpen)
    val holds by rememberUpdatedState(onHold)
    // Both stay the same, so no row is drawn again because of them.
    val onTap = remember { { id: String -> opens?.invoke(id) ?: Unit } }
    val onLongPress = remember { { id: String -> holds?.invoke(id) ?: Unit } }
    val can =
        rememberTaskRowsCan(
            onOpen = onTap.takeIf { onOpen != null },
            onHold = onLongPress.takeIf { onHold != null },
            first = firstUnfolded,
            onChange = onUnfoldedChange,
        )
    val direction = LocalLayoutDirection.current
    val beside =
        Modifier.padding(
            start = contentPadding.calculateStartPadding(direction) + TASK_LIGHT,
            end = contentPadding.calculateEndPadding(direction) + TASK_LIGHT,
        )
    HeldList(
        state = rememberSaveable(saver = HeldListState.Saved) { HeldListState() },
        rows = rows.seen,
        idOf = { it.id },
        guess = LEAST.grownWith(16.sp),
        // What lights up beside a row is a part of the list, or its edge would cut that off.
        modifier = modifier.beyond(TASK_LIGHT, aboveAndBelow = 0.dp).semantics { contentDescription = label },
        passes = true,
        above = {
            Box(Modifier.padding(top = contentPadding.calculateTopPadding())) {
                Unfolds(isOpen = countOf(tasks, more).all >= ENOUGH, modifier = beside) {
                    NockerlTaskRange(tasks, Modifier.padding(bottom = Space.space3), more)
                }
            }
        },
        below = { Spacer(Modifier.height(contentPadding.calculateBottomPadding())) },
    ) { row, _ ->
        TaskWithItsTasks(row.item, open, can, Modifier.comesDown(row).then(beside))
    }
}

/** With fewer tasks than that, the rows say the same as the line above them. */
private const val ENOUGH = 3

/** So high is a row with a name of one line. */
private val LEAST = 58.dp
