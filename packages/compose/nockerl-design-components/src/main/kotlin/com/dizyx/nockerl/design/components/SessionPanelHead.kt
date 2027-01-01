package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.max
import kotlin.math.min

/**
 * Lays out the panel head according to the panel's own width: below 600dp, [choiceSlot] sits on a full-width row below
 * the title/trailing/start row (and [trailingSlot] wraps below the title if 320dp + large text leaves too little room);
 * from 600dp on, all present items sit on one row with [choiceSlot] at 400dp.
 */
@Composable
internal fun SessionPanelHead(
    titleSlot: @Composable () -> Unit,
    choiceSlot: (@Composable () -> Unit)?,
    trailingSlot: (@Composable () -> Unit)?,
    startSlot: (@Composable () -> Unit)?,
) {
    Layout(
        contents =
            listOf(
                titleSlot,
                { choiceSlot?.invoke() ?: Unit },
                { trailingSlot?.invoke() ?: Unit },
                { startSlot?.invoke() ?: Unit },
            ),
        measurePolicy = SessionPanelHeadLayout,
    )
}

private object SessionPanelHeadLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val title = parts[0].singleOrNull()
        val choice = parts[1].singleOrNull()
        val trailing = parts[2].singleOrNull()
        val start = parts[3].singleOrNull()

        val isWide = width != Int.MAX_VALUE && width >= PANEL_WIDE.dp.roundToPx()
        val padTop = (if (isWide) Space.space3 else HEAD_TOP_NARROW).roundToPx()
        val padSide = (if (isWide) Space.space5 else HEAD_SIDE_NARROW).roundToPx()
        val colGap = (if (isWide) Space.space5 else Space.space3).roundToPx()
        val rowGap = HEAD_ROW_GAP.roundToPx()
        val innerW = width.without(padSide * 2)

        if (isWide) {
            return arrangeWide(title, choice, trailing, start, width, innerW, padTop, padSide, colGap)
        }
        return arrangeNarrow(title, choice, trailing, start, width, innerW, padTop, padSide, colGap, rowGap)
    }

    private fun Density.arrangeWide(
        title: Part?,
        choice: Part?,
        trailing: Part?,
        start: Part?,
        width: Int,
        innerW: Int,
        padTop: Int,
        padSide: Int,
        colGap: Int,
    ): IntSize {
        start?.fit(innerW)
        trailing?.fit(innerW.without((start?.width ?: 0) + if (start != null) colGap else 0))
        val usedByEnd =
            (start?.width ?: 0) +
                (trailing?.width ?: 0) +
                (if (start != null && trailing != null) colGap else 0)
        val beforeChoice =
            if (choice != null) {
                val maxChoice =
                    innerW.without(
                        usedByEnd + (if (usedByEnd > 0) colGap else 0) + MIN_TITLE_WIDE.roundToPx() + colGap,
                    )
                val targetChoice = min(CHOICE_WIDE.roundToPx(), max(0, maxChoice))
                choice.across(targetChoice)
                choice.width + colGap
            } else {
                0
            }
        val rightTotal = beforeChoice + usedByEnd + if (usedByEnd > 0) colGap else 0
        title?.across(innerW.without(rightTotal))

        val rowH = maxOf(title?.height ?: 0, choice?.height ?: 0, trailing?.height ?: 0, start?.height ?: 0)
        var x = padSide
        if (title != null) {
            title.at(x, padTop + (rowH - title.height) / 2)
            x += title.width + colGap
        }
        if (choice != null) {
            choice.at(x, padTop + (rowH - choice.height) / 2)
            x += choice.width + colGap
        }
        if (trailing != null) {
            trailing.at(x, padTop + (rowH - trailing.height) / 2)
        }
        if (start != null) {
            start.at(padSide + innerW - start.width, padTop + (rowH - start.height) / 2)
        }
        return IntSize(width, padTop + rowH)
    }

    private fun Density.arrangeNarrow(
        title: Part?,
        choice: Part?,
        trailing: Part?,
        start: Part?,
        width: Int,
        innerW: Int,
        padTop: Int,
        padSide: Int,
        colGap: Int,
        rowGap: Int,
    ): IntSize {
        start?.fit(innerW)
        val startTakes = if (start != null) start.width + colGap else 0
        val trailingMax = innerW.without(startTakes)
        val trailingWanted = trailing?.wanted ?: 0
        val trailingFitsBeside =
            trailing != null &&
                (
                    innerW == Int.MAX_VALUE ||
                        innerW - startTakes - trailingWanted - colGap >= MIN_TITLE_NARROW.roundToPx()
                )

        if (trailing != null) {
            if (trailingFitsBeside) trailing.fit(trailingMax) else trailing.fit(innerW)
        }
        val row1EndTakes = startTakes + if (trailingFitsBeside) trailing.width + colGap else 0
        title?.across(innerW.without(row1EndTakes))

        val row1H =
            maxOf(
                title?.height ?: 0,
                if (trailingFitsBeside) trailing.height else 0,
                start?.height ?: 0,
            )
        var y = padTop
        title?.at(padSide, y + (row1H - title.height) / 2)
        if (trailingFitsBeside) {
            val tx =
                if (innerW == Int.MAX_VALUE) {
                    padSide + (title?.width ?: 0) + colGap
                } else {
                    padSide + innerW - startTakes - trailing.width
                }
            trailing.at(tx, y + (row1H - trailing.height) / 2)
        }
        if (start != null) {
            val sx =
                if (innerW == Int.MAX_VALUE) {
                    padSide + (title?.width ?: 0) + colGap +
                        if (trailingFitsBeside) trailing.width + colGap else 0
                } else {
                    padSide + innerW - start.width
                }
            start.at(sx, y + (row1H - start.height) / 2)
        }
        y += row1H

        if (trailing != null && !trailingFitsBeside) {
            y += Space.space2.roundToPx()
            trailing.at(padSide, y)
            y += trailing.height
        }
        if (choice != null) {
            y += rowGap
            choice.across(innerW)
            choice.at(padSide, y)
            y += choice.height
        }
        val totalW =
            if (width == Int.MAX_VALUE) {
                padSide * 2 + maxOf((title?.width ?: 0) + row1EndTakes, choice?.width ?: 0, trailing?.width ?: 0)
            } else {
                width
            }
        return IntSize(totalW, y)
    }
}

private val HEAD_TOP_NARROW = 10.dp
private val HEAD_SIDE_NARROW = 14.dp
private val HEAD_ROW_GAP = 14.dp
private val CHOICE_WIDE = 400.dp
private val MIN_TITLE_WIDE = 72.dp
private val MIN_TITLE_NARROW = 96.dp
