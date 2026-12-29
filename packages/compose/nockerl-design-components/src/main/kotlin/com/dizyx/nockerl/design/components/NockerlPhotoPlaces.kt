package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequesterModifierNode
import androidx.compose.ui.focus.requestFocus
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.layout.positionOnScreen
import androidx.compose.ui.node.DrawModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.requireDensity
import androidx.compose.ui.node.requireLayoutCoordinates
import androidx.compose.ui.node.requireLayoutDirection
import androidx.compose.ui.platform.InspectorInfo
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection

/**
 * **Where photos stand in an app,** so that a [NockerlPhotoViewer] lets each one grow out of its place and go back into
 * it. Meanwhile, the place is empty.
 *
 * [NockerlPhotos] has them by itself. For a photo somewhere else, put [nockerlPhotoPlace] on it, and give the viewer the
 * same places.
 */
@Stable
class NockerlPhotoPlaces internal constructor() {
    private val all = mutableMapOf<String, PhotoPlaceNode>()

    /** The one that is as large as the screen right now. */
    internal var empty by mutableStateOf<String?>(null)

    /** Called when nobody sees the places behind a large photo any more. */
    internal var onCovered: (String) -> Unit = {}

    internal fun add(place: PhotoPlaceNode) {
        all[place.id] = place
    }

    internal fun remove(place: PhotoPlaceNode) {
        if (all[place.id] === place) all.remove(place.id)
    }

    /** Where a photo is seen on the screen, in pixels. */
    internal fun seen(id: String): SeenPhoto? = all[id]?.seen()

    /** The keyboard goes on from there. With a finger, nothing has the focus. */
    internal fun focusOn(id: String) {
        all[id]?.requestFocus()
    }
}

/** Remembers the places of photos, for a [NockerlPhotoViewer]. */
@Composable
fun rememberNockerlPhotoPlaces(): NockerlPhotoPlaces = remember { NockerlPhotoPlaces() }

/**
 * Says that a photo stands here, so that it grows out of this place in a [NockerlPhotoViewer]. It comes before anything
 * that belongs to the look of the place, like an edge.
 *
 * @param places the ones that the viewer gets, too.
 * @param id the one of the photo.
 */
fun Modifier.nockerlPhotoPlace(
    places: NockerlPhotoPlaces,
    id: String,
): Modifier = photoPlace(places, id, room = null, piece = null)

/**
 * @param room how large the photo is in its place. Without it, it fills all of it.
 * @param piece what one sees of the place, in pixels from its start. Without it, all of it.
 */
internal fun Modifier.photoPlace(
    places: NockerlPhotoPlaces,
    id: String,
    room: PhotoRoom?,
    piece: (Density.() -> Pair<Float, Float>)?,
): Modifier = this then PhotoPlaceElement(places, id, room, piece)

/**
 * A photo in its place on the screen, in pixels.
 *
 * @param piece what one sees of it.
 * @param whole where all of it is, or `null` when it fills the place and may be cut off for that.
 */
internal class SeenPhoto(
    val piece: Frame,
    val whole: Frame?,
)

private data class PhotoPlaceElement(
    private val places: NockerlPhotoPlaces,
    private val id: String,
    private val room: PhotoRoom?,
    private val piece: (Density.() -> Pair<Float, Float>)?,
) : ModifierNodeElement<PhotoPlaceNode>() {
    override fun create() = PhotoPlaceNode(places, id, room, piece)

    override fun update(node: PhotoPlaceNode) = node.update(places, id, room, piece)

    override fun InspectorInfo.inspectableProperties() {
        name = "nockerlPhotoPlace"
        properties["id"] = id
    }
}

internal class PhotoPlaceNode(
    private var places: NockerlPhotoPlaces,
    var id: String,
    private var room: PhotoRoom?,
    private var piece: (Density.() -> Pair<Float, Float>)?,
) : Modifier.Node(),
    DrawModifierNode,
    FocusRequesterModifierNode {
    override fun onAttach() = places.add(this)

    override fun onDetach() = places.remove(this)

    fun update(
        places: NockerlPhotoPlaces,
        id: String,
        room: PhotoRoom?,
        piece: (Density.() -> Pair<Float, Float>)?,
    ) {
        this.places.remove(this)
        this.places = places
        this.id = id
        this.room = room
        this.piece = piece
        places.add(this)
    }

    override fun ContentDrawScope.draw() {
        if (places.empty != id) drawContent()
    }

    fun seen(): SeenPhoto? {
        if (!isAttached) return null
        val place = requireLayoutCoordinates()
        val (wide, high) = place.size.width.toDouble() to place.size.height.toDouble()
        if (!place.isAttached || wide == 0.0) return null
        val (x, y) = place.positionOnScreen().run { x.toDouble() to y.toDouble() }
        val (start, end) =
            piece?.invoke(requireDensity())?.run { first.toDouble() to second.toDouble() }
                ?: (0.0 to wide)
        val left = if (requireLayoutDirection() == LayoutDirection.Ltr) start else wide - end
        val seen = Frame(x + left, y, end - start, high)
        val whole =
            room?.let {
                val (width, height) = wide * it.photo.width / it.width to high * it.photo.height / it.height
                Frame(x + (wide - width) / 2, y + (high - height) / 2, width, height)
            }
        return SeenPhoto(seen, whole)
    }
}
