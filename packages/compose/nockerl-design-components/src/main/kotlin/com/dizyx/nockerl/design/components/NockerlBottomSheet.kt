package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.KeyboardArrowLeft
import androidx.compose.material3.BottomSheetDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.SheetState
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.compose.ui.zIndex
import com.dizyx.nockerl.design.tokens.Elevation
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.NockerlShadowTintAlpha
import com.dizyx.nockerl.design.tokens.NockerlTheme

/**
 * The shared bottom-sheet shell: every pull-up sheet routes through this so
 * they all share one look: a gentle
 * vertical gradient on the sheet container (the alternate content plane
 * [NockerlColors.cardAlt] at the TOP falling to [NockerlColors.canvasAlt]
 * toward the BOTTOM), a palette scrim, and a token-tinted drag handle. Because
 * the gradient lives on the shared shell, every sheet in a consuming app reads
 * identically instead of each tinting its own plane. Content composes inside
 * the sheet's [ColumnScope] exactly as with a raw [ModalBottomSheet].
 *
 * A consumer MAY still paint a stronger brush on its own inner scrolling column
 * ON TOP of this shared ground. That is intentional layering, not a
 * special case in this shell.
 *
 * **Why it re-maps the M3 colorScheme for its content:** the app-wide
 * [NockerlTheme] maps `surface`/`onSurface` onto the *chrome* card plane
 * ([NockerlColors.cardSurface1] / [NockerlColors.onCard]), the canvas family.
 * Sheets instead want the dedicated alternate plane ([NockerlColors.cardAlt] /
 * [NockerlColors.onCardAlt]): a gentle lifted plane in each palette (off-white on
 * Light, a touch above the canvas on Dark). To keep every default-M3 child (text,
 * text fields, checkboxes, list rows) legible against that plane without
 * re-coloring each call-site, the
 * wrapper provides a child [MaterialTheme] whose surface family points at the
 * alternate plane while leaving the accent/error slots untouched.
 *
 * @param onDismissRequest invoked when the sheet is dismissed (scrim tap, swipe).
 * @param modifier outer modifier forwarded to the [ModalBottomSheet].
 * @param sheetState the sheet's [SheetState]; defaults to a non-partial sheet.
 * @param contentWindowInsets insets applied to the sheet content; defaults to
 *   M3's standard sheet insets. Pass `WindowInsets(0)` for full-bleed content.
 * @param content the sheet body, laid out in a [ColumnScope].
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun NockerlBottomSheet(
    onDismissRequest: () -> Unit,
    modifier: Modifier = Modifier,
    sheetState: SheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
    contentWindowInsets: @Composable () -> WindowInsets = { BottomSheetDefaults.windowInsets },
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = LocalNockerlColors.current
    val base = MaterialTheme.colorScheme
    // Gentle vertical gradient on the sheet body, Review #2's ratified
    // `.sheetFix` (`linear-gradient(180deg, #2C313A, #111317)`), expressed
    // purely through semantic tokens: the sheet base [cardAlt] at the top
    // falling to the deeper [canvasAlt] at the bottom (both stops match the
    // ratified hexes exactly on Dark, no derived value). On Light the same
    // token pair gives a softer, appropriate off-white fall (cardAlt #FAFBFC →
    // canvasAlt #E9EBEE).
    //
    // It is painted on a [Column] wrapping the *entire* sheet body, the drag
    // handle AND the content (below), NOT on the [ModalBottomSheet] `modifier`.
    // The M3 `modifier` lands on the sheet's inner Surface *before* its draggable
    // offset / fillMaxWidth, so a `background` there bleeds over the scrim and the
    // whole window and defeats the partial-height anchor: every sheet would
    // render full-screen and opaque. Backing the body column keeps the M3 Surface
    // content-sized and correctly offset: the translucent scrim shows the dimmed
    // screen behind and partial/half sheets stay partial. `containerColor` is
    // transparent so this gradient is the sole visible ground.
    //
    // The grip lives INSIDE this column (M3 `dragHandle` is null) so the gradient
    // backs the handle region too. Earlier the grip was M3's `dragHandle`, which
    // renders in the sheet's own column slot ABOVE this gradient column; with a
    // transparent container that handle/top strip had no background and the scrim
    // showed through it, so the sheet read as "cut off" at the top. Hosting the
    // grip on the same gradient ground makes the whole body one solid panel. The
    // column is [fillMaxWidth] so the panel spans edge-to-edge even when content
    // is narrow, and clips to the sheet's [BottomSheetDefaults] expanded shape so
    // the rounded top reads. It carries no height constraint, so callers that ask
    // for a tall sheet (e.g. `fillMaxHeight(0.92f)` on their first child) still
    // get it and partial sheets stay partial.
    val sheetShape = BottomSheetDefaults.ExpandedShape
    val sheetGradient: Brush =
        Brush.verticalGradient(colors = listOf(colors.cardAlt, colors.canvasAlt))
    // Re-point the surface family at the alternate (sheet) plane so default-M3
    // children get correct contrast; accents, error, and primary stay as-is.
    val sheetScheme =
        base.copy(
            surface = colors.cardAlt,
            onSurface = colors.onCardAlt,
            surfaceVariant = colors.cardAlt2,
            onSurfaceVariant = colors.onCardAltMuted,
            surfaceContainerLowest = colors.cardAlt,
            surfaceContainerLow = colors.cardAlt,
            surfaceContainer = colors.cardAlt2,
            surfaceContainerHigh = colors.cardAlt2,
            surfaceContainerHighest = colors.cardAlt2,
            outline = colors.altHairline,
            outlineVariant = colors.altHairline,
        )
    ModalBottomSheet(
        onDismissRequest = onDismissRequest,
        // Forward the caller [modifier] untouched. The gradient is NOT applied
        // here (see the note above): a background on the M3 `modifier` paints
        // over the scrim/whole window and breaks partial-height sizing.
        modifier = modifier,
        sheetState = sheetState,
        shape = sheetShape,
        // Transparent so the gradient [Column] below is the only visible ground.
        containerColor = Color.Transparent,
        contentColor = colors.onCardAlt,
        scrimColor = colors.scrim,
        contentWindowInsets = contentWindowInsets,
        // No M3 drag handle: the grip is hosted inside the gradient column below
        // so the gradient backs it too and no transparent strip remains on top.
        dragHandle = null,
    ) {
        // `this` is the M3 sheet's ColumnScope, but the body is laid out inside
        // the gradient [Column] below. The caller's `weight`/`align` resolve
        // against that column (it is the receiver of `content`).
        MaterialTheme(
            colorScheme = sheetScheme,
            typography = MaterialTheme.typography,
            shapes = MaterialTheme.shapes,
        ) {
            // Back the WHOLE sheet body (grip + content) with the token
            // gradient, clipped to the sheet shape. Full width so the panel spans
            // edge-to-edge; no height constraint so the M3 Surface stays
            // content-sized (scrim + partial/tall height survive). The grip sits
            // first so the gradient runs from the rounded top edge down, with the
            // handle on the same plane as the content: one solid panel.
            Column(
                modifier =
                    Modifier
                        .fillMaxWidth()
                        .clip(sheetShape)
                        .background(brush = sheetGradient),
            ) {
                NockerlSheetGrip()
                content()
            }
        }
    }
}

/**
 * The sheet drag handle is the ratified `.sheet-grip`: a short rounded bar in the
 * muted on-plane token. Replaces M3's default pill so the handle stays on-palette.
 *
 * Hosted directly inside the sheet's gradient body column (not M3's `dragHandle`
 * slot), so it fills width and centers the bar itself rather than relying on M3
 * to center the handle.
 *
 * Public so the design gallery can showcase the exact same grip the sheets use
 * (single source of truth); regular sheet callers never invoke it directly.
 * [NockerlBottomSheet] hosts it.
 */
