package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.toRect
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.findRootCoordinates
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.requireLayoutCoordinates
import androidx.compose.ui.platform.InspectorInfo
import androidx.compose.ui.unit.toSize

/**
 * **A place on the screen that a window grows out of,** and goes back into: the name of a file, or its row in a list.
 *
 * What opens something hands its place over, and the app gives it to the window as it is, like a [NockerlFileViewer]. The
 * link of a file in a text and the name above a change have one by themselves. Anything else gets one with [nockerlPlace].
 * A window asks for it again on its way, so it may move meanwhile, or scroll away.
 */
@Stable
class NockerlPlace internal constructor() {
    internal var stands: StandsSomewhere? = null

    /** Where it is on the screen, in pixels, also when nobody can see it there. None when it is gone. */
    internal fun box(): Frame? = stands?.run { coordinates()?.onScreen(piece()) }

    /** The same, as long as somebody can see its middle. */
    internal fun seen(): Frame? = stands?.run { coordinates()?.takeIf { it.isSeen(piece()) }?.onScreen(piece()) }

    /** Whether it stands in the same window of the system as [other]. */
    internal fun isIn(other: LayoutCoordinates?): Boolean {
        val here = stands?.coordinates() ?: return false
        return other != null && other.isAttached && here.findRootCoordinates() === other.findRootCoordinates()
    }
}

/** Something that has a place on the screen, or only a piece of it, like a few words of a text. */
internal interface StandsSomewhere {
    /** None when it is not on the screen any more. */
    fun coordinates(): LayoutCoordinates?

    /** From its upper left corner, in pixels. */
    fun piece(): Rect
}

/** Remembers a place for a window to grow out of, for [nockerlPlace]. */
@Composable
fun rememberNockerlPlace(): NockerlPlace = remember { NockerlPlace() }

/** Says that a window grows out of this, when somebody opens it from here. */
fun Modifier.nockerlPlace(place: NockerlPlace): Modifier = this then PlaceElement(place)

private data class PlaceElement(
    private val place: NockerlPlace,
) : ModifierNodeElement<PlaceNode>() {
    override fun create() = PlaceNode(place)

    override fun update(node: PlaceNode) = node.belongsTo(place)

    override fun InspectorInfo.inspectableProperties() {
        name = "nockerlPlace"
    }
}

private class PlaceNode(
    private var place: NockerlPlace,
) : Modifier.Node(),
    StandsSomewhere {
    override fun onAttach() {
        place.stands = this
    }

    override fun onDetach() = leave()

    fun belongsTo(place: NockerlPlace) {
        leave()
        this.place = place
        place.stands = this
    }

    private fun leave() {
        if (place.stands === this) place.stands = null
    }

    override fun coordinates() = if (isAttached) requireLayoutCoordinates().takeIf { it.isAttached } else null

    override fun piece() =
        coordinates()
            ?.size
            ?.toSize()
            ?.toRect() ?: Rect.Zero
}

/** Whether somebody can see the middle of this [piece]: it is in the window of the app, and in everything that scrolls. */
private fun LayoutCoordinates.isSeen(piece: Rect): Boolean {
    val app = findRootCoordinates()
    val middle = app.localPositionOf(this, piece.center)
    return middle in app.size.toSize().toRect() && middle in app.localBoundingBoxOf(this)
}

private fun LayoutCoordinates.onScreen(piece: Rect): Frame? {
    if (piece.isEmpty) return null
    val (left, top) = localToScreen(piece.topLeft)
    val (right, bottom) = localToScreen(piece.bottomRight)
    return Frame(left.toDouble(), top.toDouble(), (right - left).toDouble(), (bottom - top).toDouble())
}
