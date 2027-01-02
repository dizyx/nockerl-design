package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/** What a page with a tool that says what the project is tells the line: a tap on the open name opens that tool, or puts it away. */
@Stable
internal class NavAbout(
    /** Whether the tool is open now. */
    val isOpen: Boolean,
    /** The word of the tool, like "About". */
    val label: String,
    /** Opens the tool, or puts it away when it is open already. */
    val toggle: () -> Unit,
)

/**
 * What a page of a [NockerlNavLine] knows about the line around it.
 *
 * @param isSecond whether it is the page on the card, beside the open one.
 */
@Stable
internal class NavFrame(
    private val model: NavLineModel,
    val isSecond: Boolean,
    private val pageId: String = "",
) {
    /** The line lies across the top, and its peak comes down into the page. In the first moment nobody knows it. */
    val isAcross: Boolean? by derivedStateOf { model.room?.let { it.shape != NavLineShape.SIDE } }

    /**
     * How wide the app is, together with the line. A second page has only its card, and the first one what that leaves. The
     * names of the line take nothing away, and it is the width at rest. So nothing on a page comes or goes only because
     * something else moves. In the first moment nobody knows it.
     */
    val width: Dp? by derivedStateOf {
        model.room?.let { room ->
            val card = if (room.isBeside && model.second.id != null) room.wideSecond(model.isOut) else null
            when {
                isSecond -> card ?: room.screen.width
                card != null -> room.screen.width - card - 2 * NAV_AROUND_SECOND
                else -> room.screen.width
            }.dp
        }
    }

    /** All names stand beside the page. So the one of the project does not have to stand above it, too. */
    val hasNames: Boolean by derivedStateOf { model.room?.isBeside == true && model.isOut }

    /** The letters of each project, by its id. So it has the same ones on a page. */
    val letters: Map<String, String> by derivedStateOf { model.letters }

    /** Brings all names, or takes them away. */
    fun toggleNames() = if (model.isAll || model.isOut) model.pushBack() else model.goOut(true)

    /** Tells the line what a tap on the name of the open project does. */
    fun setsAbout(about: NavAbout) {
        model.abouts[pageId] = about
    }

    /** A page that goes takes back what it has told the line, as long as nobody else has told it something since. */
    fun takesBackAbout(about: NavAbout) {
        if (model.abouts[pageId] === about) model.abouts.remove(pageId)
    }

    /** Puts the keyboard on the open project in the line, while its names stand beside the page. */
    fun focusOpen() {
        model.signs
            .firstOrNull { it.sign.id == model.shown }
            ?.focus
            ?.requestFocus()
    }
}

/** How wide the card of a second page is at rest. */
private fun NavLineRoom.wideSecond(isOut: Boolean): Double {
    val from = strip + if (isOut) outBase - base else 0.0
    return screen.twoPages(from, part = 1.0).secondWide
}

/** Without a line, there is none, and everything on a page works by itself. */
internal val LocalNavFrame = staticCompositionLocalOf<NavFrame?> { null }

/** Whether the window is a phone, or a phone's part of a screen. */
@Composable
internal fun isWindowNarrow(): Boolean = windowWidth() < 600.dp

@Composable
internal fun windowWidth(): Dp {
    val width = LocalWindowInfo.current.containerSize.width
    return with(LocalDensity.current) { width.toDp() }
}
