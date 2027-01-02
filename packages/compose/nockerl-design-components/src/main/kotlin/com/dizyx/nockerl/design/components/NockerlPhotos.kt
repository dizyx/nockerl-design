package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LocalPinnableContainer
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.constrainHeight
import androidx.compose.ui.unit.constrainWidth
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * **The photos of a message,** beside each other and all of them equally high. Each one keeps its shape, and none is cut
 * off. What has no room becomes a thin edge at the side, like in a stack of cards: at the start what has gone by, at the
 * end what is still to come. So one always sees how many there are, and a number says it, too.
 *
 * A swipe moves them, and comes to rest with a whole photo at the start. A tap makes a photo as large as the screen. It
 * grows out of its place and goes back into it. One photo alone may be larger, and does not move.
 *
 * One that has not loaded keeps its place, and a tap on it tries it again. While that one is on its way, a gray shape
 * stands there, and nothing around it moves.
 *
 * It belongs into the `media` of a [NockerlMessage].
 *
 * @param photos from the first to the last.
 * @param modifier outer modifier.
 * @param onOpen called with the `id` of a photo when somebody taps on it. Without it, the photo opens by itself.
 * @param onRetry called with the `id` of a photo that [hasFailed][NockerlPhoto.hasFailed], when somebody wants to try it
 *   again. Without it, its place only says that it has not loaded.
 */
@Composable
fun NockerlPhotos(
    photos: List<NockerlPhoto>,
    modifier: Modifier = Modifier,
    onOpen: ((String) -> Unit)? = null,
    onRetry: ((String) -> Unit)? = null,
) {
    if (photos.isEmpty()) return
    var large by rememberSaveable { mutableStateOf<String?>(null) }
    StaysInItsList(isNeeded = large != null)
    val places = rememberNockerlPhotoPlaces()
    val open = onOpen ?: { id -> large = id }
    val taps = remember(open, onRetry) { PhotoTaps(open, onRetry) }
    if (photos.size == 1) {
        PhotoAlone(photos.single(), places, taps, modifier)
    } else {
        PhotoStrip(photos, places, taps, modifier)
    }
    NockerlPhotoViewer(
        photos = photos.filter { !it.isGone && !it.isNotLoaded },
        shown = large,
        onShow = { large = it },
        onDismiss = { large = null },
        places = places,
    )
}

/**
 * A list throws away what has been scrolled out of it. In a chat that happens by itself when a new message comes. As long
 * as a photo is large, its message has to stay.
 */
@Composable
internal fun StaysInItsList(isNeeded: Boolean) {
    val list = LocalPinnableContainer.current
    DisposableEffect(list, isNeeded) {
        val held = if (isNeeded) list?.pin() else null
        onDispose { held?.release() }
    }
}

/** What a tap on the place of a photo does. */
@Immutable
internal class PhotoTaps(
    private val onOpen: (String) -> Unit,
    private val onRetry: ((String) -> Unit)?,
) {
    /** `null` when there is nothing that a tap could do. */
    fun on(photo: NockerlPhoto): ((String) -> Unit)? =
        when {
            photo.isGone -> null
            photo.isNotLoaded -> onRetry
            else -> onOpen
        }
}

/**
 * How large the place of a photo is. One that is no longer stored has room for the words that say it. One that can still
 * arrive has the place that it has then.
 */
internal fun NockerlPhoto.room(isAlone: Boolean): PhotoRoom =
    if (isGone) PhotoRoom(GONE_WIDE, PHOTO_HIGH, Extent(GONE_WIDE, PHOTO_HIGH)) else roomFor(size, isAlone)

/** One alone. It gets smaller in a very narrow message, and keeps its shape. */
@Composable
private fun PhotoAlone(
    photo: NockerlPhoto,
    places: NockerlPhotoPlaces,
    taps: PhotoTaps,
    modifier: Modifier,
) {
    val room = photo.room(isAlone = true)
    Layout(
        content = { PhotoInPlace(photo, room, said = photo.said(), places, taps, Modifier.clip(PhotoCorners)) },
        modifier = modifier,
        measurePolicy = remember(room) { KeepsItsShape(room) },
    )
}

private class KeepsItsShape(
    private val room: PhotoRoom,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val wide = minOf(room.width.dp.roundToPx(), constraints.maxWidth)
        val photo = measurables.single().measure(Constraints.fixed(wide, high(wide)))
        val (width, height) = constraints.constrainWidth(photo.width) to constraints.constrainHeight(photo.height)
        return layout(width, height) { photo.placeRelative(0, 0) }
    }

    private fun Density.high(wide: Int): Int =
        if (wide < room.width.dp.roundToPx()) {
            (wide * room.height / room.width).roundToInt()
        } else {
            room.height.dp.roundToPx()
        }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = room.width.dp.roundToPx()

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = room.width.dp.roundToPx()

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = high(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = high(width)
}