@Composable
fun NockerlSheetGrip() {
    val colors = LocalNockerlColors.current
    Box(
        modifier =
            Modifier
                .fillMaxWidth()
                .padding(top = 10.dp, bottom = 8.dp),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier =
                Modifier
                    .size(width = 42.dp, height = 5.dp)
                    .clip(RoundedCornerShape(3.dp))
                    .background(colors.onCardAltMuted.copy(alpha = 0.4f)),
        )
    }
}

/**
 * A **sheet header**: the title and the words below it stay where they are, while the content of the
 * sheet scrolls below them. A thin gray line is always there. When something has scrolled below it
 * ([scrolledUnder]), the header also has the hard shadow of a card, which falls onto the content.
 *
 * The header itself is transparent, so the ground of the sheet can be seen. Place it as the first child of
 * a [NockerlBottomSheet], and take [scrolledUnder] from the content (e.g. `listState.canScrollBackward`).
 *
 * @param title the title.
 * @param modifier outer modifier.
 * @param subheading smaller words below the title.
 * @param leadingIcon a sign in front of the title, like a cog beside "Settings". It has the color of the
 *   title, and a screen reader does not say it.
 * @param onBack for a sheet inside of a sheet: shows an arrow in front of the title. The app changes the
 *   content by itself.
 * @param backContentDescription what a screen reader says for the arrow.
 * @param scrolledUnder `true` when content is scrolled beneath the header. It makes the edge stronger.
 */
