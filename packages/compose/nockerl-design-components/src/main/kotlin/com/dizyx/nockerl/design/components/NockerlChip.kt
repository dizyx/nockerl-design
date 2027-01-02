package com.dizyx.nockerl.design.components

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.inkOn
import com.dizyx.nockerl.design.tokens.softInk

/**
 * The standardized **chip**: a filled keycap **pill** (the session-chip /
 * filter-chip idiom). One of the two surfaces that deliberately keep the ~50%
 * [NockerlPillShape] (the other is the input bar); everything else uses the
 * 12dp control radius. The contrast is on purpose: who sees a pill knows that it
 * is no button.
 *
 * Two states:
 * - **selected**: a solid accentPrimary fill with an `onAccent` label (the
 *   active session keycap).
 * - **unselected**: a soft accentPrimarySoft fill with a label that is half cyan,
 *   half `onCard`, so the row reads as a cohesive chip strip while the selected one
 *   dominates.
 *
 * The label stands on one line: a word is never broken, and where the chip has no room for it, the label ends with
 * three dots.
 *
 * Color flows entirely from the palette; the shape flows from [NockerlPillShape].
 *
 * @param text the chip label.
 * @param onClick invoked on tap.
 * @param modifier outer modifier.
 * @param selected whether this chip is the active selection.
 * @param enabled when `false`, the chip is dimmed and non-interactive.
 * @param contentPadding inner padding (defaults to a compact keycap padding).
 * @param leadingContent optional leading content (e.g. a status dot) before the label.
 * @param onRemove when non-null, the chip is REMOVABLE: a trailing ✕ renders with
 *   its own tap target (the ratified chip contract is the capability UNION
 *   of selectable, removable, and disabled, on every platform).
 */
@Composable
fun NockerlChip(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    selected: Boolean = false,
    enabled: Boolean = true,
    contentPadding: PaddingValues = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
    leadingContent: (@Composable () -> Unit)? = null,
    onRemove: (() -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    val fill = if (selected) colors.accentPrimary else colors.accentPrimarySoft
    val resolvedFill = if (enabled) fill else fill.copy(alpha = fill.alpha * DISABLED_ALPHA)
    val content = if (selected) colors.inkOn(resolvedFill) else colors.softInk(colors.accentPrimary)
    val resolvedContent = if (enabled) content else content.copy(alpha = DISABLED_ALPHA)

    NockerlControlContainer(
        onClick = onClick,
        enabled = enabled,
        fill = resolvedFill,
        shape = NockerlPillShape,
        // Ratified: the SELECTED solid-accent keycap wears the top catch-light.
        litHighlight = selected && enabled,
        modifier = modifier,
    ) {
        Row(
            modifier = Modifier.padding(contentPadding),
            horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            leadingContent?.invoke()
            Text(
                text = text,
                style = NockerlControlTextStyle,
                fontWeight = NockerlLabelWeight,
                color = resolvedContent,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (onRemove != null) {
                Icon(
                    imageVector = Icons.Filled.Close,
                    contentDescription = "Remove $text",
                    tint = resolvedContent,
                    modifier =
                        Modifier
                            .size(16.dp)
                            .clickable(enabled = enabled, role = Role.Button, onClick = onRemove),
                )
            }
        }
    }
}
