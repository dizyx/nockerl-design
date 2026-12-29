package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionOnScreen
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.role
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.view.WindowCompat
import com.dizyx.nockerl.design.tokens.NockerlDarkColors
import kotlinx.coroutines.flow.first
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sign

/**
 * **One photo as large as the screen.** It grows out of its place in the app and goes back into it, and lies above
 * everything meanwhile. A swipe leads to the next one, two fingers or a double tap go closer, and pulling it down closes
 * it, as "Back" and the cross do. After three seconds without a touch its buttons fade.
 *
 * [NockerlPhotos] opens it by itself. This is for a photo somewhere else. It is dark in both themes, because a photo
 * looks best like that.
 *
 * @param photos all that somebody can go to from here.
 * @param shown the `id` of the one that is shown, or `null` while it is closed.
 * @param onShow called with the `id` of the next one, when somebody goes on.
 * @param onDismiss called when somebody closes it.
 * @param places where the photos stand in the app. Without them, a photo only comes and goes in the middle.
 */
@Composable
fun NockerlPhotoViewer(
    photos: List<NockerlPhoto>,
    shown: String?,
    onShow: (String) -> Unit,
    onDismiss: () -> Unit,
    places: NockerlPhotoPlaces? = null,
) {
    // It is still there while it goes back to its place.
    var there by remember { mutableStateOf(shown) }
    if (shown != null) there = shown
    val at = photos.indexOfFirst { it.id == there }
    if (at < 0) {
        // The app has taken away what somebody was looking at. So it is closed, also when the photo comes back later.
        if (there != null) {
            LaunchedEffect(there) {
                there = null
                onDismiss()
            }
        }
        return
    }
    Dialog(onDismissRequest = onDismiss, properties = WholeScreen) {
        QuietWindow()
        // Photos stand from left to right everywhere, and so do the arrows.
        CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
            PhotoStage(photos, at, isOpen = shown != null, places, onShow, onDismiss) {
                val last = there
                there = null
                if (last != null) places?.focusOn(last)
            }
        }
    }
}

private val WholeScreen = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)

