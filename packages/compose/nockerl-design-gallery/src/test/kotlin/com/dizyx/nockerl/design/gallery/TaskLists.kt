package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Composer
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.CompositionTracer
import androidx.compose.runtime.InternalComposeTracingApi
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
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
 * is done, and "x" is cancelled. One with "?" behind it waits. The ones in brackets stand below the one in front of them:
 * ">roof(=tiles -color?)".
 */
internal fun tasks(short: String): List<NockerlTask> = tasks(WORD.findAll(short).map { it.value }.iterator())

private fun tasks(words: Iterator<String>): List<NockerlTask> =
    buildList {
        for (word in words) {
            when (word) {
                ")" -> return@buildList
                "(" -> add(removeAt(lastIndex).copy(tasks = tasks(words)))
                else -> {
                    val (id, waits) = word.drop(1).removeSuffix("?") to word.endsWith("?")
                    add(NockerlTask(id, "The $id", STATES.getValue(word[0]), waits = waits, number = "#$id"))
                }
            }
        }
    }

private val WORD = Regex("[()]|[^ ()]+")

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
    var firstUnfolded = emptyList<String>()
    val asked = mutableListOf<String>()

    /** Which ones show the tasks below them, each time that this has changed. */
    val heard = mutableListOf<List<String>>()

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
            firstUnfolded = firstUnfolded,
            onUnfoldedChange = { heard += it },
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
    ) = onGround(wide, high, density, fontScale, system, then) { Tasks() }
}

/** Something on the color of a card, and 20 are free at each side. */
@OptIn(ExperimentalTestApi::class)
internal fun onGround(
    wide: Int,
    high: Int,
    density: Float,
    fontScale: Float,
    system: AnimationScale,
    then: ComposeUiTest.() -> Unit,
    content: @Composable () -> Unit,
) = runComposeUiTest(effectContext = system) {
    setContent {
        NockerlTheme {
            CompositionLocalProvider(LocalDensity provides Density(density, fontScale)) {
                val ground = LocalNockerlColors.current.cardSurface1
                Box(Modifier.size(wide.dp, high.dp).background(ground).padding(20.dp)) { content() }
            }
        }
    }
    waitForIdle()
    then()
}

/** The row of a task. */
internal fun taskRow(id: String): SemanticsMatcher = begins("The $id,")

/** The arrow that shows and hides the tasks below this one. */
internal fun arrowOf(id: String): SemanticsMatcher = begins("Tasks of The $id,")

private fun begins(words: String) =
    SemanticsMatcher("begins with $words") { node ->
        val said = node.config.getOrNull(SemanticsProperties.ContentDescription)
        said?.singleOrNull()?.startsWith(words) == true
    }

/** What a screen reader says about each row, from above to below. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.tasksSaid(): List<String> =
    onAllNodes(begins("The "))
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

/** The names of all parts that are drawn from now on, one after the other. */
@OptIn(InternalComposeTracingApi::class)
internal fun whatIsDrawn(): MutableList<String> {
    val drawn = mutableListOf<String>()
    Composer.setTracer(
        object : CompositionTracer {
            override fun isTraceInProgress() = true

            override fun traceEventStart(
                key: Int,
                dirty1: Int,
                dirty2: Int,
                info: String,
            ) {
                drawn += info.substringBefore(" (").substringAfterLast('.')
            }

            override fun traceEventEnd() = Unit
        },
    )
    return drawn
}
