package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import kotlin.math.max
import kotlin.math.min

/**
 * From 620 on, all groups stand beside each other, and in each of them all of its projects. The ones without a group are at
 * the end.
 *
 * @param isFull there is so much room that each group is as wide as it wants.
 * @param hasKeys somebody has a keyboard, and can type without the search.
 */
@Composable
internal fun FilterGroups(
    holds: FilterHolds,
    isFull: Boolean,
    hasKeys: Boolean,
) {
    val all = holds.state.columns
    val beside = min(all.size, COLUMNS)
    // Three groups have two columns each. From four on, each has only one.
    val each = max(1, columnsNow() / beside)
    val heads = remember(all.size) { all.indices.map(::rowAt) }
    val lines = remember(all.size) { all.indices.map(::rowAt) }
    val find = Modifier.movesWith(heads[beside - 1], holds.motion)
    Layout(
        contents =
            listOf(
                {
                    all.forEachIndexed { i, (group, its) ->
                        Box(Modifier.asRow(heads[i], holds.motion).height(FINGER_HIGH.grownWith(24.sp))) {
                            if (group != null) GroupHead(group, its.size.takeIf { isFull }, holds, heads[i])
                        }
                    }
                },
                { FindField(holds, if (hasKeys) "Just type" else "Find", isAlone = false, modifier = find) },
                { all.forEachIndexed { i, (_, its) -> Lines(its, each, isFull, holds, lines[i]) } },
            ),
        modifier = Modifier.fillMaxWidth().padding(bottom = 12.dp),
        measurePolicy = remember(beside, isFull) { GroupsLayout(beside, isFull) },
    )
}

/** The last group comes first. */
private fun rowAt(column: Int) = FilterRow(turn = 2.4 - column % COLUMNS * 0.2)

@Composable
private fun GroupHead(
    group: NockerlFilterGroup,
    count: Int?,
    holds: FilterHolds,
    row: FilterRow,
) {
    val item = remember(row, group.id) { FilterItem(FilterPick(FilterWhat.GROUP, group.id), row) }
    val style = lightStyle(24.sp, 40.sp).copy(fontWeight = FontWeight.ExtraLight)
    FilterName(group.label, item, holds, style, LocalNockerlColors.current.onChrome, count = count)
}

/** All projects of a group. */
@Composable
private fun Lines(
    projects: List<FilterProject>,
    columns: Int,
    isFull: Boolean,
    holds: FilterHolds,
    row: FilterRow,
) = FilterGrid(
    columns,
    if (isFull) GridColumns.Natural else GridColumns.Equal,
    Modifier.asRow(row, holds.motion),
) {
    for (project in projects) {
        key(project.id) {
            val item = remember(row) { FilterItem(FilterPick(FilterWhat.PROJECT, project.id), row) }
            FilterLine(project, item, holds, isFull)
        }
    }
}
