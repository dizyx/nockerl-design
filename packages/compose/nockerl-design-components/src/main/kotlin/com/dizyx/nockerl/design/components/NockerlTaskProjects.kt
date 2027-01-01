package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.layout
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlSurfaceGradient
import kotlinx.coroutines.delay

/**
 * A project with its tasks. Its name and its sign are the ones that it has as a [NockerlNavStop] on a [NockerlNavLine], so an
 * app gives the same to both.
 */
@Immutable
data class NockerlTaskProject(
    /** `onOpen`, `onHold` and `onAll` are called with it. */
    val id: String,
    /** What it is called: "Greenhouse". */
    val name: String,
    /**
     * Its tasks, in the order in which they stand. One that is done or cancelled has no row, only its place among the mountains.
     * Whatever is still open below it stands there on its own.
     */
    val tasks: List<NockerlTask>,
    /** How many more there are that [tasks] does not have. The mountains and the number count them, too. */
    val more: NockerlTaskCounts = NockerlTaskCounts(),
    /** The letters before its name. Without them they are the ones on the line, or when there is no line, letters made from the [name]. */
    val letters: String? = null,
    /** A sign in place of letters. */
    val icon: ImageVector? = null,
    /** A picture in place of letters: the sign of a product, or a photo that is cut round. It gets 26dp large, whatever size it has. */
    val picture: (@Composable () -> Unit)? = null,
)

/**
 * What there is to do in all projects, one row for each of them: its sign, its name, all of its tasks as mountains, and how many
 * are open. One project at a time opens in its place, and its tasks stand below its name.
 *
 * It has the order of the app. A project without an open task is not there. It brings its own card along, as high as what is in
 * it and never higher than its room. Then the rows scroll. So in a `Column`, give it `Modifier.weight(1f, fill = false)`.
 *
 * @param label what a screen reader calls the list, like "The tasks of all projects".
 * @param projects the projects, in the order in which they stand.
 * @param modifier outer modifier.
 * @param onOpen called on a tap on a task, with its `id` and the one of its project.
 * @param onHold called with the same on a long press on a task, on the right button of a mouse, and on the menu key.
 * @param onAll called with the `id` of a project on "22 more" below its first seven tasks. The app shows all of them then. Without
 *   it, the rest of its tasks opens right there.
 * @param firstOpen the `id` of the project that is open at the beginning. Without it, that is the first one in which something
 *   waits for whoever reads it, and otherwise none.
 * @param onOpenChange called with the `id` of the project that is open, or with `null` when none is: at the beginning, and
 *   whenever that changes.
 * @param firstUnfolded the `id`s of the tasks that show the ones below them at the beginning. Without it, none do.
 * @param onUnfoldedChange called with the `id`s of all tasks that show the ones below them, whenever that changes. An app that
 *   keeps them gives them back as [firstUnfolded].
 */
@Composable
fun NockerlTaskProjects(
    label: String,
    projects: List<NockerlTaskProject>,
    modifier: Modifier = Modifier,
    onOpen: ((task: String, project: String) -> Unit)? = null,
    onHold: ((task: String, project: String) -> Unit)? = null,
    onAll: ((project: String) -> Unit)? = null,
    firstOpen: String? = null,
    onOpenChange: ((project: String?) -> Unit)? = null,
    firstUnfolded: List<String> = emptyList(),
    onUnfoldedChange: ((ids: List<String>) -> Unit)? = null,
) {
    val unfolds = rememberTaskRowsCan(onOpen = null, onHold = null, firstUnfolded, onUnfoldedChange)
    val onLine = LocalNavFrame.current?.letters.orEmpty()
    val shown = remember(projects, onLine) { openOf(projects, onLine) }
    var open by rememberSaveable { mutableStateOf<String?>(null) }
    var hasBegun by rememberSaveable { mutableStateOf(false) }
    // The app may still be asking its server. So the beginning is when the first projects are there.
    if (!hasBegun && shown.isNotEmpty()) {
        open = (shown.find { it.id == firstOpen } ?: shown.find { it.waiting > 0 })?.id
        hasBegun = true
    }
    if (!hasBegun) return
    // The last task of the open one can be done, and then it is not there any more.
    val seen = open?.takeIf { id -> shown.any { it.id == id } }
    val hears by rememberUpdatedState(onOpenChange)
    LaunchedEffect(seen) { hears?.invoke(seen) }
    val rows = rememberComesAndGoes(shown, most = 10) { it.id }
    // Also the ones that are too far away to exist in the list.
    for (row in rows.seen) if (row.isMoving || !row.isWanted) key(row.id) { rows.Moves(row) }
    val list = rememberSaveable(saver = HeldListState.Saved) { HeldListState() }
    // One that is open stays where it is. As soon as none is, new ones push the others down again.
    LaunchedEffect(list, open) {
        if (open != null) return@LaunchedEffect
        delay(1000)
        list.letGo()
    }
    val asks by rememberUpdatedState(TaskProjectAsks(onOpen, onHold, onAll))
    val calls =
        remember(list) {
            TaskProjectCalls(asks = { asks }) { id ->
                list.hold(id)
                open = id.takeIf { it != open }
            }
        }
    val can = TaskProjectCan(open = onOpen != null, hold = onHold != null, all = onAll != null, unfolds)
    val room = rememberProjectRoom(digits = shown.maxOfOrNull { chartNumber(it.open).length } ?: 1)
    if (rows.seen.isEmpty()) return
    NockerlSurface(
        modifier = modifier,
        gradient = nockerlSurfaceGradient(),
        border = LocalNockerlColors.current.cardHairline,
    ) {
        HeldList(
            state = list,
            rows = rows.seen,
            idOf = { it.id },
            guess = projectGuess(),
            modifier = Modifier.semantics { contentDescription = label },
            passes = true,
        ) { row, isFirst ->
            TaskProjectRow(row.item, isOpen = row.id == open, isFirst, room, can, calls, Modifier.comesDown(row))
        }
    }
}

