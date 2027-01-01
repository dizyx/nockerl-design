package com.dizyx.nockerl.design.components

import android.annotation.SuppressLint
import android.graphics.Rect
import android.view.MotionEvent
import android.view.View
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.focusTarget
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionOnScreen
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.round
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import com.dizyx.nockerl.design.tokens.NockerlSize
import com.dizyx.nockerl.design.tokens.NockerlSurface
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlSurfaceGradient

/**
 * Keeps a menu at what it belongs to, also when that moves while the menu is open. The keyboard of the phone goes away when
 * a menu opens, for example, and a button above it goes down then.
 */
@Stable
internal class MenuPlacing(
    private val view: View,
    private val density: Density,
    /** It belongs to a field, like the list of a select. So it stands closer to it, and grows out of the middle of the field. */
    private val isOfField: Boolean = false,
) : PopupPositionProvider {
    /** What the menu belongs to: its button, or something large that somebody has pressed. */
    var area: LayoutCoordinates? = null

    /** The keyboard of the phone, as high as it is right now, also while it goes. */
    var keyboard: WindowInsets? = null

    /** Whether it opens at the finger, and where that is, from the first corner of the [area]. */
    var isAtFinger = false
    var finger: Offset? = null

    /** The last thing that has touched its button was a key. */
    var isByKey = false

    /** So much is free at each edge of the room. */
    val edge = with(density) { EDGE.roundToPx() }

    /** The shadow below the menu is a part of its window, so that nothing cuts it off. */
    val shadow = with(density) { WINDOW_SHADOW.roundToPx() }
    private val reach = with(density) { REACH.roundToPx() }
    private val gaps =
        with(density) { MenuGaps((if (isOfField) SMALL_GAP else GAP).roundToPx(), edge, LEAST.roundToPx()) }

    /** The most that the menu can have where it is, or nothing as long as it has no place yet. */
    var high by mutableIntStateOf(0)
        private set
    var corner by mutableStateOf(TransformOrigin.Center)
        private set

    /** It stays on the side on which it has opened, until somebody turns the screen. */
    var isAbove: Boolean? = null
        private set
    private var wide = 0

    /** It opens anew. */
    fun forget() {
        isAbove = null
        high = 0
    }

    override fun calculatePosition(
        anchorBounds: IntRect,
        windowSize: IntSize,
        layoutDirection: LayoutDirection,
        popupContentSize: IntSize,
    ): IntOffset {
        // A window inside of another one is measured from the corner of the screen, and every other one from the corner of
        // the app. On the screen it is the same for all of them.
        val onScreen = area?.takeIf { it.isAttached }?.positionOnScreen()?.round()
        val room =
            if (onScreen == null) {
                IntRect(IntOffset.Zero, windowSize)
            } else {
                view.whatOneSees().translate(anchorBounds.topLeft - onScreen)
            }
        if (wide != room.width) isAbove = null
        wide = room.width
        val isMirrored = layoutDirection == LayoutDirection.Rtl
        val place =
            menuPlace(
                button = if (isAtFinger) fingerPlace(anchorBounds, finger, reach, room, isMirrored) else anchorBounds,
                menu = IntSize(popupContentSize.width, popupContentSize.height - shadow),
                room = room,
                gaps = gaps,
                isMirrored = isMirrored,
                stays = isAbove,
            )
        isAbove = place.isAbove
        high = place.high
        // Nothing here may read a state that it writes. Android would ask for the place again and again.
        corner =
            if (isOfField) {
                place.corner.copy(
                    pivotFractionX = middle(anchorBounds, place, popupContentSize),
                )
            } else {
                place.corner
            }
        return IntOffset(place.left, place.top)
    }

    /** Where the middle of the field is, from the left edge of its list, which is 0, to the right one, which is 1. */
    private fun middle(
        field: IntRect,
        list: MenuPlace,
        size: IntSize,
    ): Float = ((field.center.x - list.left).toFloat() / maxOf(size.width, 1)).coerceIn(0f, 1f)

    /**
     * What the bars of the system and the keyboard of the phone leave of the screen.
     *
     * Android leaves the keyboard out when an app makes room for it by itself (`adjustNothing`), and forgets it as soon as
     * it begins to go. The button still stands above it then, and a menu would open into the place where it is.
     */
    private fun View.whatOneSees(): IntRect {
        val seen = Rect().also { getWindowVisibleDisplayFrame(it) }
        val end = IntArray(2).also { rootView.getLocationOnScreen(it) }[1] + rootView.height
        val above = end - (keyboard?.getBottom(density) ?: 0)
        return IntRect(seen.left, seen.top, seen.right, minOf(seen.bottom, above))
    }

    private companion object {
        /** What stays free between a menu and its button, and at each edge of its room. */
        val GAP = 6.dp
        val EDGE = 8.dp

        /** The list of a field is as good as a part of it. */
        val SMALL_GAP = 4.dp

        /** A finger covers so much around the point that it touches. */
        val REACH = 24.dp

        /** With less than three entries beside its button, a menu would only be a slit. */
        val LEAST = 160.dp
    }
}