@Composable
fun NockerlSheetHeader(
    title: String,
    modifier: Modifier = Modifier,
    subheading: String? = null,
    leadingIcon: ImageVector? = null,
    onBack: (() -> Unit)? = null,
    backContentDescription: String = "Back",
    scrolledUnder: Boolean = false,
) {
    val colors = LocalNockerlColors.current
    Column(
        modifier =
            modifier
                .fillMaxWidth()
                .sheetEdge(scrolledUnder, isAtBottom = true)
                .padding(horizontal = 20.dp, vertical = 4.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            if (onBack != null) {
                NockerlIconButton(
                    icon = Icons.AutoMirrored.Filled.KeyboardArrowLeft,
                    contentDescription = backContentDescription,
                    onClick = onBack,
                    modifier = Modifier.size(28.dp),
                    tint = colors.onCardAlt,
                    size = 28.dp,
                    iconSize = 18.dp,
                )
                Spacer(modifier = Modifier.width(6.dp))
            }
            if (leadingIcon != null) {
                Icon(
                    imageVector = leadingIcon,
                    contentDescription = null,
                    tint = colors.onCardAlt,
                    modifier = Modifier.size(20.dp),
                )
                Spacer(modifier = Modifier.width(10.dp))
            }
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = colors.onCardAlt,
            )
        }
        if (subheading != null) {
            Text(
                text = subheading,
                style = MaterialTheme.typography.bodyMedium,
                color = colors.onCardAltMuted,
                // Indent under the title text (past the icon) when one is present.
                modifier = if (leadingIcon != null) Modifier.padding(start = 30.dp) else Modifier,
            )
        }
    }
}

/**
 * A **sheet footer**: a row of buttons that never scrolls away. Place it as the last child of a sheet
 * whose content has `weight(1f)`. It has the same edge as the [NockerlSheetHeader], only upwards: a thin
 * line, and a hard shadow as long as something goes on below it ([scrolledUnder], for example
 * `listState.canScrollForward`).
 *
 * The action row is end-aligned at the ratified CTA rhythm. Pair it with the
 * approval grammar (outline confirm / ghost cancel).
 *
 * @param modifier outer modifier.
 * @param scrolledUnder `true` while content can still scroll beneath the footer.
 * @param content the actions, a [RowScope] (end-aligned, 8dp apart).
 */
@Composable
fun NockerlSheetFooter(
    modifier: Modifier = Modifier,
    scrolledUnder: Boolean = false,
    content: @Composable RowScope.() -> Unit,
) {
    Row(
        modifier =
            modifier
                .fillMaxWidth()
                .sheetEdge(scrolledUnder, isAtBottom = false)
                .padding(horizontal = 20.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.End),
        verticalAlignment = Alignment.CenterVertically,
        content = content,
    )
}

/**
 * The edge between what stays and what scrolls: a thin line, and behind it the hard shadow of a card, as long
 * as something is below. The shadow falls onto the content, so this lies above it.
 */
@Composable
private fun Modifier.sheetEdge(
    hasShadow: Boolean,
    isAtBottom: Boolean,
): Modifier {
    val colors = LocalNockerlColors.current
    val part by animateFloatAsState(
        targetValue = if (hasShadow) NockerlShadowTintAlpha.level2 else 0f,
        animationSpec = tween(NockerlMotionDuration.fastMs, easing = NockerlMotionEasing.standard),
        label = "nockerlSheetEdge",
    )
    return zIndex(1f)
        .drawBehind {
            val (line, shadow) = LINE.toPx() to Elevation.level2.toPx()
            val shade = colors.shadowTint.copy(alpha = colors.shadowTint.alpha * part)
            val (lineAt, shadowAt) = if (isAtBottom) size.height - line to size.height else 0f to -shadow
            drawRect(colors.altHairline, topLeft = Offset(0f, lineAt), size = Size(size.width, line))
            drawRect(shade, topLeft = Offset(0f, shadowAt), size = Size(size.width, shadow))
        }.padding(top = if (isAtBottom) 0.dp else LINE, bottom = if (isAtBottom) LINE else 0.dp)
}

private val LINE = 1.dp
