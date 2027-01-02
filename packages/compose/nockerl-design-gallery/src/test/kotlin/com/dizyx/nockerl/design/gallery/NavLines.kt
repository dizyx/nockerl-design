package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlNavGroup
import com.dizyx.nockerl.design.components.NockerlNavLine
import com.dizyx.nockerl.design.components.NockerlNavStop
import kotlin.math.abs

/** An app in a garden, with the line around its pages, and everything that it can change about that. */
internal class Garden(
    wide: Int = 1280,
    high: Int = 800,
) {
    /** The ids that somebody has tapped on, one after the other. */
    val tapped = mutableListOf<String>()

    /** Whether it opens the page that somebody wants to see. */
    var follows = true

    /** The page beside the open one, and the ones that stand there when somebody opens them. */
    var beside by mutableStateOf<String?>(null)
    var standBeside = emptySet<String>()

    private fun open(id: String) {
        tapped += id
        if (!follows) return
        val isBeside = id in standBeside && id != beside
        beside = if (isBeside) id else null
        if (id !in standBeside) open = id
    }

    /** Whether somebody can put a project on the line and take one off, and the ids of whoever has come or gone. */
    var changes = true
    val added = mutableListOf<String>()
    val closed = mutableListOf<String>()

    private fun add(id: String) {
        added += id
        projects = projects + groups.flatMap { it.projects }.first { it.id == id }
        open = id
    }

    /** Whether somebody can change their order, every order that the app has heard of, and whether it takes that. */
    var moves = false
    val orders = mutableListOf<String>()
    var takesOrder = true

    private fun move(ids: List<String>) {
        orders += ids.joinToString(" ")
        if (takesOrder) projects = ids.map { id -> projects.first { it.id == id } }
    }

    /** Whoever stands at its place then opens. */
    private fun close(id: String) {
        closed += id
        val place = projects.indexOfFirst { it.id == id }
        projects = projects.filter { it.id != id }
        if (open == id) open = projects[minOf(place, projects.lastIndex)].id
    }

    var size by mutableStateOf(wide to high)
    var open by mutableStateOf("greenhouse")
    var projects by mutableStateOf(stops("Greenhouse", "Watering", "Weather", "Pond", "Seeds", "Compost"))
    var places by mutableStateOf(stops("Inbox", "Files"))
    var groups by mutableStateOf(emptyList<NockerlNavGroup>())

    /** Whether somebody can change an organization, and the names that the app has heard. */
    var editsGroups by mutableStateOf(false)
    val editedGroups = mutableListOf<String>()

    /** Whether the names stand beside the page in the beginning, and what the app has heard about that since then. */
    var defaultOut = false
    val heard = mutableListOf<Boolean>()

    /** What the system needs at the edges. The screen of a test has some, too. */
    var insets by mutableStateOf(WindowInsets(0))

    @Composable
    fun App(page: @Composable (String) -> Unit = { Box(Modifier.fillMaxSize().testTag(PAGE)) }) {
        NockerlNavLine(
            projects = projects,
            open = open,
            onOpen = ::open,
            modifier = Modifier.size(size.first.dp, size.second.dp),
            places = places,
            groups = groups,
            onAdd = ::add.takeIf { changes },
            onClose = ::close.takeIf { changes },
            onMove = ::move.takeIf { moves },
            onEditGroup = { name: String -> editedGroups += name }.takeIf { editsGroups },
            beside = beside,
            defaultOut = defaultOut,
            onOutChange = { heard += it },
            animateBackground = false,
            insets = insets,
            page = page,
        )
    }

    /** Changes the project with this id. */
    fun project(
        id: String,
        change: NockerlNavStop.() -> NockerlNavStop,
    ) {
        projects = projects.map { if (it.id == id) it.change() else it }
    }

    companion object {
        const val PAGE = "page"

        /** The id of "Bed 1" is "bed1". */
        fun stops(vararg names: String): List<NockerlNavStop> =
            names.map { NockerlNavStop(it.lowercase().replace(" ", ""), it) }
    }
}

private val IsSign = SemanticsMatcher.keyIsDefined(SemanticsProperties.Selected)

