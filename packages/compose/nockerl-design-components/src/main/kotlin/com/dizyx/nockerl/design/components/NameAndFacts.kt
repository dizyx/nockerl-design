package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.Space

/**
 * The name of a file, what is known about it, and the copy button at the right. The facts stand behind the name, and
 * below it when it would have very little room beside them.
 */
@Composable
internal fun NameAndFacts(
    name: @Composable () -> Unit,
    facts: @Composable () -> Unit,
    copy: @Composable () -> Unit,
) {
    val least = 88.dp.grownWith(12.sp)
    Layout(
        contents = listOf(name, { InRows(Facts, content = facts) }, copy),
        modifier = Modifier.fillMaxWidth(),
        measurePolicy = remember(least) { NameLayout(least) },
    )
}

private val Facts = RowsLayout(gap = Space.space2, betweenRows = Space.space1)

private class NameLayout(
    private val least: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (name, facts, copy) = parts.map { it.firstOrNull() }
        if (name == null || facts == null || copy == null) return IntSize.Zero
        val gap = Space.space2.roundToPx()
        val room = width.without(copy.fit(width).width + gap)
        val hasFacts = facts.fit(room).width > 0
        val beside = if (hasFacts) room.without(facts.width + gap) else room
        val isBelow = hasFacts && beside < least.roundToPx()
        name.fit(if (isBelow) room else beside)
        // As wide as it would like to be, everything stands in one row.
        val wished = maxOf(name.width, least.roundToPx()) + gap + facts.width + gap + copy.width
        val all = if (width == Constraints.Infinity) wished else width
        name.at(0, 0)
        copy.at(all - copy.width, 0)
        if (isBelow) {
            val below = name.height + Space.space1.roundToPx()
            facts.at(0, below)
            return IntSize(all, below + facts.height)
        }
        facts.at(all - copy.width - gap - facts.width, (copy.height - facts.height) / 2)
        return IntSize(all, maxOf(name.height, copy.height))
    }
}