/** What a screen reader says for a photo. */
internal fun NockerlPhoto.said(place: String? = null): String =
    listOfNotNull(
        contentDescription,
        "no longer stored".takeIf { isGone },
        "not loaded".takeIf { isNotLoaded },
        place,
    ).joinToString()

/**
 * A photo in its place, and all of that is one button. While it is as large as the screen, its place is empty.
 *
 * @param piece what one sees of the place, in pixels from its start. Without it, all of it.
 */
@Composable
internal fun PhotoInPlace(
    photo: NockerlPhoto,
    room: PhotoRoom,
    said: String,
    places: NockerlPhotoPlaces,
    taps: PhotoTaps,
    modifier: Modifier = Modifier,
    piece: (Density.() -> Pair<Float, Float>)? = null,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val onTap = taps.on(photo)
    var isTriedAgain by remember(photo.id) { mutableStateOf(false) }
    val ground = colors.onCard.copy(alpha = 0.05f)
    Box(
        modifier =
            modifier
                .photoPlace(places, photo.id, room, piece)
                .semantics {
                    contentDescription = said
                    // Whoever has tried it again and does not see it hears that it has not worked.
                    if (isTriedAgain && photo.isNotLoaded) liveRegion = LiveRegionMode.Polite
                }.clickable(
                    interactionSource = touches,
                    indication = null,
                    enabled = onTap != null,
                    onClickLabel = if (photo.isNotLoaded) "Try again" else "Make it large",
                    role = Role.Button,
                ) {
                    isTriedAgain = photo.isNotLoaded
                    onTap?.invoke(photo.id)
                }.photoEdge(touches, piece)
                .background(ground)
                .clearAndSetSemantics {},
        contentAlignment = Alignment.Center,
    ) {
        if (photo.isGone) {
            PhotoIsGone()
        } else if (photo.isNotLoaded) {
            PhotoHasNotLoaded(canRetry = onTap != null)
        } else {
            FillsItsPlace(room) { photo.content() }
            if (photo.isLoading) Spacer(Modifier.fillMaxSize().pulsing())
        }
    }
}

/** The picture in the middle of its place. A very wide one and a very narrow one do not fill all of it. */
@Composable
private fun FillsItsPlace(
    room: PhotoRoom,
    content: @Composable () -> Unit,
) = Layout(content = content, modifier = Modifier.fillMaxSize()) { measurables, constraints ->
    val (wide, high) = constraints.maxWidth to constraints.maxHeight
    val photo =
        Constraints.fixed(
            (wide * room.photo.width / room.width).roundToInt(),
            (high * room.photo.height / room.height).roundToInt(),
        )
    val pictures = measurables.map { it.measure(photo) }
    layout(wide, high) {
        for (picture in pictures) picture.placeRelative((wide - picture.width) / 2, (high - picture.height) / 2)
    }
}

/** A thin light edge, so that a dark photo is seen on a dark ground. For the keyboard, it is thicker and cyan. */
@Composable
private fun Modifier.photoEdge(
    touches: InteractionSource,
    piece: (Density.() -> Pair<Float, Float>)?,
): Modifier {
    val colors = LocalNockerlColors.current
    val isReached by touches.collectIsFocusedAsState()
    val (color, wide) = if (isReached) colors.accentPrimary to 2.dp else colors.onCard.copy(alpha = 0.22f) to EDGE
    return drawWithContent {
        drawContent()
        val (from, to) = (piece?.invoke(this) ?: (0f to size.width)).let { mirrored(it) }
        val thick = wide.toPx()
        val round = minOf(PHOTO_CORNER.toPx(), (to - from) / 2, size.height / 2)
        drawRoundRect(
            color = color,
            topLeft = Offset(from + thick / 2, thick / 2),
            size = Size(max(0f, to - from - thick), size.height - thick),
            cornerRadius = CornerRadius(max(0f, round - thick / 2)),
            style = Stroke(thick),
        )
    }
}

private fun DrawScope.mirrored(piece: Pair<Float, Float>): Pair<Float, Float> =
    if (layoutDirection == LayoutDirection.Ltr) {
        piece
    } else {
        size.width - piece.second to size.width - piece.first
    }

/** The corners of a photo in its place. */
internal val PHOTO_CORNER = 10.dp
private val PhotoCorners = RoundedCornerShape(PHOTO_CORNER)

/** How wide the place of a photo is that is no longer stored. */
private const val GONE_WIDE = 120.0
