package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.platform.LocalDensity

/**
 * The **line**, the frame of an app: a thin cyan line at the side with a sign for each page, and beside it the page. There
 * is no bar and no menu, so nearly the whole screen is for the page. At the open sign, the line goes in a peak that points
 * at the page. On a screen that is narrower than 600dp, the same line lies across the top.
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
 * @param animateBackground whether the ground moves.
 * @param insets what the system needs at the edges. No sign stands there.
 * @param page the page for an id. What it keeps with `rememberSaveable` is still there when somebody comes back to it.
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
    animateBackground: Boolean = true,
    insets: WindowInsets = WindowInsets.systemBars.union(WindowInsets.displayCutout),
    page: @Composable (id: String) -> Unit,
) {
    val on = remember(project, sessions, others, places) { navSigns(project, sessions, others, places) }
    val model = remember { NavLineModel(on, open) }
    SideEffect { model.show(on, open) }
    LaunchedEffect(model) { model.live() }
    val grown = LocalDensity.current.fontScale.coerceIn(1f, MOST_GROWN)
    Box(modifier) {
        NockerlFacetedBackground(Modifier.matchParentSize(), animate = animateBackground)
        Layout(
            contents =
                listOf(
                    { NavLinePage(open, page) },
                    { NavLineSigns(model, grown, onOpen) },
                ),
            measurePolicy = remember(model, on, open, grown, insets) { NavLineFrame(model, on, open, grown, insets) },
        )
    }
}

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
    /** Whether somebody can go there. If not, it is pale. */
    val enabled: Boolean = true,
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
