package com.dizyx.nockerl.design.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.focusGroup
import androidx.compose.foundation.focusable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.SaveableStateHolder
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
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
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onKeyEvent
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCardShape
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/**
 * One place on a [NockerlWidgetGrid]. Parameters are all stable so existing cards are skipped while another card moves or
 * new rows scroll into view.
 *
 * @param isGone somebody still sees it going away. Nobody asks the app for it any more, so this is the last picture of it.
 */
@Composable
internal fun WidgetGridCell(
    motion: WidgetGridMotion,
    keys: WidgetGridKeys,
    card: GridCard,
    place: WidgetPlace,
    isGone: Boolean,
    isMirrored: Boolean,
    saved: SaveableStateHolder,
    onAdd: (() -> Unit)?,
    widget: @Composable (id: String, isLarge: Boolean) -> Unit,
) {
    val picture = rememberGraphicsLayer()
    if (isGone) {
        Spacer(Modifier.drawBehind { showCardPicture(picture, motion, card) })
    } else {
        Box(
            modifier =
                Modifier
                    .focusRequester(card.cellFocus)
                    .focusGroup()
                    .onFocusChanged { motion.reaches(card, it.hasFocus) }
                    .semantics {
                        isTraversalGroup = true
                        traversalIndex = card.number.toFloat()
                        if (!card.headClaimsActions && card.id != PLUS) {
                            val extra = place.actions()
                            if (extra.isNotEmpty()) customActions = extra
                        }
                    }.drawWithContent {
                        takesCardPicture(picture)
                        showCardPicture(picture, motion, card)
                    }.then(place.ofFrame),
            propagateMinConstraints = true,
        ) {
            CompositionLocalProvider(LocalWidgetPlace provides place, LocalWidgetShape provides card.shape) {
                if (card.id == PLUS) {
                    WidgetGridPlus(onAdd = { onAdd?.invoke() })
                } else {
                    // What somebody has scrolled in a card is still so when he comes back to it.
                    saved.SaveableStateProvider(card.id) { widget(card.id, place.isLarge == true) }
                }
            }
            if (card.id != PLUS) {
                WidgetMoveTarget(keys, card, isMirrored)
            }
        }
    }
}

/** Separate composable so toggling Back/Escape handling on hold never recomposes the grid or its cards. */
@Composable
internal fun WidgetHandlesBack(
    motion: WidgetGridMotion,
    keys: WidgetGridKeys,
    hold: WidgetGridHold,
) {
    val active = motion.isHeldState || keys.taken != null
    if (active) {
        GoesBack(true) {
            if (hold.isHolding) hold.cancel() else keys.end(isKept = false)
        }
    }
    if (motion.isHeldState && keys.taken == null) {
        val escapeFocus = remember { FocusRequester() }
        LaunchedEffect(Unit) { runCatching { escapeFocus.requestFocus() } }
        Spacer(
            Modifier
                .size(0.dp)
                .focusRequester(escapeFocus)
                .onPreviewKeyEvent { event ->
                    if (event.key == Key.Escape) {
                        if (event.type == KeyEventType.KeyDown) hold.cancel()
                        true
                    } else {
                        false
                    }
                }.focusable(),
        )
    }
}

/** Isolated composable for keyboard move focus and cyan outline so entering/leaving move mode skips the card body. */
@Composable
private fun WidgetMoveTarget(
    keys: WidgetGridKeys,
    card: GridCard,
    isMirrored: Boolean,
) {
    if (keys.taken != card.id) return
    val accent = LocalNockerlColors.current.accentPrimary
    LaunchedEffect(card.id) {
        runCatching { keys.moveFocus.requestFocus() }
    }
    Box(
        modifier =
            Modifier
                .fillMaxSize()
                .drawBehind {
                    val stroke = Space.space05.toPx()
                    val pad = Space.space05.toPx()
                    val corner = Radius.card.toPx() + pad
                    drawRoundRect(
                        color = accent,
                        topLeft = Offset(-pad, -pad),
                        size = Size(size.width + 2 * pad, size.height + 2 * pad),
                        cornerRadius = CornerRadius(corner),
                        style = Stroke(stroke),
                    )
                }.focusRequester(keys.moveFocus)
                .onFocusChanged { keys.onMoveFocusChanged(it.hasFocus) }
                .onKeyEvent { keys.handleMoveKey(it, isMirrored) }
                .focusable()
                .semantics {
                    contentDescription =
                        "Move ${card.name}. The arrows move it, Enter keeps it, Escape puts it back."
                },
    )
}

/** What is around the card belongs to it, such as its shadow and the keyboard move outline. */
private fun ContentDrawScope.takesCardPicture(picture: GraphicsLayer) {
    val around = AROUND_CARD.roundToPx()
    picture.topLeft = IntOffset(-around, -around)
    picture.record(IntSize(size.width.roundToInt() + 2 * around, size.height.roundToInt() + 2 * around)) {
        translate(around.toFloat(), around.toFloat()) { this@takesCardPicture.drawContent() }
    }
}

private fun DrawScope.showCardPicture(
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
private fun WidgetGridPlus(onAdd: () -> Unit) {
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

/** So far beside a card something of it can be seen. */
private val AROUND_CARD = 8.dp
