package com.dizyx.nockerl.design.components

import androidx.compose.foundation.border
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onPlaced
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorder
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import kotlinx.coroutines.flow.first
import kotlin.math.roundToInt

/** An option, as it stands in the open list. */
internal data class SelectRow(
    val label: String,
    val icon: ImageVector?,
    val secondary: String?,
    val enabled: Boolean = true,
)

/**
 * The open list of a select, in a window of its own.
 *
 * @param chosen which one of the [rows] is chosen, or -1.
 * @param field how wide the field is, in pixels.
 * @param shown how much of the list is there, from 0 to 1.
 * @param onChoose somebody has chosen the row with this number.
 */
@Composable
internal fun SelectWindow(
    rows: List<SelectRow>,
    chosen: Int,
    isOpen: Boolean,
    field: Int,
    placing: MenuPlacing,
    shown: () -> Float,
    onLeave: () -> Unit,
    onChoose: (Int) -> Unit,
) {
    // The keys go through the list of a select as they go through a menu.
    val items =
        remember(rows) {
            rows.mapIndexed { at, row ->
                NockerlMenuItem("$at", row.label, row.icon, enabled = row.enabled, kind = NockerlMenuItemKind.RADIO)
            }
        }
    val use =
        MenuUse(
            state = remember { MenuListState() },
            checks = MenuChecks(on = emptySet(), radio = "$chosen", current = null),
            choose = {
                val at = it.id.toInt()
                if (rows.getOrNull(at)?.enabled == true) onChoose(at)
            },
            isThere = isOpen,
            first = "$chosen",
        )
    MenuWindow(items, use, placing, shown, onLeave, field) {
        val middle = remember { mutableIntStateOf(0) }
        val hasIcons = rows.any { it.icon != null }
        Column(modifier = Modifier.selectableGroup()) {
            for ((at, item) in items.withIndex()) {
                val place = if (at == chosen) Modifier.onPlaced { middle.intValue = it.middleInParent() } else Modifier
                key(item.id) { SelectOption(item, rows[at].secondary, hasIcons, use, place) }
            }
        }
        // A long list begins where the chosen one is, with others above and below it.
        LaunchedEffect(use.state) {
            snapshotFlow { placing.high }.first { it > 0 }
            withFrameNanos {}
            use.state.scroll.run { scrollTo(middle.intValue - viewportSize / 2) }
        }
    }
}

private fun LayoutCoordinates.middleInParent(): Int = positionInParent().y.roundToInt() + size.height / 2

@Composable
private fun SelectOption(
    item: NockerlMenuItem,
    secondary: String?,
    hasIcons: Boolean,
    use: MenuUse,
    modifier: Modifier,
) {
    val colors = LocalNockerlColors.current
    val way = remember(item.id) { listOf(item.id) }
    val touches = remember { MutableInteractionSource() }
    val isChosen = use.checks.isOn(item)
    val canChoose = item.enabled && use.isThere
    val outline = colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection)
    Row(
        modifier =
            modifier
                .focusRequester(use.state.focusOf(way))
                .onFocusChanged { use.state.reaches(way, it.isFocused) }
                .fillMaxWidth()
                .clip(NockerlControlShape)
                .then(if (item.enabled) Modifier else Modifier.alpha(DISABLED_OPTION_ALPHA))
                .then(
                    if (isChosen) {
                        Modifier.border(
                            NockerlBorder.widthSelection,
                            outline,
                            NockerlControlShape,
                        )
                    } else {
                        Modifier
                    },
                ).menuGround(touches, item.enabled && touches.isMarked())
                .selectable(isChosen, touches, null, canChoose, Role.RadioButton) { use.choose(item) }
                .defaultMinSize(minHeight = Space.space12)
                .padding(horizontal = NockerlBorder.widthSelection + Space.space3, vertical = Space.space2),
        horizontalArrangement = Arrangement.spacedBy(Space.space3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val sign = SIGN.grownWith(FontSize.size14)
        if (item.icon != null) {
            Icon(item.icon, contentDescription = null, Modifier.size(sign), tint = colors.onCardMuted)
        } else if (hasIcons) {
            // A name without a sign begins where the others begin.
            Spacer(Modifier.size(sign))
        }
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Space.space05)) {
            Text(
                text = item.label,
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = NockerlLabelWeight,
                color = if (isChosen) colors.accentPrimary else colors.onCard,
            )
            secondary?.let { Text(text = it, style = MaterialTheme.typography.bodySmall, color = colors.onCardMuted) }
        }
        if (isChosen) Icon(CheckSign, contentDescription = null, Modifier.size(sign), tint = colors.accentPrimary)
    }
}

/** The signs before the names, and the check. */
private val SIGN = 18.dp

/** Matches the web `.nk-opt--disabled` opacity so disabled rows read as the same gray on both platforms. */
private const val DISABLED_OPTION_ALPHA = 0.5f
