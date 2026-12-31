package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.constrainWidth
import com.dizyx.nockerl.design.tokens.FontSize
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlEyebrow
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import java.util.Locale
import kotlin.math.roundToInt

/** What all entries of a menu have in common. */
internal class MenuUse(
    val state: MenuListState,
    val checks: MenuChecks,
    /** Somebody has chosen this one. */
    val choose: (NockerlMenuItem) -> Unit,
    /** While the menu goes away, nobody can choose anything any more. */
    val isThere: Boolean,
    /** The `id` of the entry that the keyboard begins on. Without one, it is the first that somebody can choose. */
    val first: String? = null,
)

/**
 * The entries of a menu, or of the list that one of them opens below itself.
 *
 * @param before the entries around this list. The menu itself has none.
 * @param start so far from the edge its first column begins.
 * @param isSeen `false` for a list that is closed. Its entries are there, so that the menu is as wide as it has to be from the
 *   beginning, but nobody comes to them.
 */
@Composable
internal fun MenuEntries(
    items: List<NockerlMenuItem>,
    use: MenuUse,
    before: List<String> = emptyList(),
    isSeen: Boolean = true,
    start: Dp = Space.space3,
) {
    val hasChecks = use.checks.haveRoomIn(items)
    val hasIcons = items.any { it.icon != null }
    val columns = MenuColumns(start, hasChecks, hasIcons, areOne = LocalOneColumn.current && hasChecks && hasIcons)
    for (item in items) {
        key(item.id) {
            val way = remember(before, item.id) { before + item.id }
            if (item.dividerAbove) {
                HorizontalDivider(
                    modifier = Modifier.padding(horizontal = Space.space2, vertical = Space.space1),
                    color = LocalNockerlColors.current.cardHairline,
                )
            }
            item.sectionAbove?.let { MenuHeading(it) }
            MenuEntry(item, way, use, isSeen, columns)
            if (item.submenu.isNotEmpty()) {
                val isOpen = isSeen && use.state.isOpen(way)
                // Its words begin a step further in than the ones of its entry.
                MenuSublist(isOpen, use.state) {
                    MenuEntries(item.submenu, use, way, isOpen, columns.words() + Space.space4)
                }
            }
        }
    }
}

@Composable
private fun MenuHeading(words: String) =
    Text(
        text = words.uppercase(),
        modifier =
            Modifier
                .padding(start = Space.space3, top = Space.space3, end = Space.space3, bottom = Space.space1)
                .clearAndSetSemantics {
                    contentDescription = words
                    heading()
                },
        style = NockerlEyebrow,
        color = LocalNockerlColors.current.onCardMuted,
    )

