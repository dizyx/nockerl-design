package com.dizyx.nockerl.design.components

import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity
import com.dizyx.nockerl.design.tokens.NockerlCard
import com.dizyx.nockerl.design.tokens.NockerlCardShape

/**
 * The **line**, the frame of an app: a thin cyan line at the side with a sign for each project, and beside it the page.
 * There is no bar and no menu, so nearly the whole screen is for the page. At the open sign, the line goes in a peak that
 * points at the page. On a screen that is narrower than 600dp, the same line lies across the top.
 *
 * **It is an early version.** What one can do with it will still change, and its parameters with it.
 *
 * What stands on it are projects, and at its end the places that belong to no project, like the inbox. A project has two
 * letters, like "Gr" for "Greenhouse", or a picture of its own. A ring turns around it while something works there, and a mark
 * says that somebody waits, that something has failed, or how much there is to read. What goes on in the open project belongs
 * on its page: its sessions have a [NockerlSessionChipsBar].
 *
 * **Everything stands in the order of the app, and nobody changes his place by himself.** What has no room leaves, and
 * whoever says least leaves first. The dots say what waits among all that.
 *
 * **A finger pulls the line,** or goes along it, and where it lets go, that page opens. The sign that it is at gets larger, and
 * its name stands beside it. Across the top, that stands in the peak.
 *
 * **All names come beside the signs** with a tap on the open sign or on the line itself, and when a finger pulls the line
 * out and lets go of it at the open one. On a wide screen they stay there and the page gets narrower. On all others they lie
 * above it.
 *
 * **Whoever stays on a project for a moment has it in his hand,** and can put it somewhere else on the line, or take it off.
 * With all names at the side, that is its whole row, and it only goes up and down.
 *
 * It draws the [NockerlFacetedBackground] by itself, behind the line and behind the page. The page gets what is left of the
 * insets, so `Modifier.safeDrawingPadding()` is right in there. On a small screen, the peak reaches 27dp into it.
 *
 * @param projects what stands on the line, in the order of the app.
 * @param open the [NockerlNavStop.id] of the open project, or of a place.
 * @param onOpen called with the id of a sign that somebody has tapped on. The app then changes [open].
 * @param modifier outer modifier. It takes all of the room.
 * @param places pages that belong to no project, like the inbox. They stand at the lower end.
 * @param groups every organization with all of its projects. Its name stands below each project, and behind the plus stands
 * the list of all of them, with a search.
 * @param onAdd called with the id of a project that somebody wants to have on the line. The app puts it at the end of
 * [projects] and opens it. Without this, there is no plus.
 * @param onClose called with the id of a project that somebody takes off the line, with the x behind its name. The app then
 * opens another one. Without this, nobody can. The last one has no x.
 * @param onEditGroup called with the id of an organization (or its name when it has none) that somebody wants to change.
 * A pencil stands behind the name of the open one then, in the list with all projects. Without this, there is no pencil.
 * @param onMove called with the ids of all projects in a new order, after somebody has put one somewhere else on the line. The
 * app keeps that. Without this, nobody can.
 * @param beside the id of a second page beside the open one, or nothing. It has a peak of its own. From 1000dp on, it is a
 * card at the other side, and a tap on its sign or "Back" calls [onOpen] with its id once more, so that the app can close
 * it. On a narrower screen it stands there alone, and "Back" calls [onOpen] with the id of the first one.
 * @param defaultOut whether the names stand beside the signs in the beginning. That is only so on a screen that is wide
 * enough for both, from 1000dp on. On all others they lie above the page, and only until somebody has chosen something.
 * @param onOutChange called when somebody lets them stand there, or pushes them back, so that the app can remember it.
 * @param animateBackground whether the ground moves.
 * @param insets what the system needs at the edges. No sign stands there, and at the side the line begins below the clock.
 * @param page the page for an id. What it keeps with `rememberSaveable` is still there when somebody comes back to it, and
 * also when he turns his tablet and it gets another place.
 */
