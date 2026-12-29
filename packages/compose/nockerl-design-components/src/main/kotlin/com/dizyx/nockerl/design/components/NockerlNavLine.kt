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
 * The **line**, the frame of an app: a thin cyan line at the side with a sign for each page, and beside it the page. There
 * is no bar and no menu, so nearly the whole screen is for the page. At the open sign, the line goes in a peak that points
 * at the page. On a screen that is narrower than 600dp, the same line lies across the top.
 *
 * **It is an early version.** What stands on it will still change, and its parameters with it.
 *
 * What stands on it are the sessions of the open project, other projects, and places like the inbox. A session has
 * capitals, like "B1" for "Builder 1", and a project a capital and a small letter, like "Gr" for "Greenhouse". A ring
 * turns around whatever works, and a mark says what waits, what has failed and what is new.
 *
 * **Everything stands in the order of the app, and nobody changes his place by himself.** What has no room leaves, and
 * whoever says least leaves first. The dots at the end say what waits among all that.
 *
 * It draws the [NockerlFacetedBackground] by itself, behind the line and behind the page. The page gets what is left of the
 * insets, so `Modifier.safeDrawingPadding()` is right in there. On a small screen, the peak reaches 27dp into it.
 *
 * @param open the [NockerlNavStop.id] of the open page.
 * @param onOpen called with the id of a sign that somebody has tapped on. The app then changes [open].
 * @param project the open project, in front of its sessions. Its own sign stands for its only session, too.
 * @param modifier outer modifier. It takes all of the room.
 * @param sessions the sessions of the open project. When it has only one, leave them out.
 * @param others other projects where something goes on.
 * @param places pages that belong to no project, like the inbox. They stand at the lower end.
 * @param groups every organization with all of its projects. They stand in the list behind the dots, with a search. Without
 * them, the dots lead to what has no room on the line.
 * @param onNew starts a new session. The plus for that stands beside the names. Without it there is none.
 * @param beside the id of a second page beside the open one, or nothing. It has a peak of its own. From 1000dp on, it is a
 * card at the other side, and a tap on its sign or "Back" calls [onOpen] with its id once more, so that the app can close
 * it. On a narrower screen it stands there alone, and "Back" calls [onOpen] with the id of the first one.
 * @param defaultOut whether the names stand beside the signs in the beginning. That is only so on a screen that is wide
 * enough for both, from 1000dp on. On all others they lie above the page, and only until somebody has chosen something.
 * @param onOutChange called when somebody lets them stand there, or pushes them back, so that the app can remember it.
 * @param animateBackground whether the ground moves.
 * @param insets what the system needs at the edges. No sign stands there.
 * @param page the page for an id. What it keeps with `rememberSaveable` is still there when somebody comes back to it, and
 * also when he turns his tablet and it gets another place.
 */
@Composable
fun NockerlNavLine(
    open: String,
    onOpen: (String) -> Unit,
    project: NockerlNavStop,
    modifier: Modifier = Modifier,
    sessions: List<NockerlNavStop> = emptyList(),
    others: List<NockerlNavStop> = emptyList(),
    places: List<NockerlNavStop> = emptyList(),
    groups: List<NockerlNavGroup> = emptyList(),
    onNew: (() -> Unit)? = null,
    beside: String? = null,
    defaultOut: Boolean = false,
    onOutChange: (Boolean) -> Unit = {},
    animateBackground: Boolean = true,
    insets: WindowInsets = WindowInsets.systemBars.union(WindowInsets.displayCutout),
    page: @Composable (id: String) -> Unit,
) {
    val all =
        remember(project, sessions, others, places, groups) { NavSigns(project, sessions, others, places, groups) }
    val opens by rememberUpdatedState(onOpen)
    val changes by rememberUpdatedState(onOutChange)
    val model =
        remember { NavLineModel(all, open, beside, defaultOut, onOpen = { opens(it) }, onStaysOut = { changes(it) }) }
    SideEffect { model.show(all, open, beside) }
    LaunchedEffect(model) { model.live() }
    val grown = LocalDensity.current.fontScale.coerceIn(1f, MOST_GROWN)
    val stays = setOfNotNull(open, beside)
    val pages = rememberNavLinePages(page)
    // "Back" is for the pages first, so this comes before them. Then the second one goes, as with a tap on its sign.
    val second = beside.takeIf { it != open }
    GoesBack(second != null) { onOpen(if (model.shown == second) open else second ?: open) }
    Box(
        modifier.onPreviewKeyEvent {
            val closes = model.liesAbove && it.key == Key.Escape
            if (closes && it.type == KeyEventType.KeyDown) model.goBack().also { model.keys.comeBack() }
            closes
        },
    ) {
        NockerlFacetedBackground(Modifier.matchParentSize(), animate = animateBackground)
        Layout(
            contents =
                listOf(
                    // Another screen can bring another page, and then that is there at once.
                    { key(model.swaps) { NavLinePage(model.shown, pages) { !model.second.has(it) } } },
                    { model.second.shown?.let { SecondPage(it, pages, model.second::has) } },
                    { if (model.liesAbove) TapBeside(model::clear) },
                    { NavLineSigns(model, grown, onNew) },
                ),
            measurePolicy =
                remember(model, all, stays, grown, insets) { NavLineFrame(model, all, stays, grown, insets) },
        )
    }
    // Whatever lies above the pages hears it before them.
    if (model.liesAbove) GoesBack(true, model::goBack)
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

/** Something on a [NockerlNavLine]: a session, a project or a place. */
@Immutable
data class NockerlNavStop(
    /** Its own name for the app. Nothing else on the line may have the same one. */
    val id: String,
    /** What it is called: "Builder 2". */
    val name: String,
    /**
     * The letters on the line. Without them, the line makes some from the [name], so that no two are the same. Whoever
     * stands first gets the ones that say most.
     */
    val letters: String? = null,
    /** A sign in place of letters, for a place. */
    val icon: ImageVector? = null,
    /** Something runs there right now. A ring turns around it. */
    val works: Boolean = false,
    /** Why somebody should go there. */
    val mark: NockerlNavMark? = null,
    /** How many things are new there, for a place like the inbox. */
    val count: Int = 0,
    /** A few words about it, for the moment when a finger is there: "Wants to push to main". */
    val says: String? = null,
    /** When something has happened there the last time, ready to read: "2m". It stands in the list on a small screen. */
    val time: String? = null,
    /** Whether somebody can go there. If not, it is pale. */
    val enabled: Boolean = true,
)

/** An organization, or whatever else the projects of an app belong to. */
@Immutable
data class NockerlNavGroup(
    val name: String,
    /** All of its projects. What stands on the line has the same [NockerlNavStop.id] here. */
    val projects: List<NockerlNavStop>,
)

/** Why somebody should go to a [NockerlNavStop]. */
enum class NockerlNavMark(
    /** What a screen reader says. */
    internal val said: String,
) {
    /** Nobody has seen yet what is new there. A dot. */
    NEW("something new"),

    /** Something went wrong. A red sign. */
    FAILED("failed"),

    /** It waits for an answer. A yellow hand. */
    ASKS("waits for an answer"),
}

/** The signs grow with the letters of the system, but only so much, or there would be too few of them. */
private const val MOST_GROWN = 1.3f