/**
 * The window that a menu lives in.
 *
 * @param shown how much of it is there, from 0 to 1.
 * @param onLeave somebody has touched something beside it, or gone back.
 * @param field for a list that belongs to a field: how wide that is, in pixels. The list is as wide at least.
 * @param entries what stands in it.
 */
@Composable
internal fun MenuWindow(
    items: List<NockerlMenuItem>,
    use: MenuUse,
    placing: MenuPlacing,
    shown: () -> Float,
    onLeave: () -> Unit,
    field: Int? = null,
    entries: @Composable () -> Unit = { MenuEntries(items, use) },
) {
    val state = use.state
    val leave by rememberUpdatedState(onLeave)
    // The popup keeps the first one for the gesture that goes back. So this one never changes.
    val goBack = remember(state) { { if (!state.goBack()) leave() } }
    // While it goes away, the app already has the keyboard again.
    Popup(placing, goBack, PopupProperties(focusable = use.isThere)) {
        HearsTouchesBeside { leave() }
        MenuPanel(items, use, placing, shown, field, goBack, entries)
        state.GoesWhereItShould()
        LaunchedEffect(state, use.isThere) { if (use.isThere) state.begin(items, placing.isByKey, use.first) }
    }
}

/** A touch beside the menu closes all of it at once. The popup itself would take it for the same thing as going back. */
@SuppressLint("ClickableViewAccessibility")
@Composable
private fun HearsTouchesBeside(onTouch: () -> Unit) {
    val window = LocalView.current.parent as? View ?: return
    val hears by rememberUpdatedState(onTouch)
    DisposableEffect(window) {
        window.setOnTouchListener { view, touch ->
            val isBeside = touch.x < 0 || touch.x >= view.width || touch.y < 0 || touch.y >= view.height
            val begins = touch.action == MotionEvent.ACTION_DOWN && isBeside
            (begins || touch.action == MotionEvent.ACTION_OUTSIDE).also { if (it) hears() }
        }
        onDispose { window.setOnTouchListener(null) }
    }
}

@Composable
private fun MenuPanel(
    items: List<NockerlMenuItem>,
    use: MenuUse,
    placing: MenuPlacing,
    shown: () -> Float,
    field: Int?,
    onBack: () -> Unit,
    entries: @Composable () -> Unit,
) {
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    val inputModes = LocalInputModeManager.current
    NockerlSurface(
        modifier =
            Modifier
                .inItsRoom(placing)
                .growsFrom(shown) { placing.corner }
                .asWideAsItsEntries(field)
                .focusRequester(use.state.focus)
                .onPreviewKeyEvent { event ->
                    if (event.key == Key.Escape) {
                        if (event.type == KeyEventType.KeyDown) onBack()
                        return@onPreviewKeyEvent true
                    }
                    val isOurs = use.state.hears(event, items, isMirrored, event.nativeKeyEvent.eventTime)
                    if (isOurs) inputModes.requestInputMode(InputMode.Keyboard)
                    isOurs
                }.focusTarget(),
        shape = NockerlPanelShape,
        gradient = nockerlSurfaceGradient(),
        elevation = NockerlElevation.Level3,
        border = LocalNockerlColors.current.cardHairline,
    ) {
        val inside = Modifier.verticalScroll(use.state.scroll).onPlaced { use.state.content = it }
        Column(modifier = inside.padding(Space.space1)) {
            entries()
        }
    }
}

/** As wide as the widest entry, up to a limit from which on words go on in a second line. */
@Composable
private fun Modifier.asWideAsItsEntries(field: Int?): Modifier {
    val least = if (field != null) with(LocalDensity.current) { field.toDp() } else NockerlSize.containerXs
    val most = (if (field != null) LIST_MOST else NockerlSize.containerMd).grownWith(FontSize.size14)
    return widthIn(least, maxOf(least, most)).width(IntrinsicSize.Max)
}

/** The list of a field gets no wider than that, or than the field. */
private val LIST_MOST = 360.dp

/**
 * Not higher than the menu can be there. When the list of an entry opens, the window has its new size at once, and the menu
 * grows in it: Android would otherwise give it another size with every picture.
 */
private fun Modifier.inItsRoom(placing: MenuPlacing): Modifier =
    layout { menu, window ->
        val high = if (placing.high > 0) minOf(placing.high + placing.shadow, window.maxHeight) else window.maxHeight
        val wide = maxOf(window.maxWidth - 2 * placing.edge, 0)
        val panel = menu.measure(window.copy(minWidth = 0, maxWidth = wide, minHeight = 0, maxHeight = high))
        val later = menu.maxIntrinsicHeight(panel.width).coerceIn(panel.height, maxOf(panel.height, high))
        layout(panel.width, later) { panel.place(0, if (placing.isAbove == true) later - panel.height else 0) }
    }
