package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.traversalIndex
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCardShape
import com.dizyx.nockerl.design.tokens.NockerlElevation
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlHardShadow
import com.dizyx.nockerl.design.tokens.nockerlLitSurface
import kotlinx.coroutines.withTimeoutOrNull

/** Two cards beside each other on a phone. There is a little less room in them, and some letters are a little smaller. */
internal val LocalWidgetIsOnPhone = staticCompositionLocalOf { false }

/** The ground of a card, its edge, the light from above, and the hard shadow below it (rising to level 3 when held). */
@Composable
internal fun Modifier.widgetGround(place: WidgetPlace? = null): Modifier {
    val colors = LocalNockerlColors.current
    val shadow =
        if (place == null) {
            nockerlHardShadow(NockerlElevation.Level1, NockerlCardShape)
        } else {
            val tint = colors.shadowTint
            drawBehind {
                val lift = place.liftedNow()
                val offsetPx = (Elevation.level1 + (Elevation.level3 - Elevation.level1) * lift).toPx()
                val alpha =
                    NockerlShadowTintAlpha.level1 +
                        (NockerlShadowTintAlpha.level3 - NockerlShadowTintAlpha.level1) * lift
                val outline = NockerlCardShape.createOutline(size, layoutDirection, this)
                translate(top = offsetPx) {
                    drawOutline(outline = outline, color = tint.copy(alpha = tint.alpha * alpha))
                }
            }
        }
    return shadow
        .clip(NockerlCardShape)
        .background(colors.cardSurface1)
        .border(1.dp, colors.cardHairline, NockerlCardShape)
        .nockerlLitSurface(NockerlCardShape)
}

/**
 * The head of a card, for a screen reader one sentence. With [onOpen] it is a button, as large as the card and behind
 * everything else in it. So what answers by itself still does, and is read on its own.
 */
@Composable
internal fun Modifier.saysAndOpens(
    said: String,
    touches: MutableInteractionSource,
    onOpen: (() -> Unit)?,
    isLarge: Boolean? = null,
    focusRequester: FocusRequester? = null,
    place: WidgetPlace? = null,
): Modifier {
    place?.claimHeadFocus()
    place?.claimHeadActions()
    val label =
        when (isLarge) {
            true -> "Make small"
            false -> "Make larger"
            null -> null
        }
    val focused = if (focusRequester != null) focusRequester(focusRequester) else this
    val button =
        if (onOpen == null) {
            focused
        } else {
            focused
                .lightsUp(touches, beside = { 0f }, round = Radius.card)
                .clickable(touches, indication = null, onClickLabel = label, role = Role.Button, onClick = onOpen)
        }
    return button.semantics {
        contentDescription = said
        isLarge?.let { stateDescription = if (it) "Expanded" else "Collapsed" }
        heading()
        traversalIndex = -1f
        val extra = place?.actions().orEmpty()
        if (extra.isNotEmpty()) customActions = extra
    }
}

/** Two arrows at the upper right of a card that can grow: pointing inward when large, outward under a mouse. */
@Composable
internal fun WidgetArrows(
    isLarge: Boolean,
    shown: Boolean,
) {
    val glide = LocalCardGlide.current
    val hoverAlpha by animateFloatAsState(
        targetValue = if (shown) 1f else 0f,
        animationSpec = tween(NockerlMotionDuration.fastMs),
        label = "widgetArrows",
    )
    Box(
        modifier =
            Unsaid.graphicsLayer {
                alpha =
                    when {
                        glide != null && glide.isGliding && isLarge -> glide.layerAlpha(glide.liveLayer)
                        glide != null && glide.isGliding && !shown -> 0f
                        else -> hoverAlpha
                    }
            },
        contentAlignment = Alignment.Center,
    ) {
        Icon(
            imageVector = if (isLarge) ShrinkSign else GrowSign,
            contentDescription = null,
            modifier = Modifier.size(if (isLarge) 18.dp else 16.dp),
            tint = LocalNockerlColors.current.onCardMuted,
        )
    }
}