@Composable
private fun MenuEntry(
    item: NockerlMenuItem,
    way: List<String>,
    use: MenuUse,
    isSeen: Boolean,
    columns: MenuColumns,
) {
    val colors = LocalNockerlColors.current
    val touches = remember { MutableInteractionSource() }
    val isMarked = touches.isMarked()
    val isOn = use.checks.isOn(item)
    val ink =
        when {
            !item.enabled -> colors.onCardMuted
            item.danger -> colors.onCardError
            else -> colors.onCard
        }
    val signInk =
        when {
            !item.enabled -> colors.onCardMuted
            item.danger -> colors.statusError
            isMarked -> colors.accentPrimary
            else -> colors.onCardMuted
        }
    Row(
        modifier =
            Modifier
                .focusRequester(use.state.focusOf(way))
                .onFocusChanged { use.state.reaches(way, it.isFocused) }
                .fillMaxWidth()
                .clip(NockerlControlShape)
                .menuGround(touches, isMarked, item.danger)
                .menuButton(item, way, use, isOn, isSeen, touches)
                .defaultMinSize(minHeight = Space.space12)
                .padding(start = columns.start, end = Space.space3)
                .padding(vertical = Space.space2),
        horizontalArrangement = Arrangement.spacedBy(Space.space3),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (columns.hasChecks && !(columns.areOne && item.icon != null)) {
            MenuSign(CheckSign.takeIf { isOn }, colors.accentPrimary)
        }
        if (columns.hasIcons && !(columns.areOne && item.icon == null)) MenuSign(item.icon, signInk)
        Text(
            text = item.label,
            // Only as wide as the words. From right to left, words of another language begin at the right then, too.
            modifier = Modifier.weight(1f).wrapContentWidth(Alignment.Start),
            style = MaterialTheme.typography.bodyMedium,
            fontWeight = NockerlLabelWeight,
            color = ink,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
        item.shortcut?.let {
            Text(
                text = it,
                style = MaterialTheme.typography.bodySmall.nockerlMono(),
                color = colors.onCardMuted,
                maxLines = 1,
            )
        }
        item.count?.let {
            Text(
                text = "%,d".format(Locale.US, it),
                modifier = Modifier.padding(end = Space.space1),
                style = MaterialTheme.typography.bodyMedium,
                fontWeight = FontWeight.Light,
                color = if (item.enabled) colors.accentPrimary else ink,
                maxLines = 1,
            )
        }
        if (item.submenu.isNotEmpty()) MenuArrow(isSeen && use.state.isOpen(way))
    }
}

/** For a menu in which no entry has both: its checks and its signs stand in one column. */
internal val LocalOneColumn = staticCompositionLocalOf { false }

/**
 * What stands before the words of a list: checks, signs, both or nothing. So all of its words stand in line.
 *
 * @property areOne both stand in the same column.
 */
private class MenuColumns(
    val start: Dp,
    val hasChecks: Boolean,
    val hasIcons: Boolean,
    val areOne: Boolean,
) {
    /** So far from the edge the words begin. */
    @Composable
    fun words(): Dp = start + (signWide() + Space.space3) * listOf(hasChecks, hasIcons && !areOne).count { it }
}

@Composable
private fun signWide(): Dp = Space.space5.grownWith(FontSize.size14)

/** A sign in a column of its own. Without a sign, the column stays empty. */
@Composable
private fun MenuSign(
    sign: ImageVector?,
    ink: Color,
) {
    val wide = signWide()
    if (sign == null) {
        Box(modifier = Modifier.width(wide))
    } else {
        Icon(imageVector = sign, contentDescription = null, modifier = Modifier.size(wide), tint = ink)
    }
}

/** It points down as long as the list below is closed, as on every card that opens. */
@Composable
private fun MenuArrow(isOpen: Boolean) {
    val turn by animateFloatAsState(
        targetValue = if (isOpen) 180f else 0f,
        animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
        label = "nockerlMenuArrow",
    )
    Icon(
        imageVector = ChevronSign,
        contentDescription = null,
        modifier = Modifier.size(Space.space4.grownWith(FontSize.size14)).rotate(turn),
        tint = LocalNockerlColors.current.onCardMuted,
    )
}

/** Below the finger, below the mouse, or reached with the keyboard. */
@Composable
internal fun InteractionSource.isMarked(): Boolean {
    val isPressed by collectIsPressedAsState()
    val isHovered by collectIsHoveredAsState()
    val isFocused by collectIsFocusedAsState()
    return isPressed || isHovered || isFocused
}

/** A soft ground for the marked entry. The keyboard also gets a ring, because the ground alone is too quiet for that. */
@Composable
internal fun Modifier.menuGround(
    touches: InteractionSource,
    isMarked: Boolean,
    isDanger: Boolean = false,
): Modifier {
    val colors = LocalNockerlColors.current
    val isFocused by touches.collectIsFocusedAsState()
    val ground =
        when {
            !isMarked -> Color.Transparent
            isDanger -> colors.statusError.copy(alpha = DANGER_GROUND)
            else -> colors.accentPrimarySoft
        }
    val ring = if (isFocused) Modifier.border(Space.space05, colors.accentPrimary, NockerlControlShape) else Modifier
    return background(ground).then(ring)
}

/** What a tap does here, and what a screen reader says about it. */
private fun Modifier.menuButton(
    item: NockerlMenuItem,
    way: List<String>,
    use: MenuUse,
    isOn: Boolean,
    isSeen: Boolean,
    touches: MutableInteractionSource,
): Modifier {
    val canBeChosen = item.enabled && isSeen && use.isThere
    val choose = { use.choose(item) }
    return when {
        item.submenu.isNotEmpty() ->
            semantics { stateDescription = if (use.state.isOpen(way)) "Expanded" else "Collapsed" }
                .clickable(touches, null, canBeChosen, role = Role.Button) { use.state.change(way) }
        item.kind == NockerlMenuItemKind.CHECKBOX ->
            toggleable(isOn, touches, null, canBeChosen, Role.Checkbox) { choose() }
        item.kind == NockerlMenuItemKind.RADIO ->
            selectable(isOn, touches, null, canBeChosen, Role.RadioButton, choose)
        else ->
            semantics { if (isOn) selected = true }
                .clickable(touches, null, canBeChosen, role = Role.Button, onClick = choose)
    }
}

/** The list of an entry, which opens below it. While it is closed, it only says how wide it will be. */
@Composable
private fun MenuSublist(
    isOpen: Boolean,
    state: MenuListState,
    content: @Composable () -> Unit,
) {
    val entry = with(LocalDensity.current) { Space.space12.toPx() }
    val before = remember { intArrayOf(0) }
    val part =
        animateFloatAsState(
            targetValue = if (isOpen) 1f else 0f,
            animationSpec = tween(NockerlMotionDuration.baseMs, easing = NockerlMotionEasing.standard),
            label = "nockerlMenuList",
        )
    Layout(
        content = content,
        modifier =
            Modifier
                .clipToBounds()
                .onGloballyPositioned {
                    // Only while it opens. After that, somebody can scroll wherever he wants.
                    if (it.size.height > before[0]) state.keepsInSight(it, entry)
                    before[0] = it.size.height
                }.then(if (isOpen) Modifier else Modifier.clearAndSetSemantics {}),
        measurePolicy = remember(isOpen) { SublistMeasure(isOpen) { part.value } },
    )
}

/**
 * As high as it is open. To whoever asks beforehand it says how high it will be in the end, so that the window of the menu gets
 * its new size only once.
 */
private class SublistMeasure(
    private val isOpen: Boolean,
    private val part: () -> Float,
) : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val rows = measurables.map { it.measure(constraints.copy(minHeight = 0, maxHeight = Constraints.Infinity)) }
        val high = (rows.sumOf { it.height } * part()).roundToInt()
        return layout(constraints.constrainWidth(rows.maxOfOrNull { it.width } ?: 0), high) {
            if (high == 0) return@layout
            rows.fold(0) { y, row -> (y + row.height).also { row.place(0, y) } }
        }
    }

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = measurables.maxOfOrNull { it.maxIntrinsicWidth(height) } ?: 0

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = measurables.maxOfOrNull { it.minIntrinsicWidth(height) } ?: 0

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = if (isOpen || part() > 0f) measurables.sumOf { it.maxIntrinsicHeight(width) } else 0

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = maxIntrinsicHeight(measurables, width)
}

/** How strong the red ground of an entry is that takes something away. */
private const val DANGER_GROUND = 0.14f
