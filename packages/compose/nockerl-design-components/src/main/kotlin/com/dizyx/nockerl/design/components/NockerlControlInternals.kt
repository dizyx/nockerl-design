package com.dizyx.nockerl.design.components

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.addOutline
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.LineHeightStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlOnTriangles
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlDarkColors
import com.dizyx.nockerl.design.tokens.nockerlLitSurface

/**
 * Shared internals for the `core/ui` control family
 * ([NockerlButton], [NockerlIconButton], [NockerlChip], [NockerlSegmented],
 * [NockerlSettingsRow]). Centralizing the touch-target sizing, the
 * fill+border+clip plumbing, the disabled-alpha, the on-accent contrast rule,
 * and the control text style keeps every control consistent and the public
 * files small (500-line limit).
 *
 * Everything here is `internal`: these are implementation details of the
 * control set, not part of its public API.
 */

/** Alpha multiplier applied to a control's colors when it is disabled. */
internal const val DISABLED_ALPHA = 0.38f

/**
 * The smallest size of a control. A finger can hit 48dp: Compose widens whatever is
 * smaller, as far as nothing else that can be tapped is in the way.
 */
internal val MinTouchTarget: Dp = 40.dp

/** The words on a control, like the ones of a button: Outfit at 300, as in `labelLarge`. */
internal val NockerlControlTextStyle: TextStyle
    @Composable get() = MaterialTheme.typography.labelLarge

/**
 * Every line is as high as the style says, as on the web. Otherwise Compose takes a little away from
 * the first and the last one, and a text of one line is not as high as one line of a longer text.
 */
internal fun TextStyle.withFullLines(): TextStyle =
    copy(
        lineHeightStyle =
            LineHeightStyle(alignment = LineHeightStyle.Alignment.Center, trim = LineHeightStyle.Trim.None),
    )

/**
 * How high one line of this style is on the screen. When somebody has set a larger font, Android
 * enlarges small sizes more than large ones, and Compose keeps the ratio between the letters and
 * their line.
 */
@Composable
internal fun TextStyle.lineInDp(): Dp =
    with(LocalDensity.current) { fontSize.toDp() * (lineHeight.value / fontSize.value) }

/** What stands beside [letters] of this size grows with them when somebody has set a larger font. */
@Composable
internal fun Dp.grownWith(letters: TextUnit): Dp =
    this * with(LocalDensity.current) { letters.toDp() / letters.value.dp }

/** A logo in its own colors. An `Icon` would paint all of it in one. */
@Composable
internal fun Logo(
    logo: ImageVector,
    size: Dp,
) = Image(logo, contentDescription = null, modifier = Modifier.size(size), contentScale = ContentScale.Fit)

/**
 * Cuts off what is drawn outside of [shape]. `clip` does the same, but it also decides what a finger
 * hits. When the corners of a shape differ, it gets that wrong far down in something very high, like
 * a long reply, and nothing there can be tapped any more.
 */
internal fun Modifier.cutTo(shape: Shape): Modifier =
    drawWithCache {
        val edge = Path().apply { addOutline(shape.createOutline(size, layoutDirection, this@drawWithCache)) }
        onDrawWithContent { clipPath(edge) { this@onDrawWithContent.drawContent() } }
    }

/**
 * The sign on a colored tile, like the one of an agent. The tiles are bright in both themes,
 * so it is dark in both: the canvas of the light theme would be white on orange.
 */
internal val SignOnTile: Color = NockerlDarkColors.canvas

/**
 * The shared control container: a clipped [Box] carrying the control silhouette
 * (defaults to [NockerlControlShape]), a solid [fill], an optional hairline
 * [border], a click, and a minimum touch target. Every control composable
 * builds on this so the clip/fill/border/min-size grammar lives in one place.
 *
 * Color resolution (variant fills, disabled alpha) stays with the caller. This
 * only paints what it is handed.
 *
 * @param onClick invoked on tap (ignored when [enabled] is `false`). A screen reader says that it is a button.
 * @param fill the resting background fill.
 * @param modifier outer modifier (size, weight, alignment).
 * @param enabled when `false`, clicks are dropped.
 * @param shape the silhouette for the clip + border (defaults to the control radius).
 * @param border optional hairline color, or `null` for no border.
 * @param borderWidth the border stroke width.
 * @param minWidth minimum width of the touch target.
 * @param minHeight minimum height of the touch target.
 * @param isSolid whether it needs a ground when it stands on the triangles, because its own [fill] lets them through.
 * @param contentAlignment alignment of [content] within the box.
 * @param content the control's inner content (label row, icon, etc.).
 */
@Composable
internal fun NockerlControlContainer(
    onClick: () -> Unit,
    fill: Color,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    shape: Shape = NockerlControlShape,
    border: Color? = null,
    borderWidth: Dp = 1.dp,
    minWidth: Dp = MinTouchTarget,
    minHeight: Dp = MinTouchTarget,
    litHighlight: Boolean = false,
    isSolid: Boolean = false,
    contentAlignment: Alignment = Alignment.Center,
    content: @Composable BoxScope.() -> Unit,
) {
    val sized = modifier.defaultMinSize(minWidth = minWidth, minHeight = minHeight)
    val clipped =
        (if (isSolid) sized.solidOnTriangles(shape, isRaised = enabled) else sized)
            .clip(shape)
            .background(color = fill, shape = shape)
    val bordered =
        if (border != null) clipped.border(borderWidth, border, shape) else clipped
    // Ratified solid-fill treatment (the match-web-exactly ruling): the
    // catch-light is the SAME `surfaceHighlight` token the web binds: one identical
    // value on every platform, no per-platform highlight drift.
    val lit = if (litHighlight) bordered.nockerlLitSurface(shape = shape) else bordered
    Box(
        modifier = lit.clickable(enabled = enabled, role = Role.Button, onClick = onClick),
        contentAlignment = contentAlignment,
    ) {
        val letsThrough = !isSolid && fill.alpha < 1f
        CompositionLocalProvider(LocalNockerlOnTriangles provides (LocalNockerlOnTriangles.current && letsThrough)) {
            content()
        }
    }
}

/**
 * Internal convenience: a [RoundedCornerShape] at an arbitrary [radius]. Only
 * used where a control legitimately needs a *different* corner than the shared
 * control radius (e.g. a segmented control's inner segment that nests inside the
 * track), still routed through here so no call-site writes a bare
 * `RoundedCornerShape(n.dp)`.
 *
 * @param radius the corner radius.
 */
internal fun nockerlRoundedShape(radius: Dp): Shape = RoundedCornerShape(radius)
