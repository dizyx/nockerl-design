package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PlainTooltip
import androidx.compose.material3.Text
import androidx.compose.material3.TooltipAnchorPosition
import androidx.compose.material3.TooltipBox
import androidx.compose.material3.TooltipDefaults
import androidx.compose.material3.minimumInteractiveComponentSize
import androidx.compose.material3.rememberTooltipState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.inkOn

/**
 * The icon-button style for [NockerlIconButton]. Two idioms only:
 * - [PLAIN]: a transparent glyph button (toolbar / inline actions).
 * - [FILLED_CIRCLE]: a solid accent **circle**, reserved for the prominent
 *   send/stop slot. No other control is a true circle.
 */
enum class NockerlIconButtonStyle {
    /** Transparent square-radius target: a quiet inline icon action. */
    PLAIN,

    /** Solid accent circle: the prominent send/stop slot. */
    FILLED_CIRCLE,
}

/**
 * A single, token-driven icon button: the one icon-affordance vocabulary for
 * the app.
 *
 * - [NockerlIconButtonStyle.PLAIN]: a transparent 40dp button with a neutral
 *   onCanvas glyph (or a caller [tint]); corners use the shared control radius
 *   ([NockerlControlShape]) so any hover/press background matches every other
 *   control.
 * - [NockerlIconButtonStyle.FILLED_CIRCLE]: a solid [accent] circle with a
 *   contrast-picked glyph, the send / stop / primary-action slot. This is the
 *   *only* place a control is a true [CircleShape]; the accent defaults to the
 *   palette's engine-cloud cyan so it matches the active-session chrome.
 *
 * **A finger can hit at least 48dp by 48dp** (design-laws §14), also where the
 * button looks smaller. The rest is empty room around the button, so a row with one
 * in it is at least 48dp high. Where that is too much, also pass the size as
 * `Modifier.size`: then the button takes only that much room, and what a finger can
 * hit lies over what is next to it.
 *
 * **A long press shows its name** and does not count as a tap. Pointing at it with a
 * mouse or reaching it with a keyboard shows the name, too.
 *
 * @param icon the glyph to render.
 * @param contentDescription the name of the action, for accessibility and for a
 *   long press. Use `null` only when a sibling label already names the action:
 *   then a long press shows nothing.
 * @param onClick invoked on tap.
 * @param modifier outer modifier.
 * @param style the icon-button idiom (defaults to [NockerlIconButtonStyle.PLAIN]).
 * @param enabled when `false`, the button is dimmed and non-interactive.
 * @param accent the circle fill for [NockerlIconButtonStyle.FILLED_CIRCLE]
 *   (defaults to the engine-cloud accent); ignored for [NockerlIconButtonStyle.PLAIN].
 * @param tint glyph color override for [NockerlIconButtonStyle.PLAIN]; ignored
 *   for the filled circle (which always contrast-picks against [accent]).
 * @param size how large the button looks (defaults to 40dp).
 * @param iconSize the rendered glyph size.
 */
@Composable
fun NockerlIconButton(
    icon: ImageVector,
    contentDescription: String?,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    style: NockerlIconButtonStyle = NockerlIconButtonStyle.PLAIN,
    enabled: Boolean = true,
    accent: Color = LocalNockerlColors.current.engineCloud,
    tint: Color = LocalNockerlColors.current.onCanvas,
    size: Dp = 40.dp,
    iconSize: Dp = 20.dp,
) = NockerlIconButton(
    icon = icon,
    contentDescription = contentDescription,
    onClick = onClick,
    modifier = modifier,
    style = style,
    enabled = enabled,
    accent = accent,
    tint = tint,
    size = size,
    iconSize = iconSize,
    iconModifier = Modifier,
)

/**
 * The same button for our own parts, which can add something to the sign in it.
 *
 * @param keepsTouches whether a tap on the empty room around the button stays here. Not when that room belongs to
 *   something else, too, like the next line with a button of its own. Then the one that is nearest to the finger gets it.
 */
@Composable
internal fun NockerlIconButton(
    icon: ImageVector,
    contentDescription: String?,
    onClick: () -> Unit,
    iconModifier: Modifier,
    modifier: Modifier = Modifier,
    style: NockerlIconButtonStyle = NockerlIconButtonStyle.PLAIN,
    enabled: Boolean = true,
    accent: Color = LocalNockerlColors.current.engineCloud,
    tint: Color = LocalNockerlColors.current.onCanvas,
    size: Dp = 40.dp,
    iconSize: Dp = 20.dp,
    keepsTouches: Boolean = true,
) {
    val isCircle = style == NockerlIconButtonStyle.FILLED_CIRCLE
    val fill = if (isCircle) accent else Color.Transparent
    val resolvedFill = if (enabled) fill else fill.copy(alpha = fill.alpha * DISABLED_ALPHA)
    val glyph = if (isCircle) LocalNockerlColors.current.inkOn(resolvedFill) else tint
    val resolvedGlyph = if (enabled) glyph else glyph.copy(alpha = DISABLED_ALPHA)

    val inCard = LocalInCardChrome.current
    val overhang = ((CARD_TOUCH_FLOOR - size) / 2).coerceAtLeast(0.dp)
    Box(
        modifier =
            modifier
                .then(if (inCard && overhang > 0.dp) Modifier.touchOverhang(overhang, overhang) else Modifier)
                .then(if (inCard && overhang > 0.dp) Modifier.bleedTouchVertically(size) else Modifier)
                // Listening is enough to keep a touch: without this, a tap on the empty room
                // around the button goes to whatever lies under it, like a list.
                .then(if (keepsTouches) Modifier.pointerInput(Unit) {} else Modifier)
                .minimumInteractiveComponentSize()
                // Right beside it there may be words, but never another button.
                .then(
                    if (keepsTouches) {
                        Modifier
                    } else {
                        Modifier.pointerInput(Unit) {}.widthIn(min = 48.dp).wrapContentWidth()
                    },
                ).size(size),
    ) {
        NameOnLongPress(name = contentDescription) {
            NockerlControlContainer(
                onClick = onClick,
                enabled = enabled,
                fill = resolvedFill,
                shape = if (isCircle) CircleShape else NockerlControlShape,
                minWidth = size,
                minHeight = size,
                modifier = Modifier.fillMaxSize(),
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = contentDescription,
                    tint = resolvedGlyph,
                    modifier = iconModifier.size(iconSize),
                )
            }
        }
    }
}

/**
 * Material's own tooltip in the look of the web's: canvas and its text swapped, on the
 * control radius. It fills the box that it is in, and so does [button]. The caller's
 * modifier can't go in here, because Material puts boxes of its own around both, and a
 * weight or an alignment would get lost in them.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NameOnLongPress(
    name: String?,
    button: @Composable () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val state = rememberTooltipState()
    val hasOpened = LocalHasOpened.current
    LaunchedEffect(hasOpened) { if (hasOpened) state.dismiss() }
    TooltipBox(
        positionProvider = TooltipDefaults.rememberTooltipPositionProvider(TooltipAnchorPosition.Above),
        tooltip = {
            PlainTooltip(
                shape = NockerlControlShape,
                containerColor = colors.onCanvas,
                contentColor = colors.canvas,
            ) {
                Text(
                    text = name.orEmpty(),
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = NockerlLabelWeight,
                )
            }
        },
        state = state,
        modifier = Modifier.fillMaxSize(),
        enableUserInput = !name.isNullOrBlank(),
        content = button,
    )
}

/** Something has opened at the buttons in here, like a menu. Then the name of a button would only be in the way. */
internal val LocalHasOpened = compositionLocalOf { false }