/** Only the ones in which something is open. Each one has its own letters, or the ones [onLine], or some out of its name. */
internal fun openOf(
    projects: List<NockerlTaskProject>,
    onLine: Map<String, String> = emptyMap(),
): List<OpenProject> {
    val letters = lettersOf(projects.map { it.name }, own = projects.map { it.letters ?: onLine[it.id] })
    return projects.zip(letters, ::OpenProject).filter { it.open > 0 }
}

/** What the app wants to hear of. */
private class TaskProjectAsks(
    val onOpen: ((String, String) -> Unit)?,
    val onHold: ((String, String) -> Unit)?,
    val onAll: ((String) -> Unit)?,
)

/** It stays the same, so no row is drawn again because of it. */
@Stable
private class TaskProjectCalls(
    private val asks: () -> TaskProjectAsks,
    val onToggle: (project: String) -> Unit,
) {
    fun onOpen(
        task: String,
        project: String,
    ) = asks().onOpen?.invoke(task, project) ?: Unit

    fun onHold(
        task: String,
        project: String,
    ) = asks().onHold?.invoke(task, project) ?: Unit

    fun onAll(project: String) = asks().onAll?.invoke(project) ?: Unit
}

@Immutable
private data class TaskProjectCan(
    val open: Boolean,
    val hold: Boolean,
    val all: Boolean,
    /** What each project does with the tasks below others. */
    val rows: TaskRowsCan,
)

@Composable
private fun TaskProjectRow(
    of: OpenProject,
    isOpen: Boolean,
    isFirst: Boolean,
    room: ProjectRoom,
    can: TaskProjectCan,
    calls: TaskProjectCalls,
    modifier: Modifier = Modifier,
) {
    val line = LocalNockerlColors.current.cardHairline
    Column(
        modifier
            .drawBehind {
                if (isFirst) return@drawBehind
                val side = room.sizesIn(size.width.toDp()).side.toPx()
                drawRect(line, Offset(side, 0f), Size(size.width - 2 * side, 1.dp.toPx()))
            }.padding(top = 1.dp),
    ) {
        TaskProjectHead(of, isOpen, room) { calls.onToggle(of.id) }
        Unfolds(isOpen) { Box(Modifier.belowProject(room)) { TasksOfProject(of, can, calls) } }
    }
}

/** What stands below a project begins where its name begins, or at the edge of a narrow card. */
private fun Modifier.belowProject(room: ProjectRoom): Modifier =
    layout { measurable, space ->
        val sizes = room.sizesIn(if (space.hasBoundedWidth) space.maxWidth.toDp() else Dp.Infinity)
        val (start, end) = sizes.tasks.roundToPx() to sizes.side.roundToPx()
        val all = measurable.measure(space.offset(horizontal = -start - end))
        layout(all.width + start + end, all.height + Space.space3.roundToPx()) { all.placeRelative(start, 0) }
    }

/** The first tasks of a project, and then how many more there are. */
@Composable
private fun TasksOfProject(
    of: OpenProject,
    can: TaskProjectCan,
    calls: TaskProjectCalls,
) {
    val (id, name, tasks) = of.project
    val (first, rest) = remember(tasks) { stillOpen(tasks).let { it.take(MOST) to it.drop(MOST) } }
    val rows =
        remember(id, calls, can) {
            val (onOpen, onHold) =
                { task: String -> calls.onOpen(task, id) } to { task: String -> calls.onHold(task, id) }
            can.rows.copy(onOpen = onOpen.takeIf { can.open }, onHold = onHold.takeIf { can.hold })
        }
    var isAll by rememberSaveable { mutableStateOf(false) }
    val hasRest = !can.all && rest.isNotEmpty()
    val place = rememberKeepsItsPlace()
    val unfolding = rememberUnfolding(isAll && hasRest, place)
    val count = if (can.all) of.open - countOf(first).open else countOf(rest).open
    // While "1 more" folds up, it still says what it said.
    var said by remember { mutableIntStateOf(count) }
    if (count > 0) said = count
    Column(place.modifier) {
        TaskRows(name, first, rows)
        if (hasRest && (isAll || unfolding.isSeen)) {
            Box(Modifier.unfoldsAboveItsButton(unfolding)) { TaskRows("More of $name", rest, rows) }
        }
        Unfolds(isOpen = count > 0) {
            val words = "${chartNumber(said)} more"
            val besideSign = Modifier.padding(start = besideTaskSign())
            if (can.all) {
                Box(besideSign.padding(vertical = Space.space1)) {
                    MoreButton(words, said = "$words: $name", isOpen = null, isLarge = true) { calls.onAll(id) }
                }
            } else {
                val does = if (isAll) "Show less" else words
                Box(besideSign.padding(vertical = Space.space2)) {
                    MoreButton(does, said = "$does: $name", isAll, isLarge = true) { isAll = !isAll }
                }
            }
        }
    }
}

/** So many tasks stand below a project. */
private const val MOST = 7
