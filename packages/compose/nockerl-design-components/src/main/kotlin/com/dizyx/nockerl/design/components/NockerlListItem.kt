package com.dizyx.nockerl.design.components

import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ParentDataModifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space

/**
 * The shared **NockerlListItem grammar**: the one row vocabulary every Nockerl
 * list speaks.
 *
 * The two list *identities* are deliberately distinct: tasks render
 * as a dense flat **tree** (chevrons, indentation, ticket numbers); notifications
 * as lifted, collapsible **cards**. What they share is the **leading status mark**:
 * the same small status **icon** in both. Its shape says the status, too, so nobody
 * has to tell colors apart.
 *
 * This file therefore provides exactly two shared pieces, and nothing that would
 * collapse the two layouts into one:
 * - [NockerlLeadingStatusMark], the unified leading status mark: a status ICON
 *   at the canonical [NockerlListItemDefaults.LeadingMarkSize], tinted by a
 *   semantic status color. This is the single carrier of a row's status.
 * - [NockerlListItemRow], the row *scaffolding*: a leading-mark slot, a content
 *   slot, and an optional trailing slot, with the canonical leading→content gap
 *   and shared vertical centering. Each list fills [content] with its own
 *   distinct anatomy (ticket # + title + subtask badge for tasks; source badge +
 *   title + time-ago for notifications), so the card-vs-tree identity is fully
 *   preserved: only the leading mark + spacing are unified.
 *
 * Status colors and icons MUST come from the consumer's semantic status
 * mappings over the token palette (e.g. a `statusIcon()` / `statusColor()`
 * pair), never a raw call-site `Color(0x…)` or a hardcoded icon size.
 */
object NockerlListItemDefaults {
    /**
     * Canonical size of the leading status mark across every list: small enough
     * to keep the dense task tree tight, large enough to read a shape (not just a
     * color). Inherited from the task list's original 18dp status icon, now the
     * one shared value so every list marks status identically.
     */
    val LeadingMarkSize: Dp = 18.dp

    /** Canonical gap between the leading status mark and the row content. */
    val LeadingGap: Dp = 10.dp
}

/**
 * The unified **leading status mark**: a status [icon] rendered at the canonical
 * [NockerlListItemDefaults.LeadingMarkSize] and tinted by [tint].
 *
 * This is the shared leading mark every list row uses (Decision 4): an icon, not
 * a color-only dot, so status reads by *shape and* color. The caller supplies the
 * icon and tint from its own semantic status tokens: a task list passes
 * `statusIcon(task.status)` / `statusColor(task.status)`; an inbox passes its
 * notification-status icon + color. So this composable carries no status logic
 * of its own, only the shared geometry.
 *
 * @param icon the status icon (from a semantic `statusIcon`-style mapping).
 * @param tint the status color (from a semantic `statusColor`-style token).
 * @param contentDescription accessibility label for the status (e.g. the status
 *   display name); pass `null` only when an adjacent label already names it.
 * @param modifier optional modifier for the mark.
 * @param size override the mark size; defaults to the canonical shared size.
 */
@Composable
fun NockerlLeadingStatusMark(
    icon: ImageVector,
    tint: Color,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    size: Dp = NockerlListItemDefaults.LeadingMarkSize,
) {
    Icon(
        imageVector = icon,
        contentDescription = contentDescription,
        modifier = modifier.size(size),
        tint = tint,
    )
}

/**
 * Shared row **scaffolding** for the NockerlListItem grammar: a leading status
 * mark, then the row content, with an optional trailing slot, all vertically
 * centered and separated by the canonical [NockerlListItemDefaults.LeadingGap].
 *
 * This unifies the *leading-mark placement and spacing* across lists while
 * leaving each list's body entirely its own: [content] is a [RowScope] the caller
 * fills with whatever its layout needs (a task tree puts a ticket number,
 * title, and subtask badge here; an inbox card puts a source badge, title,
 * time-ago, and chevron here). The card-vs-tree distinction lives in those bodies
 * and in the surfaces that wrap this row, never here.
 *
 * The row applies no padding, height, background, or click of its own: callers
 * supply those via [modifier] so a tree's fixed dense row height and a card's
 * inner padding both keep working unchanged.
 *
 * @param leadingMark the leading status mark, typically a [NockerlLeadingStatusMark].
 * @param modifier outer modifier (height, padding, click) supplied by the caller.
 * @param trailing optional trailing content pinned after [content] (e.g. a chevron).
 * @param content the row body, laid out in a [androidx.compose.foundation.layout.RowScope]
 *   between the leading mark and any [trailing] content.
 */
@Composable
fun NockerlListItemRow(
    leadingMark: @Composable () -> Unit,
    modifier: Modifier = Modifier,
    trailing: (@Composable () -> Unit)? = null,
    content: @Composable androidx.compose.foundation.layout.RowScope.() -> Unit,
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        leadingMark()
        Spacer(modifier = Modifier.width(NockerlListItemDefaults.LeadingGap))
        content()
        trailing?.invoke()
    }
}

/** Marks a [NockerlListItem] so containers like [NockerlCutCard] can draw hairlines between consecutive rows. */
internal data class ListItemParentData(
    val hasOwnDivider: Boolean,
    val enabled: Boolean,
)

private class ListItemParentDataModifier(
    private val data: ListItemParentData,
) : ParentDataModifier {
    override fun Density.modifyParentData(parentData: Any?): Any = data
}

