package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlTask
import com.dizyx.nockerl.design.components.NockerlTaskCounts
import com.dizyx.nockerl.design.components.NockerlTaskList
import com.dizyx.nockerl.design.components.NockerlTaskRange
import com.dizyx.nockerl.design.components.NockerlTaskSign
import com.dizyx.nockerl.design.components.NockerlTaskSignSize
import com.dizyx.nockerl.design.components.NockerlTaskState
import com.dizyx.nockerl.design.components.NockerlTaskSteps
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlSurface

/** The tasks of a project, right on the triangles, as on a page of an app. */
@ShowkaseComposable(name = "List of tasks", group = GROUP, heightDp = 640)
@Preview(heightDp = 640)
@Composable
fun GalleryTaskList() =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        NockerlTaskList(
            label = "Tasks of the mountain hut",
            tasks = HutTasks.all,
            modifier = Modifier.padding(20.dp),
            more = HutTasks.more,
            open = "12",
            onOpen = {},
        )
    }

/** On an open Fold, on a card. */
@ShowkaseComposable(name = "List of tasks 850dp", group = GROUP, widthDp = FOLDABLE, heightDp = 640)
@Preview(widthDp = FOLDABLE, heightDp = 640)
@Composable
fun GalleryTaskListFoldable() =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        NockerlSurface(modifier = Modifier.padding(20.dp)) {
            Box(Modifier.padding(20.dp)) {
                NockerlTaskList("Tasks of the mountain hut", HutTasks.all, more = HutTasks.more, onOpen = {})
            }
        }
    }

/** With larger letters, the signs grow along. */
@ShowkaseComposable(name = "List of tasks · Large font", group = GROUP, heightDp = 960)
@Preview(heightDp = 960)
@Composable
fun GalleryTaskListLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 1.5f)) {
        GalleryTaskList()
    }

/** A task that holds others, and one in which something waits. */
@ShowkaseComposable(name = "Tasks below another one", group = GROUP, heightDp = 640)
@Preview(heightDp = 640)
@Composable
fun GalleryTasksBelow() =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        NockerlTaskList(
            label = "Tasks of the mountain hut",
            tasks = HutTasks.roof,
            modifier = Modifier.padding(20.dp),
            more = NockerlTaskCounts(done = 17),
            open = "51",
            onOpen = {},
            firstUnfolded = listOf("50", "52"),
        )
    }

/** The sign of each state, the three sizes, and the six states of a task that has tasks below it. */
@OptIn(ExperimentalLayoutApi::class)
@ShowkaseComposable(name = "Sign of a task", group = GROUP)
@Preview
@Composable
fun GalleryTaskSigns() =
    GalleryGroupFullWidth {
        FlowRow(verticalArrangement = Arrangement.spacedBy(24.dp), maxItemsInEachRow = 3) {
            for (state in NockerlTaskState.entries) {
                Column(
                    modifier = Modifier.weight(1f),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    val steps = NockerlTaskSteps(3, 5).takeIf { state == NockerlTaskState.IN_PROGRESS }
                    NockerlTaskSign(state, steps = steps, size = NockerlTaskSignSize.LG, contentDescription = null)
                    val name = state.name.lowercase().replace('_', ' ')
                    val gray = LocalNockerlColors.current.onCardMuted
                    Text(name, style = MaterialTheme.typography.bodyMedium, color = gray)
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            for (size in NockerlTaskSignSize.entries) {
                NockerlTaskSign(NockerlTaskState.IN_REVIEW, size = size)
                NockerlTaskSign(NockerlTaskState.IN_PROGRESS, waits = true, size = size)
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically) {
            for (state in NockerlTaskState.entries) {
                val steps = NockerlTaskSteps(3, 5).takeIf { state == NockerlTaskState.IN_PROGRESS }
                NockerlTaskSign(state, steps = steps, hasTasks = true, contentDescription = null)
            }
        }
    }

/** The line of a project that has just begun, of one in the middle of it, and of one with hundreds of tasks. */
@ShowkaseComposable(name = "Line of a project", group = GROUP)
@Preview
@Composable
fun GalleryTaskRange() =
    GalleryGroupFullWidth {
        val few: List<NockerlTask> = HutTasks.counted(running = 1, reviews = 0)
        NockerlTaskRange(few, more = NockerlTaskCounts(todo = 2))
        NockerlTaskRange(HutTasks.all, more = HutTasks.more)
        NockerlTaskRange(
            HutTasks.counted(5, 3, waiting = 1),
            more = NockerlTaskCounts(todo = 9, backlog = 11, done = 22),
        )
        NockerlTaskRange(
            HutTasks.counted(9, 6, waiting = 2),
            more = NockerlTaskCounts(todo = 80, backlog = 65, done = 240),
        )
        NockerlTaskRange(emptyList(), Modifier.width(200.dp), more = NockerlTaskCounts(done = 12))
    }
