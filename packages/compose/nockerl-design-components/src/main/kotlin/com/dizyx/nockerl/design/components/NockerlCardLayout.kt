package com.dizyx.nockerl.design.components

import android.view.View
import androidx.compose.foundation.layout.RowScope
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.HorizontalAlignmentLine
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.Measured
import androidx.compose.ui.node.LayoutModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.ParentDataModifierNode
import androidx.compose.ui.platform.InspectorInfo
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space

/**
 * Holds the [View] of the card head or foot currently hosting compact controls ([NockerlIconButton],
 * [NockerlButton]). Comparing against [LocalView] ensures dialogs, bottom sheets, menus, and popups opened
 * from inside `actions` or `foot` (which live in their own window) do not inherit card-chrome touch bleeding.
 */
internal val LocalInCardChrome = staticCompositionLocalOf<View?> { null }

/** Whether the caller is directly inside a card head or foot in the same window. */
@Composable
internal fun isInCardChrome(): Boolean {
    val host = LocalInCardChrome.current
    return host != null && host === LocalView.current
}

/** Horizontal touch-target overhang beyond a control's visual edges, read by [CardActionsRow]. */
internal data class TouchOverhangData(
    val start: Dp,
    val end: Dp,
)

internal fun Modifier.touchOverhang(
    start: Dp,
    end: Dp,
): Modifier = then(TouchOverhangElement(start, end))

private data class TouchOverhangElement(
    val start: Dp,
    val end: Dp,
) : ModifierNodeElement<TouchOverhangNode>() {
    override fun create() = TouchOverhangNode(start, end)

    override fun update(node: TouchOverhangNode) {
        node.start = start
        node.end = end
    }

    override fun InspectorInfo.inspectableProperties() {
        name = "touchOverhang"
        properties["start"] = start
        properties["end"] = end
    }
}

private class TouchOverhangNode(
    var start: Dp,
    var end: Dp,
) : Modifier.Node(),
    ParentDataModifierNode {
    override fun Density.modifyParentData(parentData: Any?): Any = TouchOverhangData(start, end)
}

/**
 * Keeps the child's full 48dp touch target vertically (centered) while reporting [visualHeight] to the
 * surrounding layout and intrinsics, so buttons in a card head or foot bleed into the bar's padding rather
 * than making the bar taller. When font scaling pushes the control past 48dp, its real height is preserved.
 */
internal fun Modifier.bleedTouchVertically(visualHeight: Dp): Modifier = then(BleedTouchVerticallyElement(visualHeight))

private data class BleedTouchVerticallyElement(
    val visualHeight: Dp,
) : ModifierNodeElement<BleedTouchVerticallyNode>() {
    override fun create() = BleedTouchVerticallyNode(visualHeight)

    override fun update(node: BleedTouchVerticallyNode) {
        node.visualHeight = visualHeight
    }

    override fun InspectorInfo.inspectableProperties() {
        name = "bleedTouchVertically"
        properties["visualHeight"] = visualHeight
    }
}

private class BleedTouchVerticallyNode(
    var visualHeight: Dp,
) : Modifier.Node(),
    LayoutModifierNode {
    override fun MeasureScope.measure(
        measurable: Measurable,
        constraints: Constraints,
    ): MeasureResult {
        val minTouch = CARD_TOUCH_FLOOR.roundToPx()
        val touchMaxH =
            if (constraints.maxHeight == Constraints.Infinity) {
                Constraints.Infinity
            } else {
                maxOf(constraints.maxHeight, minTouch)
            }
        val placeable = measurable.measure(constraints.copy(minHeight = 0, maxHeight = touchMaxH))
        val takes = reportedHeight(placeable.height)
        return layout(placeable.width, takes) {
            placeable.place(0, (takes - placeable.height) / 2)
        }
    }

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = reportedHeight(measurable.minIntrinsicHeight(width))

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurable: IntrinsicMeasurable,
        width: Int,
    ): Int = reportedHeight(measurable.maxIntrinsicHeight(width))

    private fun Density.reportedHeight(measured: Int): Int {
        val minTouch = CARD_TOUCH_FLOOR.roundToPx()
        return if (measured > minTouch) measured else visualHeight.roundToPx().coerceAtMost(measured)
    }
}

/**
 * Lays out card head actions so each button keeps its full 48dp touch width while any trailing icon-button
 * overhang extends into the head's 16dp end padding. Icon buttons therefore center 32dp from the inner edge
 * (matching web) and text buttons end 16dp from the inner edge.
 */
@Composable
internal fun CardActionsRow(content: @Composable RowScope.() -> Unit) {
    CompositionLocalProvider(LocalInCardChrome provides LocalView.current) {
        Layout(
            content = { CardActionsScope.content() },
            measurePolicy = CardActionsLayout,
        )
    }
}

private object CardActionsScope : RowScope {
    override fun Modifier.weight(
        weight: Float,
        fill: Boolean,
    ): Modifier = this