/** Nothing of the window itself moves or dims the app, and the signs in its bars are light. */
@Composable
private fun QuietWindow() {
    val view = LocalView.current
    val window = (view.parent as? DialogWindowProvider)?.window ?: return
    SideEffect {
        window.setDimAmount(0f)
        window.setWindowAnimations(0)
        WindowCompat.getInsetsController(window, view).run {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
    }
}

/** @param onBack called when the photo is back in its place. */
@Composable
private fun PhotoStage(
    photos: List<NockerlPhoto>,
    at: Int,
    isOpen: Boolean,
    places: NockerlPhotoPlaces?,
    onShow: (String) -> Unit,
    onDismiss: () -> Unit,
    onBack: () -> Unit,
) {
    // After the phone was turned or unfolded, it is large at once.
    var wasThere by rememberSaveable { mutableStateOf(false) }
    val look = remember { PhotoLook(isLarge = wasThere) }
    val hand = remember { PhotoHand(look) }
    val shown = photos[at]
    val go = { way: Int -> photos.getOrNull(at + way)?.let { onShow(it.id) } }
    val pixels = LocalDensity.current.density.toDouble()
    val before = remember { mutableStateOf(at to shown.id) }
    SideEffect {
        wasThere = true
        places?.empty = shown.id
        val (was, id) = before.value
        // Another one: it stands where the next one stood, and comes from there.
        if (id != shown.id) look.comesFrom(sign((at - was).toDouble()) * (hand.room.width + BESIDE_ANOTHER * pixels))
        before.value = at to shown.id
        hand.hasOther = { way -> at + way in photos.indices }
        hand.onGo = { way -> go(way) }
        hand.onDismiss = onDismiss
    }
    val back by rememberUpdatedState(onBack)
    LaunchedEffect(look) { look.live { back() } }
    LaunchedEffect(isOpen) { if (!isOpen || look.part < 1) look.settle(isOpen) }
    LaunchedEffect(shown.id) {
        snapshotFlow { look.frame.let { look.part } }.first { it > 0.999 }
        places?.onCovered?.invoke(shown.id)
    }
    DisposableEffect(places) { onDispose { places?.empty = null } }

    val quiet = rememberQuiet()
    Box(
        modifier =
            Modifier
                .fillMaxSize()
                .wakes(quiet)
                .onPreviewKeyEvent {
                    quiet.wake()
                    val does =
                        when (it.key) {
                            Key.DirectionRight -> ({ go(1) })
                            Key.DirectionLeft -> ({ go(-1) })
                            Key.Escape -> onDismiss
                            else -> null
                        }
                    if (isOpen && it.type == KeyEventType.KeyDown) does?.invoke()
                    does != null
                },
    ) {
        Box(
            Modifier
                .fillMaxSize()
                .graphicsLayer {
                    look.frame
                    alpha = (softly(look.part, 0.0, 0.75) * (1 - look.pulled(hand.room))).toFloat()
                }.background(NearlyBlack),
        )
        LargePhotos(photos, at, isOpen, look, hand, places)
        PhotoTools(
            at = at,
            of = photos.size,
            isQuiet = quiet.isQuiet,
            isLive = isOpen,
            onGo = { go(it) },
            onClose = onDismiss,
            modifier =
                Modifier.graphicsLayer {
                    look.frame
                    val pulled = min(1.0, 4 * look.pulled(hand.room))
                    alpha = (softly(look.part, 0.8, 1.0) * (1 - pulled)).toFloat()
                },
        )
    }
}

/** The photo that is shown, and the ones beside it. */
@Composable
private fun LargePhotos(
    photos: List<NockerlPhoto>,
    at: Int,
    isOpen: Boolean,
    look: PhotoLook,
    hand: PhotoHand,
    places: NockerlPhotoPlaces?,
) {
    val near = (at - 1..at + 1).filter { it in photos.indices }
    val origin = remember { arrayOf(Offset.Zero) }
    val said = photos[at].said("${at + 1} of ${photos.size}".takeIf { photos.size > 1 })
    Layout(
        content = { for (i in near) key(photos[i].id) { LargePhoto(photos[i], isAlone = photos.size == 1) } },
        modifier =
            Modifier
                .fillMaxSize()
                .onGloballyPositioned { origin[0] = it.positionOnScreen() }
                .clearAndSetSemantics {
                    contentDescription = said
                    role = Role.Image
                    liveRegion = LiveRegionMode.Polite
                }.pointerInput(hand, isOpen) { if (isOpen) with(hand) { feels() } },
    ) { measurables, constraints ->
        val room = Extent(constraints.maxWidth.toDouble(), constraints.maxHeight.toDouble())
        val sizes = near.map { photos[it].size.run { Extent(width * density, height * density) } }
        hand.room = room
        hand.pixels = photos[at].size
        hand.photo = fitted(sizes[near.indexOf(at)], room).run { Extent(width, height) }
        val pictures =
            measurables.mapIndexed { i, one ->
                val (wide, high) = detail(photos[near[i]].size, fitted(sizes[i], room))
                one.measure(Constraints.fixed(wide, high))
            }
        layout(constraints.maxWidth, constraints.maxHeight) {
            pictures.forEachIndexed { i, picture ->
                val offset = near[i] - at
                picture.placeWithLayer(0, 0) {
                    look.frame
                    val place = if (offset == 0) places?.seen(photos[at].id)?.from(origin[0]) else null
                    val (piece, whole) = look.frames(sizes[i], place, offset, room, BESIDE_ANOTHER * density.toDouble())
                    val part = if (place == null) 1.0 else look.part
                    cutTo(
                        piece,
                        whole,
                        IntSize(picture.width, picture.height),
                        PHOTO_CORNER.toPx() * max(0.0, 1 - part),
                    )
                    if (offset == 0 && place == null) alpha = softly(look.part, 0.0, 0.6).toFloat()
                }
            }
        }
    }
}

/**
 * How large a picture is asked to be. It is not measured again while it moves, so this has to be enough also for somebody
 * who goes closer: as many pixels as the photo has, but at most twice as many as the screen shows.
 */
private fun detail(
    size: Extent,
    large: Frame,
): IntSize {
    val most = min(2.0, MOST_PIXELS / max(large.width, large.height))
    val part = max(1.0, min(size.width / large.width, most))
    return IntSize(
        (large.width * part).roundToInt().coerceAtLeast(1),
        (large.height * part).roundToInt().coerceAtLeast(1),
    )
}

/** Puts a picture of this [size] where [whole] is, and shows only the [piece] of it. */
private fun GraphicsLayerScope.cutTo(
    piece: Frame,
    whole: Frame,
    size: IntSize,
    round: Double,
) {
    val scale = whole.width / size.width
    transformOrigin = TransformOrigin(0f, 0f)
    scaleX = scale.toFloat()
    scaleY = (whole.height / size.height).toFloat()
    translationX = whole.x.toFloat()
    translationY = whole.y.toFloat()
    clip = true
    shape =
        Cut(
            RoundRect(
                left = ((piece.x - whole.x) / scale).toFloat(),
                top = ((piece.y - whole.y) / scale).toFloat(),
                right = ((piece.x + piece.width - whole.x) / scale).toFloat(),
                bottom = ((piece.y + piece.height - whole.y) / scale).toFloat(),
                cornerRadius = CornerRadius((minOf(round, piece.width / 2, piece.height / 2) / scale).toFloat()),
            ),
        )
}

private class Cut(
    private val area: RoundRect,
) : Shape {
    override fun createOutline(
        size: Size,
        layoutDirection: LayoutDirection,
        density: Density,
    ): Outline = Outline.Rounded(area)
}

/**
 * The picture twice: the large one, and behind it the small one from its place in the app. A picture that has to be
 * loaded is there at once like that, and gets sharp when the large one has arrived.
 */
@Composable
private fun LargePhoto(
    photo: NockerlPhoto,
    isAlone: Boolean,
) = Layout(contents = listOf({ photo.content() }, { photo.content() })) { (small, large), constraints ->
    val (wide, high) = constraints.maxWidth to constraints.maxHeight
    val room = photo.room(isAlone)
    val (width, height) =
        room.photo.width.dp
            .roundToPx() to
            room.photo.height.dp
                .roundToPx()
    val behind = small.map { it.measure(Constraints.fixed(max(1, width), max(1, height))) }
    val above = large.map { it.measure(Constraints.fixed(wide, high)) }
    layout(wide, high) {
        for (picture in behind) {
            picture.placeWithLayer(0, 0) {
                transformOrigin = TransformOrigin(0f, 0f)
                scaleX = wide / picture.width.toFloat()
                scaleY = high / picture.height.toFloat()
            }
        }
        for (picture in above) picture.place(0, 0)
    }
}

/** On the screen it is measured from there. The window of the viewer may begin somewhere else. */
private fun SeenPhoto.from(origin: Offset): SeenPhoto {
    fun Frame.moved() = copy(x = x - origin.x, y = y - origin.y)
    return SeenPhoto(piece.moved(), whole?.moved())
}

private val NearlyBlack = lerp(NockerlDarkColors.coreBlack, NockerlDarkColors.chromeSurface, 0.25f)

/** Free between two photos while one takes the place of the other, in dp. */
private const val BESIDE_ANOTHER = 20.0

/** Nothing is drawn larger than that, because not every phone could. */
private const val MOST_PIXELS = 4096.0