/** The sign with a name that begins like that. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.sign(name: String): SemanticsNodeInteraction =
    onNode(IsSign and hasContentDescription(name, substring = true))

/** Every sign that stands on the line and leads somewhere: what a screen reader says, and where its middle is. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.signs(): Map<String, Offset> =
    onAllNodes(IsSign)
        .fetchSemanticsNodes()
        .filter { it.layoutInfo.isPlaced }
        .associate { it.said to it.boundsInRoot.center }

internal val SemanticsNode.said: String
    get() = config.getOrNull(SemanticsProperties.ContentDescription).orEmpty().joinToString()

/** How wide a sign is right now. It gets larger when something comes close to it. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.wide(name: String): Float = sign(name).fetchSemanticsNode().boundsInRoot.width

/** The names alone, in the order of the line. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.names(): List<String> =
    signs().entries.sortedBy { it.value.x + it.value.y }.map { it.key.substringBefore(',') }

@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.page(): Rect = onNodeWithTag(Garden.PAGE).fetchSemanticsNode().place

/** The name of the app only stands there with all the others. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.areNamesThere(): Boolean = onAllNodes(hasText("Nockerl")).fetchSemanticsNodes().isNotEmpty()

/** All projects as they stand on the line, one after the other. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.projects(garden: Garden): String {
    val all = garden.projects.associate { it.name to it.id }
    val along = signs().entries.sortedBy { (_, at) -> if (garden.size.first >= 600) at.y else at.x }
    return along.mapNotNull { all[it.key.substringBefore(',')] }.joinToString(" ")
}

/** Everything is where it belongs, also after what the app has done with that. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.rests() =
    repeat(3) {
        waitForIdle()
        mainClock.advanceTimeBy(700)
        waitForIdle()
    }

/** A finger comes down there and stays, until it has something in its hand. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.hold(
    x: Number,
    y: Number,
) {
    onRoot().performTouchInput { down(Offset(x.toFloat(), y.toFloat())) }
    rests()
}

/** The finger goes there, in a few steps. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.goTo(
    x: Number,
    y: Number,
) {
    onRoot().performTouchInput {
        val from = currentPosition() ?: return@performTouchInput
        for (i in 1..4) moveTo(from + (Offset(x.toFloat(), y.toFloat()) - from) * (i / 4f))
    }
    rests()
}

/** It lets go. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.letGo() {
    onRoot().performTouchInput { up() }
    rests()
}

/** A finger that comes down there, and lets go at once. */
@OptIn(ExperimentalTestApi::class)
internal fun ComposeUiTest.tap(at: Offset) {
    onRoot().performTouchInput { click(at) }
    waitForIdle()
}

/** Where the peak is, along the line: the middle between its two sides, right before its tip. */
internal fun Bitmap.peak(
    cyan: Color,
    isSide: Boolean = true,
): Float {
    val length = if (isSide) height else width
    val across = if (isSide) 44 + 22 else 54 + 22
    val seen = (0 until length).filter { isLike(if (isSide) getPixel(across, it) else getPixel(it, across), cyan) }
    check(seen.isNotEmpty()) { "there is no peak" }
    return (seen.first() + seen.last() + 1) / 2f
}

/** Where the tip of the peak is: the end of the line that is farthest away from the edge of the screen. */
internal fun Bitmap.tip(
    cyan: Color,
    isSide: Boolean = true,
): Offset {
    val (along, away) = if (isSide) height to width else width to height

    fun rowAt(away: Int) =
        (0 until along).filter { isLike(if (isSide) getPixel(away, it) else getPixel(it, away), cyan) }
    val last = (away - 1 downTo 0).first { rowAt(it).isNotEmpty() }
    val middle = rowAt(last).average().toFloat() + 0.5f
    return if (isSide) Offset(last + 1f, middle) else Offset(middle, last + 1f)
}

/** Whether a pixel has this color, also when only a part of it is covered. */
internal fun isLike(
    pixel: Int,
    color: Color,
): Boolean {
    val now = Color(pixel)
    return abs(now.red - color.red) + abs(now.green - color.green) + abs(now.blue - color.blue) < 0.5f
}