/**
 * A flat list row on a card: an optional leading icon, [primary] and optional [secondary] text,
 * optional [trailing] content (such as a switch, quiet select, count, or button), and an optional
 * navigation [chevron].
 *
 * Mirrors the web `NockerlListItem` for settings and action lists: at least 56dp high (clearing
 * the 48dp touch floor), flat with no per-row border or shadow, and a 1dp `cardHairline` divider
 * when [divider] is `true` (or automatically between consecutive rows inside [NockerlCutCard]).
 *
 * For TalkBack, the whole row merges into one node (including non-interactive trailing text like a
 * count), while interactive trailing controls (a switch, button, icon button, or select) remain
 * separate accessible controls of their own. Status signs, expandable details, and selection checks
 * are not part of this composable yet.
 *
 * @param primary the main text of the row.
 * @param modifier outer modifier.
 * @param secondary an optional smaller line below [primary].
 * @param leadingIcon an optional icon at the start of the row, tinted from the row's state.
 * @param trailing optional content at the end of the row, before any [chevron].
 * @param chevron shows a right-pointing navigation arrow at the end when `true`.
 * @param danger tints [primary] and [leadingIcon] in the error color for destructive actions.
 * @param enabled dims the row and disables [onClick] when `false`; trailing controls manage their own state.
 * @param divider draws a 1dp `cardHairline` along the top edge of the row.
 * @param onClick makes the whole row one clickable button when non-null.
 */
@Composable
fun NockerlListItem(
    primary: String,
    modifier: Modifier = Modifier,
    secondary: String? = null,
    leadingIcon: (@Composable () -> Unit)? = null,
    trailing: (@Composable RowScope.() -> Unit)? = null,
    chevron: Boolean = false,
    danger: Boolean = false,
    enabled: Boolean = true,
    divider: Boolean = false,
    onClick: (() -> Unit)? = null,
) {
    val colors = LocalNockerlColors.current
    val isRtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val source = remember { MutableInteractionSource() }
    val hairline =
        if (enabled) {
            colors.cardHairline
        } else {
            colors.cardHairline.copy(
                alpha =
                    colors.cardHairline.alpha * LIST_ITEM_DISABLED_ALPHA,
            )
        }
    val contentAlpha = if (enabled) 1f else LIST_ITEM_DISABLED_ALPHA
    val leadTint =
        when {
            danger -> colors.statusError
            onClick == null -> colors.onCardMuted
            else -> colors.onCard
        }
    val primaryColor = if (danger) colors.onCardError else colors.onCard

    val interactive =
        if (onClick != null) {
            Modifier
                .ringForKeys(source, corner = 0.dp)
                .clickable(
                    interactionSource = source,
                    indication = if (enabled) LocalIndication.current else null,
                    enabled = enabled,
                    role = Role.Button,
                    onClick = onClick,
                )
        } else {
            Modifier.semantics(mergeDescendants = true) {}
        }

    Row(
        modifier =
            modifier
                .then(ListItemParentDataModifier(ListItemParentData(hasOwnDivider = divider, enabled = enabled)))
                .fillMaxWidth()
                .defaultMinSize(minHeight = LIST_ITEM_MIN_HEIGHT)
                .then(if (divider) Modifier.line(hairline, atTop = true) else Modifier)
                .then(interactive)
                .padding(horizontal = Space.space4),
        horizontalArrangement = Arrangement.spacedBy(Space.space3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (leadingIcon != null) {
            Box(
                modifier = Modifier.size(Space.space5).alpha(contentAlpha),
                contentAlignment = Alignment.Center,
            ) {
                CompositionLocalProvider(LocalContentColor provides leadTint) {
                    leadingIcon()
                }
            }
        }
        Column(
            modifier = Modifier.weight(1f).padding(vertical = Space.space3).alpha(contentAlpha),
            verticalArrangement = Arrangement.spacedBy(Space.space05),
        ) {
            Text(
                text = primary,
                style = MaterialTheme.typography.bodyMedium.withFullLines(),
                fontWeight = NockerlLabelWeight,
                color = primaryColor,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (secondary != null) {
                Text(
                    text = secondary,
                    style = MaterialTheme.typography.bodySmall.withFullLines(),
                    color = colors.onCardMuted,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
        if (trailing != null || chevron) {
            Row(
                modifier = Modifier.padding(vertical = Space.space1),
                horizontalArrangement = Arrangement.spacedBy(Space.space2),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (trailing != null) {
                    CompositionLocalProvider(
                        LocalContentColor provides colors.onCardMuted,
                        LocalTextStyle provides MaterialTheme.typography.bodySmall.withFullLines(),
                        LocalInListItemEnd provides true,
                    ) {
                        trailing()
                    }
                }
                if (chevron) {
                    Icon(
                        imageVector = ThinChevronSign,
                        contentDescription = null,
                        modifier =
                            Modifier
                                .size(LIST_ITEM_CHEVRON)
                                .alpha(contentAlpha)
                                .rotate(if (isRtl) 90f else -90f),
                        tint = colors.onCardMuted,
                    )
                }
            }
        }
    }
}

private val LIST_ITEM_MIN_HEIGHT = 56.dp
private val LIST_ITEM_CHEVRON = 18.dp
private const val LIST_ITEM_DISABLED_ALPHA = 0.55f