@Composable
fun NockerlNavLine(
    projects: List<NockerlNavStop>,
    open: String,
    onOpen: (String) -> Unit,
    modifier: Modifier = Modifier,
    places: List<NockerlNavStop> = emptyList(),
    groups: List<NockerlNavGroup> = emptyList(),
    onAdd: ((String) -> Unit)? = null,
    onClose: ((String) -> Unit)? = null,
    onMove: ((List<String>) -> Unit)? = null,
    onEditGroup: ((String) -> Unit)? = null,
    beside: String? = null,
    defaultOut: Boolean = false,
    onOutChange: (Boolean) -> Unit = {},
    animateBackground: Boolean = true,
    insets: WindowInsets = WindowInsets.systemBars.union(WindowInsets.displayCutout),
    page: @Composable (id: String) -> Unit,
) {
    val (canAdd, canClose, canMove) = Triple(onAdd != null, onClose != null, onMove != null)
    val all =
        remember(projects, places, groups, canAdd, canClose, canMove) {
            NavSigns(projects, places, groups, canAdd, canClose, canMove)
        }
    val opens by rememberUpdatedState(onOpen)
    val adds by rememberUpdatedState(onAdd)
    val closes by rememberUpdatedState(onClose)
    val moves by rememberUpdatedState(onMove)
    val changes by rememberUpdatedState(onOutChange)
    val model =
        remember {
            NavLineModel(
                all = all,
                open = open,
                beside = beside,
                staysOut = defaultOut,
                onOpen = { opens(it) },
                onAdd = { adds?.invoke(it) },
                onClose = { closes?.invoke(it) },
                onMove = { moves?.invoke(it) },
                onStaysOut = { changes(it) },
            )
        }
    SideEffect { model.show(all, open, beside) }
    LaunchedEffect(model) { model.live() }
    val grown = LocalDensity.current.fontScale.coerceIn(1f, MOST_GROWN)
    val stays = setOfNotNull(open, beside)
    val pages =
        rememberNavLinePages { id ->
            val isSecond = model.second.has(id)
            val frame = remember(model, isSecond, id) { NavFrame(model, isSecond = isSecond, pageId = id) }
            CompositionLocalProvider(LocalNavFrame provides frame) { page(id) }
        }
    val clock = LocalGroundClock.current
    // "Back" is for the pages first, so this comes before them. Then the second one goes, as with a tap on its sign.
    val second = beside.takeIf { it != open }
    GoesBack(second != null) { onOpen(if (model.shown == second) open else second ?: open) }
    Box(
        modifier
            .wakeGroundOnPointer(clock)
            .onPreviewKeyEvent {
                val isHeld = model.hold.id != null
                val closes = it.key == Key.Escape && (isHeld || model.liesAbove)
                when {
                    !closes || it.type != KeyEventType.KeyDown -> {}
                    isHeld -> model.hold.putBack()
                    else -> model.goBack().also { model.keys.comeBack() }
                }
                closes
            },
    ) {
        NockerlFacetedBackground(Modifier.matchParentSize(), animate = animateBackground)
        OnTriangles {
            Layout(
                contents =
                    listOf(
                        // Another screen can bring another page, and then that is there at once.
                        { key(model.swaps) { NavLinePage(model.shown, pages) { !model.second.has(it) } } },
                        { model.second.shown?.let { SecondPage(it, pages, model.second::has) } },
                        { if (model.liesAbove) TapBeside(model::clear) },
                        { NavLineSigns(model, grown, onEditGroup) },
                        { if (!model.isOut && !model.isAll) NavLinePeak(model) },
                    ),
                measurePolicy =
                    remember(model, all, stays, grown, insets) { NavLineFrame(model, all, stays, grown, insets) },
            )
        }
    }
    // Whatever lies above the pages hears it before them, and a project in somebody's hand is the first of all.
    if (model.liesAbove) GoesBack(true, model::goBack)
    if (model.hold.id != null) GoesBack(true, model.hold::putBack)
}

/** The page beside the open one, on a card. */
@Composable
private fun SecondPage(
    id: String,
    pages: NavLinePages,
    isHere: (id: String) -> Boolean,
) = NockerlCard { Box(Modifier.fillMaxSize().padding(EDGE).clip(NockerlCardShape)) { NavLinePage(id, pages, isHere) } }

/** The names lie above the page. A tap beside them closes them, and does nothing else. */
@Composable
private fun TapBeside(onTap: () -> Unit) = Spacer(Modifier.pointerInput(Unit) { detectTapGestures { onTap() } })

/** Something on a [NockerlNavLine]: a project or a place. */
@Immutable
data class NockerlNavStop(
    /** Its own name for the app. Nothing else on the line may have the same one. */
    val id: String,
    /** What it is called: "Greenhouse". */
    val name: String,
    /**
     * The letters on the line. Without them, the line makes some from the [name], so that no two are the same. Whoever
     * stands first gets the ones that say most, or whoever is the oldest, with [since].
     */
    val letters: String? = null,
    /** A sign in place of letters, for a place. */
    val icon: ImageVector? = null,
    /** A picture in place of letters, at most 30dp large: the sign of a product, or a photo that is cut round. */
    val picture: (@Composable () -> Unit)? = null,
    /** Something runs there right now. A ring turns around it. */
    val works: Boolean = false,
    /** Why somebody should go there. */
    val mark: NockerlNavMark? = null,
    /** How many of its sessions wait to be read, or how many things are new in a place like the inbox. */
    val count: Int = 0,
    /** How many subagents run there. The number stands beside its name. */
    val subagents: Int = 0,
    /** Whether somebody can go there. If not, it is pale. */
    val enabled: Boolean = true,
    /**
     * When it began, in milliseconds, or any other number that is higher for a younger one. The oldest of all
     * organizations gets the [letters] that say most. So nobody gets others because of a new project, or because
     * somebody puts them in another order. Whoever has none comes after all of those, in the order of the app.
     */
    val since: Long? = null,
)

/** An organization, or whatever else the projects of an app belong to. */
@Immutable
data class NockerlNavGroup(
    val name: String,
    /** All of its projects, also the ones on the line. Those have the same [NockerlNavStop.id] here. */
    val projects: List<NockerlNavStop>,
    /** Stable identifier of the organization. Without it, [name] is used. */
    val id: String = name,
)

/**
 * The letters of every project on a [NockerlNavLine] with these lists, by its [NockerlNavStop.id]: also of the ones that
 * are not on the line. With them, a project has the same sign wherever the app shows it.
 */
fun nockerlLetters(
    projects: List<NockerlNavStop> = emptyList(),
    groups: List<NockerlNavGroup> = emptyList(),
): Map<String, String> = NavSigns(projects, groups = groups).letters

/** Why somebody should go to a [NockerlNavStop]. */
enum class NockerlNavMark(
    /** What a screen reader says. */
    internal val said: String,
    internal val sign: ImageVector,
) {
    /** Something went wrong. A red x. */
    FAILED("failed", CrossSign),

    /** It waits for an answer. A yellow hand. */
    ASKS("waits for an answer", HandSign),
}

/** The signs grow with the letters of the system, but only so much, or there would be too few of them. */
private const val MOST_GROWN = 1.3f
