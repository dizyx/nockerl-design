package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Info
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPanelShape
import com.dizyx.nockerl.design.tokens.NockerlSize
import com.dizyx.nockerl.design.tokens.NockerlSurface
import kotlinx.coroutines.flow.first

/**
 * The **info tip**: a themed informational popover behind a small ⓘ trigger
 * and the settings-surface companion (it rides
 * [NockerlFormSection]'s `headerAccessory` slot). Voice's InfoTip is the input;
 * this is the fresh-spec'd system piece:
 *
 * - **Trigger:** a flat ⓘ glyph [NockerlIconButton], INTERACTIVE, so it wears
 *   the plain interactive treatment (the icon-interactivity canon: inset styling
 *   is reserved for informational, non-interactive marks, never a trigger).
 * - **Panel:** a lifted popover card on the `cardSurface2` plane (L3, the
 *   popover rung of the elevation ladder), panel radius, hairline edge, clamped
 *   at the `size.container.md` token (Voice's raw 250px, tokenized).
 * - **It grows out of the button** and goes back there, as a [NockerlMenu] does.
 *   With the animations of the system off, it is there at once.
 *
 * @param text the informational body.
 * @param modifier outer modifier (wraps the trigger).
 * @param title optional short heading above the body.
 * @param contentDescription the trigger's a11y name (default "More information").
 */
@Composable
fun NockerlInfoTip(
    text: String,
    modifier: Modifier = Modifier,
    title: String? = null,
    contentDescription: String = "More information",
) {
    val colors = LocalNockerlColors.current
    var open by remember { mutableStateOf(false) }
    val placing = remember { TipPlacing() }
    val shown = remember { Animatable(0f) }
    val isSeen by remember { derivedStateOf { shown.value > 0f } }
    LaunchedEffect(open) {
        // It only comes when it knows where its button is. Otherwise one would miss the beginning.
        if (open) snapshotFlow { placing.corner }.first { it != null }
        shown.animateTo(if (open) 1f else 0f, SMALL_WINDOW)
    }

    Box(modifier = modifier) {
        NockerlIconButton(
            icon = Icons.Filled.Info,
            contentDescription = contentDescription,
            onClick = { open = !open },
            modifier = Modifier.size(28.dp),
            tint = colors.onCardMuted,
            size = 28.dp,
            iconSize = 16.dp,
        )
        if (open || isSeen) {
            Popup(popupPositionProvider = placing, onDismissRequest = { open = false }) {
                val corner = { placing.corner ?: TransformOrigin.Center }
                NockerlInfoTipPanel(text, Modifier.growsFrom({ shown.value }, corner), title)
            }
        }
    }
}

/** The panel begins where its button begins, and lies over it. */
@Stable
private class TipPlacing : PopupPositionProvider {
    /** Where the middle of the button is in the panel, or nothing as long as the panel has no place yet. */
    var corner by mutableStateOf<TransformOrigin?>(null)
        private set

    override fun calculatePosition(
        anchorBounds: IntRect,
        windowSize: IntSize,
        layoutDirection: LayoutDirection,
        popupContentSize: IntSize,
    ): IntOffset {
        val (wide, high) = popupContentSize
        val left = if (layoutDirection == LayoutDirection.Ltr) anchorBounds.left else anchorBounds.right - wide
        // Where the screen ends, Android moves the panel back into it.
        val seen = left.coerceIn(0, maxOf(0, windowSize.width - wide))
        val (x, y) = anchorBounds.center - IntOffset(seen, anchorBounds.top)
        corner = TransformOrigin((x.toFloat() / wide).coerceIn(0f, 1f), (y.toFloat() / high).coerceIn(0f, 1f))
        return IntOffset(left, anchorBounds.top)
    }
}

/**
 * The info tip's **panel**: the themed popover card [NockerlInfoTip] opens.
 * Public so custom anchoring hosts (and static captures, a [Popup] renders in
 * a separate window with no stable golden frame; the DialogCard precedent) can
 * compose the exact same panel.
 *
 * @param text the informational body.
 * @param modifier outer modifier.
 * @param title optional short heading above the body.
 */
@Composable
fun NockerlInfoTipPanel(
    text: String,
    modifier: Modifier = Modifier,
    title: String? = null,
) {
    val colors = LocalNockerlColors.current
    NockerlSurface(
        modifier = modifier.width(NockerlSize.containerMd),
        shape = NockerlPanelShape,
        // The popover plane: one step above the card (cardSurface2), on the
        // popover rung (L3) with the neutral hairline edge.
        color = colors.cardSurface2,
        elevation = NockerlElevation.Level3,
        border = colors.cardHairline,
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement =
                androidx.compose.foundation.layout.Arrangement
                    .spacedBy(4.dp),
        ) {
            if (title != null) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = NockerlLabelWeight,
                    color = colors.onCard,
                )
            }
            Text(
                text = text,
                style = MaterialTheme.typography.bodySmall,
                color = colors.onCardMuted,
            )
        }
    }
}
