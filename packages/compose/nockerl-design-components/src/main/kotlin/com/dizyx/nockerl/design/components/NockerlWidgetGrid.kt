package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.LayoutDirection

/** How much of a [NockerlWidgetGrid] a card takes. Where only one stands beside each other, none is wider than that. */
enum class NockerlWidgetShape {
    SQUARE,

    /** As high as two squares, with what is between them. */
    TALL,

    /** As wide as two squares. */
    WIDE,

    /** As high and as wide as two of them. */
    LARGE,
}

/**
 * One card of a [NockerlWidgetGrid].
 *
 * @property id what it is, different from all others.
 * @property name what it is called, such as "Errors".
 * @property shape how much of the page it takes.
 * @property grows what it becomes with a tap, because it has more to say. It is as wide and as high then as one of both
 *   shapes, so a tall one that grows [wide][NockerlWidgetShape.WIDE] is large. Without it, nobody can make it larger.
 */
@Immutable
data class NockerlWidgetGridItem(
    val id: String,
    val name: String,
    val shape: NockerlWidgetShape = NockerlWidgetShape.SQUARE,
    val grows: NockerlWidgetShape? = null,
)

/**
 * A page with many small cards: squares, tall ones that are as high as two of them, wide ones that are as wide as two, and
 * large ones that are both. As many stand beside each other as have room, and on a phone these are always two. Each one goes
 * to the first place where it fits, so there are no holes between them.
 *
 * **One that has more to say grows with a tap,** and a tap on its head makes it small again. It stays in its row, whoever is
 * in its way goes behind it, and the page scrolls along until all of it can be seen.
 *
 * **Holding a card lifts it** so a finger can take it to another place, while the others make room and the page scrolls at
 * its upper and lower edges. Holding without moving opens its menu (and so does the right button, the menu key, or Shift
 * with F10). With the keyboard, "Move" in that menu lifts the card so the arrows move it from place to place.
 *
 * What a filter takes away fades, and the others glide to their new places. A card that is gone is only a picture until
 * then. So an app can forget all about it at once.
 *
 * The page is as high as its cards and does not scroll by itself. It belongs into something that does. Only the cards near
 * the window exist, so sixty cost no more than the ones that somebody sees.
 *
 * ```
 * NockerlWidgetGrid(
 *     widgets = listOf(
 *         NockerlWidgetGridItem("errors", "Errors", grows = NockerlWidgetShape.LARGE),
 *         NockerlWidgetGridItem("log", "Log", NockerlWidgetShape.TALL),
 *     ),
 *     onOrder = { ids -> saveOrder(ids) },
 *     onRemove = { id -> removeWidget(id) },
 *     onAdd = { showsMore = true },
 * ) { id, _ -> NockerlWidget(title = names.getValue(id), body = bodies[id], largeBody = largeBodies[id].orEmpty()) }
 * ```
 *
 * @param widgets all of them, in their order, also those that a filter hides.
 * @param modifier for the page with the cards. It is as wide as its place.
 * @param shown the [id][NockerlWidgetGridItem.id]s that a filter lets through. Without it, all of them are there.
 * @param large the ids of those that somebody has made larger. Without it, the page keeps that by itself.
 * @param onLarge called with the ids of all that are large, after somebody has made one larger or small again. An app that
 *   keeps them has the same page the next time.
 * @param onOrder called with the ids of all widgets in their new order, including those hidden by [shown]. Without it,
 *   cards cannot be dragged or moved.
 * @param onRemove called with "Take away" in a card's menu or TalkBack actions. The grid asks nothing first so the app can
 *   show a toast with Undo. Without it, cards cannot be taken away.
 * @param onAdd shows the last place, with a plus, and is called with a tap on it.
 * @param contentDescription what a screen reader calls all of them.
 * @param widget draws one, by its `id`, and with whether it is large now. Most of them are a [NockerlWidget]. It gets the
 *   size of its card.
 */
