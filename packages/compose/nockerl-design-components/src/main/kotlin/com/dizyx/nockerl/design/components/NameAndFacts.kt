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
 *
 * @param badge the first of the facts, the language.
 * @param canDoWithout whether the [badge] goes in a box with very little room, because its sign says the same.
 */
@Composable
internal fun NameAndFacts(
    name: @Composable () -> Unit,
    badge: @Composable () -> Unit,
    facts: @Composable () -> Unit,
    copy: @Composable () -> Unit,
    canDoWithout: Boolean,
) {
    val least = 88.dp.grownWith(12.sp)
    val tight = tight(canDoWithout)
    Layout(
        contents = listOf(name, badge, facts, copy),
        modifier = Modifier.fillMaxWidth(),
        measurePolicy = remember(least, tight) { NameLayout(least, tight) },
    )
}

/**
 * The name of a code, its language in a small label, and the copy button. The name breaks, and the two others stay
 * beside its first line.
 *
 * @param canDoWithout whether the [badge] goes in a box with very little room, because its sign says the same.
 */
@Composable
internal fun NameAndBadge(
    name: @Composable () -> Unit,
    badge: @Composable () -> Unit,
    copy: @Composable () -> Unit,
    canDoWithout: Boolean,
) {
    val tight = tight(canDoWithout)
    Layout(
        contents = listOf(name, badge, copy),
        modifier = Modifier.fillMaxWidth(),
        measurePolicy = remember(tight) { BadgeLayout(tight) },
    )
}

/** In a head that is narrower, the sign of a language has to be enough. */
@Composable
private fun tight(canDoWithout: Boolean): Dp = if (canDoWithout) 192.dp.grownWith(12.sp) else 0.dp

private class BadgeLayout(
    private val tight: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (name, badge, copy) = parts.map { it.firstOrNull() }
        if (name == null || copy == null) return IntSize.Zero
        val gap = Space.space2.roundToPx()
        val label = badge?.takeIf { width >= tight.roundToPx() }
        val behind = copy.fit(width).width + gap + if (label == null) 0 else label.fit(width).width + gap
        name.fit(width.without(behind))
        val all = if (width == Constraints.Infinity) name.width + behind else width
        name.at(0, 0)
        copy.at(all - copy.width, 0)
        label?.at(all - behind + gap, 0)
        return IntSize(all, maxOf(name.height, copy.height))
    }
}

private class NameLayout(
    private val least: Dp,
    private val tight: Dp,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize {
        val (name, copy) = parts.first().firstOrNull() to parts.last().firstOrNull()
        if (name == null || copy == null) return IntSize.Zero
        val gap = Space.space2.roundToPx()
        val room = width.without(copy.fit(width).width + gap)
        val shown = if (width < tight.roundToPx()) parts[FACTS] else parts[BADGE] + parts[FACTS]
        val facts = Rows(shown, room, gap, betweenRows = Space.space1.roundToPx())
        val (wide, high) = facts.size.width to facts.size.height
        val beside = if (wide > 0) room.without(wide + gap) else room
        val isBelow = wide > 0 && beside < least.roundToPx()
        name.fit(if (isBelow) room else beside)
        // As wide as it would like to be, everything stands in one row.
        val wished = maxOf(name.width, least.roundToPx()) + gap + wide + gap + copy.width
        val all = if (width == Constraints.Infinity) wished else width
        name.at(0, 0)
        copy.at(all - copy.width, 0)
        if (isBelow) {
            val below = name.height + Space.space1.roundToPx()
            facts.at(0, below)
            return IntSize(all, below + high)
        }
        facts.at(all - copy.width - gap - wide, (copy.height - high) / 2)
        return IntSize(all, maxOf(name.height, copy.height))
    }

    /** The places in the list of contents. */
    private companion object {
        const val BADGE = 1
        const val FACTS = 2
    }
}