    override fun Modifier.align(alignment: Alignment.Vertical): Modifier = this

    override fun Modifier.alignBy(alignmentLine: HorizontalAlignmentLine): Modifier = this

    override fun Modifier.alignByBaseline(): Modifier = this

    override fun Modifier.alignBy(alignmentLineBlock: (Measured) -> Int): Modifier = this
}

private object CardActionsLayout : MeasurePolicy {
    private fun Density.gapsAndEnd(
        items: List<IntrinsicMeasurable>,
        widths: List<Int>,
    ): Pair<List<Int>, Int> {
        val baseGap = Space.space1.roundToPx()
        val gaps =
            if (items.size <= 1) {
                emptyList()
            } else {
                List(items.size - 1) { i ->
                    val right = (items[i].parentData as? TouchOverhangData)?.end?.roundToPx() ?: 0
                    val left = (items[i + 1].parentData as? TouchOverhangData)?.start?.roundToPx() ?: 0
                    (baseGap - right - left).coerceAtLeast(0)
                }
            }
        val lastEnd = (items.lastOrNull()?.parentData as? TouchOverhangData)?.end?.roundToPx() ?: 0
        val rawW = widths.sum() + gaps.sum()
        return gaps to (rawW - lastEnd).coerceAtLeast(0)
    }

    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        if (measurables.isEmpty()) return layout(0, 0) {}
        val childConstraints = constraints.copy(minWidth = 0, minHeight = 0)
        val placeables = measurables.map { it.measure(childConstraints) }
        val (gaps, reportedW) = gapsAndEnd(measurables, placeables.map { it.width })
        val totalH = placeables.maxOf { it.height }
        val finalW = reportedW.coerceIn(constraints.minWidth, constraints.maxWidth)
        val finalH = totalH.coerceIn(constraints.minHeight, constraints.maxHeight)
        return layout(finalW, finalH) {
            var x = 0
            placeables.forEachIndexed { i, p ->
                p.placeRelative(x, (finalH - p.height) / 2)
                x += p.width + (gaps.getOrNull(i) ?: 0)
            }
        }
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = gapsAndEnd(measurables, measurables.map { it.minIntrinsicWidth(height) }).second

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(
        measurables: List<IntrinsicMeasurable>,
        height: Int,
    ): Int = gapsAndEnd(measurables, measurables.map { it.maxIntrinsicWidth(height) }).second

    override fun IntrinsicMeasureScope.minIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = measurables.maxOfOrNull { it.minIntrinsicHeight(width) } ?: 0

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(
        measurables: List<IntrinsicMeasurable>,
        width: Int,
    ): Int = measurables.maxOfOrNull { it.maxIntrinsicHeight(width) } ?: 0
}

/**
 * Arranges head + optional panel. When the card is stretched taller than its natural height (for example in a
 * grid row with [androidx.compose.foundation.layout.IntrinsicSize.Min]), the panel receives the remaining min
 * height so its foot stays pinned to the bottom edge.
 */
internal class CardOuterLayout(
    private val stretchPanel: Boolean,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val head = parts[0].single().across(width)
        val panel = parts[1].singleOrNull()
        if (panel == null) {
            head.at(0, 0)
            return IntSize(head.width, head.height.coerceIn(high))
        }
        val minPanel = if (stretchPanel) (high.first - head.height).coerceAtLeast(0) else 0
        val maxPanel =
            if (high.last == Constraints.Infinity) {
                Constraints.Infinity
            } else {
                (high.last - head.height).coerceAtLeast(0)
            }
        val measuredPanel =
            if (width == Constraints.Infinity) {
                panel.fit(width)
            } else {
                panel.across(width, minPanel.coerceAtMost(maxPanel)..maxPanel)
            }
        head.at(0, 0)
        measuredPanel.at(0, head.height)
        val totalW = maxOf(head.width, measuredPanel.width)
        val totalH = (head.height + measuredPanel.height).coerceIn(high)
        return IntSize(totalW, totalH)
    }
}

/** Arranges body + optional foot inside the card panel, pinning the foot to the lower edge when stretched. */
internal object CardPanelLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val body = parts[0].singleOrNull()
        val foot = parts[1].singleOrNull()
        val measuredFoot = foot?.let { if (width == Constraints.Infinity) it.fit(width) else it.across(width) }
        val footH = measuredFoot?.height ?: 0
        val bodyMax =
            if (high.last == Constraints.Infinity) {
                Constraints.Infinity
            } else {
                (high.last - footH).coerceAtLeast(0)
            }
        val measuredBody =
            body?.let {
                if (width == Constraints.Infinity) it.fit(width) else it.across(width, 0..bodyMax)
            }
        val bodyH = measuredBody?.height ?: 0
        val totalW = maxOf(measuredBody?.width ?: 0, measuredFoot?.width ?: 0)
        val totalH = (bodyH + footH).coerceIn(high)
        measuredBody?.at(0, 0)
        measuredFoot?.at(0, totalH - footH)
        return IntSize(totalW, totalH)
    }
}

