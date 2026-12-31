package com.dizyx.nockerl.design.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.semantics.CollectionInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collectionInfo
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCardShape
import com.dizyx.nockerl.design.tokens.Radius
import kotlin.math.roundToInt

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
 */
@Immutable
data class NockerlWidgetGridItem(
    val id: String,
    val name: String,
    val shape: NockerlWidgetShape = NockerlWidgetShape.SQUARE,
)

/**
 * A page with many small cards: squares, tall ones that are as high as two of them, wide ones that are as wide as two, and
 * large ones that are both. As many stand beside each other as have room, and on a phone these are always two. Each one goes
 * to the first place where it fits, so there are no holes between them.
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
 *         NockerlWidgetGridItem("errors", "Errors"),
 *         NockerlWidgetGridItem("log", "Log", NockerlWidgetShape.TALL),
 *     ),
 *     onAdd = { showsMore = true },
 * ) { id -> NockerlWidget(title = names.getValue(id), body = bodies[id]) }
 * ```
 *
 * @param widgets all of them, in their order, also those that a filter hides.
 * @param modifier for the page with the cards. It is as wide as its place.
 * @param shown the [id][NockerlWidgetGridItem.id]s that a filter lets through. Without it, all of them are there.
 * @param onAdd shows the last place, with a plus, and is called with a tap on it.
 * @param contentDescription what a screen reader calls all of them.
 * @param widget draws one, by its `id`. Most of them are a [NockerlWidget]. It gets the size of its card.
 */
@Composable
fun NockerlWidgetGrid(
    widgets: List<NockerlWidgetGridItem>,
    modifier: Modifier = Modifier,
    shown: Collection<String>? = null,
    onAdd: (() -> Unit)? = null,
    contentDescription: String = "Widgets",
    widget: @Composable (id: String) -> Unit,
) {
    val hasPlus = onAdd != null
    val cells = remember(widgets, shown, hasPlus) { cellsOf(widgets, shown, hasPlus) }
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
    val motion = remember { WidgetGridMotion(GridSize(window.width, least, density), window.height) }
    LaunchedEffect(motion) { motion.live() }

    motion.show(cells)
    val isOnPhone = motion.isOnPhone
    val page =
        remember(motion.changes, motion.near, motion.isMoving, motion.reached, isOnPhone, least) {
            WidgetGridLayout(motion, motion.made(), isOnPhone, least)
        }
    val saved = rememberSaveableStateHolder()
    CompositionLocalProvider(LocalWidgetIsOnPhone provides isOnPhone) {
        Layout(
            content = {
                for (card in page.cards) {
                    key(card.id) {
                        Cell(motion, card, card.number, card.isGone) {
                            if (card.id == PLUS) {
                                Plus(onAdd = { onAdd?.invoke() })
                            } else {
                                // What somebody has scrolled in a card is still so when he comes back to it.
                                saved.SaveableStateProvider(card.id) { widget(card.id) }
                            }
                        }
                    }
                }
            },
            modifier =
                modifier
                    .onGloballyPositioned { motion.see(above = -it.positionInWindow().y, window.height) }
                    .semantics {
                        isTraversalGroup = true
                        this.contentDescription = contentDescription
                        collectionInfo = CollectionInfo(rowCount = cells.size, columnCount = 1)
                    },
            measurePolicy = page,
        )
    }
}

/** Whoever has a place on the page. Each one once, or two of them would have the same place. */
private fun cellsOf(
    widgets: List<NockerlWidgetGridItem>,
    shown: Collection<String>?,
    hasPlus: Boolean,
): List<GridCell> {
    val all = widgets.associateBy { it.id }.values.filter { shown == null || it.id in shown }
    return all.map { GridCell(it.id, GridTakes(it.shape)) } +
        listOfNotNull(GridCell(PLUS, GridTakes(NockerlWidgetShape.SQUARE)).takeIf { hasPlus })
}

/**
 * One place on the page.
 *
 * @param number its place in the order that one sees.
 * @param isGone somebody still sees it going away. Nobody asks the app for it any more, so this is the last picture of it.
 */
@Composable
private fun Cell(
    motion: WidgetGridMotion,
    card: GridCard,
    number: Int,
    isGone: Boolean,
    content: @Composable () -> Unit,
) {
    val picture = rememberGraphicsLayer()
    if (isGone) {
        Spacer(Modifier.drawBehind { show(picture, motion, card) })
    } else {
        Box(
            modifier =
                Modifier
                    .onFocusChanged { motion.reaches(card, it.hasFocus) }
                    .semantics {
                        isTraversalGroup = true
                        traversalIndex = number.toFloat()
                    }.drawWithContent {
                        takesA(picture)
                        show(picture, motion, card)
                    },
            propagateMinConstraints = true,
        ) {
            content()
        }
    }
}

/** What is around the card belongs to it, such as its shadow. */
private fun ContentDrawScope.takesA(picture: GraphicsLayer) {
    val around = AROUND_CARD.roundToPx()
    picture.topLeft = IntOffset(-around, -around)
    picture.record(IntSize(size.width.roundToInt() + 2 * around, size.height.roundToInt() + 2 * around)) {
        translate(around.toFloat(), around.toFloat()) { this@takesA.drawContent() }
    }
}

private fun DrawScope.show(
    picture: GraphicsLayer,
    motion: WidgetGridMotion,
    card: GridCard,
) {
    if (card.isGone || card.seen < 1) motion.frame
    picture.alpha = card.seen.toFloat()
    drawLayer(picture)
}

/** The last place, for one more. */
@Composable
private fun Plus(onAdd: () -> Unit) {
    val touches = remember { MutableInteractionSource() }
    val ink = LocalNockerlColors.current.onCanvasMuted
    Box(
        modifier =
            Modifier
                .getsSmaller(touches, by = CARD_SHRINKS)
                .clip(NockerlCardShape)
                .lightsUp(touches, beside = { 0f }, round = Radius.card)
                .drawBehind {
                    val line = 1.dp.toPx()
                    drawRoundRect(
                        color = ink,
                        topLeft = Offset(line / 2, line / 2),
                        size = Size(size.width - line, size.height - line),
                        cornerRadius = CornerRadius(Radius.card.toPx() - line / 2),
                        style = Stroke(line, pathEffect = PathEffect.dashPathEffect(floatArrayOf(3 * line, 2 * line))),
                        alpha = 0.45f,
                    )
                }.clickable(touches, indication = null, role = Role.Button, onClick = onAdd)
                .semantics { contentDescription = "Add a widget" },
        contentAlignment = Alignment.Center,
    ) {
        Icon(PlusSign, contentDescription = null, Modifier.size(24.dp), tint = ink)
    }
}

/** The place with the plus is the last one, and no app has a widget with that `id`. */
private const val PLUS = "\u0000plus"

/** So many lines have room in a square. */
private const val LINES = 7

/** So far beside a card something of it can be seen. */
private val AROUND_CARD = 8.dp