/** A tap on something in a card that does nothing by itself, such as a graph, is one on the card. */
@Composable
internal fun Modifier.tapsAnywhere(
    touches: MutableInteractionSource,
    onOpen: () -> Unit,
): Modifier {
    val open by rememberUpdatedState(onOpen)
    return pointerInput(touches) {
        detectTapGestures(
            onPress = { at ->
                val press = PressInteraction.Press(at)
                // Whoever only scrolls the page does not press it.
                val isTap = withTimeoutOrNull(SCROLLS) { tryAwaitRelease() }
                if (isTap == false) return@detectTapGestures
                touches.emit(press)
                val isDone = isTap ?: tryAwaitRelease()
                touches.emit(if (isDone) PressInteraction.Release(press) else PressInteraction.Cancel(press))
            },
            onTap = { open() },
        )
    }
}

/** What stands in a cell or in a head is only for the eye. Something else says all of it. */
internal val Unsaid = Modifier.clearAndSetSemantics { }

/** Words that end with three dots when they have no room. */
@Composable
internal fun OneLine(
    words: String,
    ink: Color,
    style: TextStyle,
) = Text(words, Unsaid, ink, overflow = TextOverflow.Ellipsis, maxLines = 1, style = style)

/** The sign in front of the number of a card. */
@Composable
internal fun NumberSign(state: NockerlWidgetState) =
    if (state == NockerlWidgetState.FAILED) {
        StateSign(state, 24.dp.grownWith(NUMBER), SignLine.THIN)
    } else {
        StateSign(state, 22.dp.grownWith(NUMBER))
    }

@Composable
internal fun widgetTitle(): TextStyle =
    cardWords().copy(fontSize = 16.sp, lineHeight = 20.sp, fontWeight = FontWeight.Light)

/** Its letters reach a little higher and lower than their line, and take none of the room of others for that. */
@Composable
internal fun largeNumber(): TextStyle =
    cardWords().copy(
        fontSize = NUMBER,
        lineHeight = 36.sp,
        fontWeight = FontWeight.ExtraLight,
        lineHeightStyle =
            LineHeightStyle(LineHeightStyle.Alignment.Center, LineHeightStyle.Trim.Both, LineHeightStyle.Mode.Tight),
    )

/** The words beside the large number, the ones of a table, and the numbers of a graph. */
@Composable
internal fun widgetWords(): TextStyle =
    if (LocalWidgetIsOnPhone.current) cardWords().copy(fontSize = 13.sp) else cardWords()

/** The one line above what stands in a card. */
@Composable
internal fun quietWords(): TextStyle = cardWords().copy(fontSize = 13.sp, lineHeight = 18.sp)

/** Nothing is there, and nothing old either. */
@Composable
internal fun CouldNotLoad(
    isLoading: Boolean,
    onRetry: (() -> Unit)?,
) = Column(Modifier.padding(top = Space.space1), Arrangement.spacedBy(Space.space3)) {
    Text(COULD_NOT_LOAD, Unsaid, LocalNockerlColors.current.onCardMuted, style = cardWords())
    if (onRetry != null) {
        NockerlButton(
            text = "Try again",
            onClick = onRetry,
            variant = NockerlButtonVariant.SECONDARY,
            size = NockerlButtonSize.SM,
            enabled = !isLoading,
            leadingContent = if (isLoading) ({ TurningRing(LocalContentColor.current, 14.dp) }) else null,
        )
    }
}

/**
 * Something as high as a number, and three lines at the lower edge. Nothing moves when the real ones come, because the card
 * has its height already.
 */
@Composable
internal fun StillQuiet() =
    Column(
        modifier = Modifier.fillMaxWidth().clearAndSetSemantics { }.padding(top = Space.space2, bottom = Space.space1),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        GrayLine(Modifier.padding(bottom = Space.space6).fillMaxWidth(0.38f), high = 16.dp)
        Column(verticalArrangement = Arrangement.spacedBy(Space.space2)) {
            for (wide in listOf(1f, 1f, 0.58f)) GrayLine(Modifier.fillMaxWidth(wide))
        }
    }

private val NUMBER = 32.sp

/** So many milliseconds a finger may take to begin to scroll. */
private const val SCROLLS = 64L