/**
 * Arranges the card head: optional 32dp inset icon, title + optional count badge and muted note, trailing
 * actions, and trailing chevron. Wraps actions onto a second row (end-aligned) when a single row would
 * squeeze the title below a readable width, while keeping intrinsics exact for `IntrinsicSize.Min`.
 */
internal object CardHeaderLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val padH = Space.space4.roundToPx()
        val padV = Space.space3.roundToPx()
        val gap = Space.space3.roundToPx()
        val titleGap = Space.space2.roundToPx()
        val noteGap = Space.space05.roundToPx()
        val minHeadH = CARD_HEAD_MIN_HEIGHT.roundToPx()
        val minTitleRoom = CARD_TITLE_MIN_ROOM.roundToPx()

        val innerW = width.without(2 * padH)
        val icon = parts[0].singleOrNull()?.fit(innerW)
        val title = parts[1].single()
        val count = parts[2].singleOrNull()?.fit(innerW)
        val note = parts[3].singleOrNull()
        val actions = parts[4].singleOrNull()?.fit(innerW)
        val chevron = parts[5].singleOrNull()?.fit(innerW)

        val iconSpace = if (icon != null) icon.width + gap else 0
        val countSpace = if (count != null) titleGap + count.width else 0
        val chevSpace = if (chevron != null) gap + chevron.width else 0
        val actToChevGap = if (actions != null && chevron != null) titleGap else 0
        val endOneRowW =
            when {
                actions != null && chevron != null -> actions.width + actToChevGap + chevron.width
                actions != null -> actions.width
                chevron != null -> chevron.width
                else -> 0
            }
        val endOneRowSpace = if (endOneRowW > 0) gap + endOneRowW else 0

        val oneRowTitleRoom = innerW.without(iconSpace + endOneRowSpace)
        val minNeeded = minOf(title.wanted + countSpace, minTitleRoom)
        val wrapsActions = actions != null && width != Constraints.Infinity && oneRowTitleRoom < minNeeded

        val titleRoom = if (wrapsActions) innerW.without(iconSpace + chevSpace) else oneRowTitleRoom
        title.fit(titleRoom.without(countSpace))
        note?.fit(titleRoom)

        val titleRowH = maxOf(title.height, count?.height ?: 0)
        val titleRowW = title.width + if (count != null) titleGap + count.width else 0
        val textBlockH = titleRowH + if (note != null) noteGap + note.height else 0
        val textBlockW = maxOf(titleRowW, note?.width ?: 0)

        val row1ContentH =
            if (wrapsActions) {
                maxOf(icon?.height ?: 0, textBlockH, chevron?.height ?: 0)
            } else {
                maxOf(icon?.height ?: 0, textBlockH, actions?.height ?: 0, chevron?.height ?: 0)
            }

        val wantedW =
            2 * padH +
                if (wrapsActions) {
                    maxOf(iconSpace + textBlockW + chevSpace, actions.width)
                } else {
                    iconSpace + textBlockW + endOneRowSpace
                }
        val totalW = if (width == Constraints.Infinity) wantedW else width

        val row1H = if (wrapsActions) row1ContentH else maxOf(row1ContentH, minHeadH - 2 * padV)
        val row1Top = padV

        var x = padH
        if (icon != null) {
            icon.at(x, row1Top + (row1H - icon.height) / 2)
            x += icon.width + gap
        }

        val textTop = row1Top + (row1H - textBlockH) / 2
        title.at(x, textTop + (titleRowH - title.height) / 2)
        count?.at(x + title.width + titleGap, textTop + (titleRowH - count.height) / 2)
        note?.at(x, textTop + titleRowH + noteGap)

        if (!wrapsActions) {
            var endX = totalW - padH
            if (chevron != null) {
                endX -= chevron.width
                chevron.at(endX, row1Top + (row1H - chevron.height) / 2)
                endX -= actToChevGap
            }
            if (actions != null) {
                endX -= actions.width
                actions.at(endX, row1Top + (row1H - actions.height) / 2)
            }
            return IntSize(totalW, maxOf(minHeadH, row1H + 2 * padV))
        }

        if (chevron != null) {
            chevron.at(totalW - padH - chevron.width, row1Top + (row1H - chevron.height) / 2)
        }
        val row2Top = row1Top + row1H + titleGap
        actions.at((totalW - padH - actions.width).coerceAtLeast(padH), row2Top)
        return IntSize(totalW, maxOf(minHeadH, row2Top + actions.height + padV))
    }
}

internal val CARD_TOUCH_FLOOR = 48.dp
private val CARD_HEAD_MIN_HEIGHT = 56.dp
private val CARD_TITLE_MIN_ROOM = 112.dp