@Composable
fun NockerlWidgetGrid(
    widgets: List<NockerlWidgetGridItem>,
    modifier: Modifier = Modifier,
    shown: Collection<String>? = null,
    large: Collection<String>? = null,
    onLarge: ((ids: List<String>) -> Unit)? = null,
    onOrder: ((ids: List<String>) -> Unit)? = null,
    onRemove: ((id: String) -> Unit)? = null,
    onAdd: (() -> Unit)? = null,
    contentDescription: String = "Widgets",
    widget: @Composable (id: String, isLarge: Boolean) -> Unit,
) {
    var kept by rememberSaveable { mutableStateOf(emptyList<String>()) }
    val larger = large ?: kept
    val hasPlus = onAdd != null
    val allIds = remember(widgets) { widgets.associateBy { it.id }.keys.toList() }
    val cells = remember(widgets, shown, larger, hasPlus) { cellsOf(widgets, shown, larger, hasPlus) }
    // Seven lines have room in a square, also with large letters.
    val least =
        with(LocalDensity.current) {
            LINES *
                MaterialTheme.typography.bodyMedium
                    .lineInDp()
                    .toPx()
        }
    val window = LocalWindowInfo.current.containerSize
    val density = LocalDensity.current.density
    val isMirrored = LocalLayoutDirection.current == LayoutDirection.Rtl
    val haptics = LocalHapticFeedback.current
    val motion = remember { WidgetGridMotion(GridSize(window.width, least, density), window.height) }
    val hold = remember(motion) { WidgetGridHold(motion) }
    val keys = remember(motion, hold) { WidgetGridKeys(motion, hold) }
    val placing = rememberMenuPlacing()
    var menuOpen by remember { mutableStateOf(false) }
    var menu by remember { mutableStateOf<WidgetMenuOpen?>(null) }
    var menuActivated by remember { mutableStateOf(false) }

    motion.scroll.over = LocalLiesOverPage.current
    LaunchedEffect(motion) {
        motion.reducedMotion = (coroutineContext[MotionDurationScale]?.scaleFactor ?: 1f) == 0f
        motion.live()
    }

    val changes by rememberUpdatedState { id: String ->
        if (hold.isHolding || keys.isMoving()) return@rememberUpdatedState
        val isLarge = id !in larger
        val next = if (isLarge) larger.toList() + id else larger.filter { it != id }
        motion.taps(id, isLarge)
        if (large == null) kept = next
        onLarge?.invoke(next)
    }

    fun openMenu(
        id: String,
        at: Offset,
        byKey: Boolean,
    ) {
        val cell = motion.shownCells().find { it.id == id } ?: return
        val items = widgetMenuItems(cell, byKey, onOrder != null, onRemove != null)
        if (items.isEmpty()) return
        placing.isAtFinger = true
        placing.finger = at
        placing.isByKey = byKey
        motion.menuCardId = id
        menuActivated = false
        menu = WidgetMenuOpen(id, items, byKey)
        menuOpen = true
    }

    hold.allIds = allIds
    hold.onOrder = onOrder
    hold.onOpenMenu = ::openMenu
    hold.hasMenu = { id, byKey ->
        motion.shownCells().find { it.id == id }?.let {
            widgetMenuItems(it, byKey, onOrder != null, onRemove != null).isNotEmpty()
        } == true
    }
    hold.isKeyMoving = keys::isMoving
    hold.onKeyClick = keys::clickToPlace
    hold.onFeel = haptics::performHapticFeedback
    hold.windowHeight = window.height
    keys.onToggleSize = { changes(it) }
    keys.onRemove = onRemove

    motion.show(cells)
    SideEffect {
        hold.again()
        keys.again()
        val open = menu
        if (menuOpen && open != null && motion.shownCells().none { it.id == open.id }) {
            menuOpen = false
            motion.menuCardId = null
        }
    }
    LaunchedEffect(menuOpen) {
        if (!menuOpen) {
            val was = menu
            motion.menuCardId = null
            if (!menuActivated && was != null && was.byKey) {
                motion.cardById(was.id)?.requestFocus()
            }
            menuActivated = false
        }
    }
    LaunchedEffect(cells, menuOpen) {
        if (!menuOpen) keys.focusAfterRemove()
    }
    LaunchedEffect(keys.focusAfterEnd) { keys.consumeFocusAfterEnd() }

    val isOnPhone = motion.isOnPhone
    val page =
        remember(motion.changes, motion.near, motion.isMoving, motion.reached, isOnPhone, least) {
            WidgetGridLayout(motion, motion.made(), isOnPhone, least)
        }
    val saved = rememberSaveableStateHolder()
    val gridActions = remember(keys) { { id: String -> keys.talkBackActionsFor(id) } }
    val changeCard = remember { { id: String -> changes(id) } }

    WidgetHandlesBack(motion, keys, hold)

    NockerlMenu(
        expanded = menuOpen,
        onDismissRequest = { menuOpen = false },
        items = menu?.items.orEmpty(),
        onActivate = { item ->
            val was = menu ?: return@NockerlMenu
            menuActivated = true
            menuOpen = false
            motion.menuCardId = null
            when (item.id) {
                WIDGET_MENU_MOVE -> keys.start(was.id)
                WIDGET_MENU_SIZE -> {
                    changes(was.id)
                    if (was.byKey) motion.cardById(was.id)?.requestFocus()
                }
                WIDGET_MENU_REMOVE -> {
                    keys.noteRemoving(was.id)
                    onRemove?.invoke(was.id)
                }
            }
        },
        placing = placing,
        modifier = modifier,
        tracksTouch = false,
    ) {
        CompositionLocalProvider(LocalWidgetIsOnPhone provides isOnPhone) {
            Layout(
                content = {
                    for (card in page.cards) {
                        key(card.id) {
                            val isLarge = card.isLarge
                            val place =
                                remember(card, isLarge) {
                                    WidgetPlace(
                                        card = card,
                                        motion = motion,
                                        isLarge = isLarge,
                                        changes = { changeCard(card.id) },
                                        actions = { gridActions(card.id) },
                                    )
                                }
                            WidgetGridCell(
                                motion = motion,
                                keys = keys,
                                card = card,
                                place = place,
                                isGone = card.isGone,
                                isMirrored = isMirrored,
                                saved = saved,
                                onAdd = onAdd,
                                widget = widget,
                            )
                        }
                    }
                    SaysPlace(motion.announcement)
                    Spacer(motion.scroll.ofColumn)
                },
                modifier =
                    Modifier
                        .then(motion.scroll.ofGrid)
                        .pointerInput(hold, isMirrored) { with(hold) { listen(isMirrored) } }
                        .onPreviewKeyEvent { event ->
                            if (event.key == Key.Escape && (hold.isHolding || keys.isMoving())) {
                                if (event.type == KeyEventType.KeyDown) {
                                    if (hold.isHolding) hold.cancel() else keys.end(isKept = false)
                                }
                                true
                            } else {
                                false
                            }
                        }.onKeyEvent { event ->
                            if (!event.isMenuKey() || hold.isHolding || keys.isMoving()) return@onKeyEvent false
                            val id = motion.reached?.takeIf { it != PLUS } ?: return@onKeyEvent false
                            if (event.type != KeyEventType.KeyDown || event.nativeKeyEvent.repeatCount != 0) {
                                return@onKeyEvent true
                            }
                            val card = motion.cardById(id) ?: return@onKeyEvent false
                            val corner = card.cornerNow()
                            val half = card.sizeNow().width / 2f
                            val anchorX = if (isMirrored) motion.size.wide - corner.x - half else corner.x + half
                            openMenu(id, Offset(anchorX, corner.y), byKey = true)
                            true
                        }.onGloballyPositioned { motion.see(above = -it.positionInWindow().y, window.height) }
                        .semantics {
                            isTraversalGroup = true
                            this.contentDescription = contentDescription
                            collectionInfo = CollectionInfo(rowCount = cells.size, columnCount = 1)
                        },
                measurePolicy = page,
            )
        }
    }
}

/** State of an open card menu. */
private data class WidgetMenuOpen(
    val id: String,
    val items: List<NockerlMenuItem>,
    val byKey: Boolean,
)

/** Whoever has a place on the page. Each one once, or two of them would have the same place. */
private fun cellsOf(
    widgets: List<NockerlWidgetGridItem>,
    shown: Collection<String>?,
    larger: Collection<String>,
    hasPlus: Boolean,
): List<GridCell> {
    val all = widgets.associateBy { it.id }.values.filter { shown == null || it.id in shown }
    return all.map { it.asCell(isLarge = it.id in larger) } +
        listOfNotNull(GridCell(PLUS, GridTakes(NockerlWidgetShape.SQUARE)).takeIf { hasPlus })
}

private fun NockerlWidgetGridItem.asCell(isLarge: Boolean): GridCell {
    if (grows == null) return GridCell(id, GridTakes(shape), name = name)
    val takes = if (isLarge) GridTakes(largerOf(shape, grows), small = shape) else GridTakes(shape)
    return GridCell(id, takes, canGrow = true, name = name)
}

/** So many lines have room in a square. */
private const val LINES = 7
