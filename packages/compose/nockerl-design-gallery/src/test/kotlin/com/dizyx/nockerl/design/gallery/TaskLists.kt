package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlTask
import com.dizyx.nockerl.design.components.NockerlTaskCounts
import com.dizyx.nockerl.design.components.NockerlTaskList
import com.dizyx.nockerl.design.components.NockerlTaskState
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme

/**
 * ">map" is a task with the name "The map" that somebody works on. "=" is in review, "-" is to do, "." lies in the backlog, "+"
 * is done, and "x" is cancelled. One with "?" behind it waits.
 */
internal fun tasks(short: String): List<NockerlTask> =
    short.split(' ').filter { it.isNotEmpty() }.map { one ->
        val id = one.drop(1).removeSuffix("?")
        NockerlTask(id, "The $id", STATES.getValue(one[0]), waits = one.endsWith("?"), number = "#$id")
    }

private val STATES =
    mapOf(
        '>' to NockerlTaskState.IN_PROGRESS,
        '=' to NockerlTaskState.IN_REVIEW,
        '-' to NockerlTaskState.TODO,
        '.' to NockerlTaskState.BACKLOG,
        '+' to NockerlTaskState.DONE,
        'x' to NockerlTaskState.CANCELLED,
    )

/** A list of tasks as an app has it: it says what there is, and writes down what it has been asked for. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
internal class TaskApp(
    first: String,
) {
    var tasks by mutableStateOf(tasks(first))
    var more by mutableStateOf(NockerlTaskCounts())
    var open by mutableStateOf<String?>(null)
    var canOpen by mutableStateOf(true)
    var canHold by mutableStateOf(true)
    val asked = mutableListOf<String>()

    /** The app has these from now on. */
    fun has(short: String) {
        tasks = tasks(short)
    }

    /** One of them is another one now. */
    fun change(
        id: String,
        to: (NockerlTask) -> NockerlTask,
    ) {
        tasks = tasks.map { if (it.id == id) to(it) else it }
    }

    @Composable
    fun Tasks(modifier: Modifier = Modifier) {
        val opens = { id: String -> asked.add("open $id").let {} }
        val holds = { id: String -> asked.add("hold $id").let {} }
        NockerlTaskList(
            label = "Tasks of the mountain hut",
            tasks = tasks,
            modifier = modifier,
            more = more,
            open = open,
            onOpen = opens.takeIf { canOpen },
            onHold = holds.takeIf { canHold },
        )
    }

    /** Around the list, 20 are free at each side. */
    fun shown(
        wide: Int = 443,
        high: Int = 900,
        density: Float = 1f,
        fontScale: Float = 1f,
        system: AnimationScale = AnimationScale(1f),
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest(effectContext = system) {
        setContent {
            NockerlTheme {
                CompositionLocalProvider(LocalDensity provides Density(density, fontScale)) {
                    val ground = LocalNockerlColors.current.cardSurface1
                    Box(Modifier.size(wide.dp, high.dp).background(ground).padding(20.dp)) { Tasks() }
                }
            }
        }
        waitForIdle()
        then()
    }
}

/** The row of a task. */
internal fun taskRow(id: String): SemanticsMatcher = hasContentDescription("The $id,", substring = true)

/** What a screen reader says about each row, from above to below. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.tasksSaid(): List<String> =
    onAllNodes(hasContentDescription("The ", substring = true))
        .fetchSemanticsNodes()
        .filter { it.layoutInfo.isPlaced }
        .sortedBy { it.positionInRoot.y }
        .map { it.config[SemanticsProperties.ContentDescription].single() }

/** The rows from above to below: "map bench". */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.taskOrder(): String =
    tasksSaid().joinToString(" ") { it.substringAfter("The ").substringBefore(",") }

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.topOfTask(id: String): Float = onNode(taskRow(id)).fetchSemanticsNode().place.top

/** Where each row is that somebody sees. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.taskTops(): Map<String, Float> {
    val list = onNode(hasScrollAction()).fetchSemanticsNode().boundsInRoot
    return taskOrder()
        .split(" ")
        .associateWith { topOfTask(it) }
        .filterValues { it >= list.top && it < list.bottom }
}

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.scrollTasks(by: Float) {
    onNode(hasScrollAction()).performSemanticsAction(SemanticsActions.ScrollBy) { it(0f, by) }
    waitForIdle()
}

/** So many pictures, and what [look] sees in each of them. */
@OptIn(ExperimentalTestApi::class)
internal fun <T> ComposeUiTest.picturesOf(
    many: Int = 60,
    look: () -> T,
): List<T> =
    List(many) {
        mainClock.advanceTimeByFrame()
        look()
    }

/** How far something goes at most from one picture to the next. */
internal fun List<Float>.largestStep(): Float = zipWithNext { one, next -> kotlin.math.abs(next - one) }.max()
