package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.text.BasicText
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.MultiContentMeasurePolicy
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors

/**
 * What stands on the pill of a filter: how many things there are, and what is chosen, or "All". It is only for the eye. A
 * screen reader hears the button that lies above it, in one sentence.
 *
 * It gets the height of the pill, and at most the width that is free on the page. When that is not enough, the word of the
 * kind is the first to go, and after that a name ends in dots. Its sign and the number always stay.
 */
@Composable
internal fun FilterSum(
    count: Int,
    state: FilterState,
    modifier: Modifier = Modifier,
) {
    val colors = LocalNockerlColors.current
    val seen = state.seen
    val kind = state.kinds.firstOrNull { it.id == seen.kind }
    val group = state.groups.firstOrNull { it.id == seen.group }
    val projects = seen.projects.mapNotNull { id -> state.projects.firstOrNull { it.id == id } }
    val isAll = kind == null && group == null && projects.isEmpty()

    val motion = remember { SumMotion() }
    val number = remember { SumPart() }
    val ofKind = remember(kind?.id) { SumPart() }
    val ofWhose = remember(isAll, group?.id, projects.size > 1, projects.singleOrNull()?.id) { SumPart() }
    val ofCross = remember(state.value.isAll) { SumPart() }
    val (chosen, quiet) = rememberUpdatedState(colors.accentPrimary) to rememberUpdatedState(colors.onChromeMuted)
    val plain = rememberUpdatedState(colors.onChrome)
    val words =
        MaterialTheme.typography.bodyLarge.copy(
            fontSize = 16.sp,
            lineHeight = 24.sp,
            fontWeight = FontWeight.Light,
        )

    Layout(
        contents =
            listOf(
                { RollingNumber(count, motion) },
                { kind?.let { FilterArt(it.icon, FILTER_SIGN, chosen) } },
                { kind?.let { FilterWords(it.label, words, chosen) } },
                {
                    when {
                        isAll -> FilterArt(AllSign, FILTER_SIGN, quiet)
                        group != null -> FilterArt(LayersSign, FILTER_SIGN, chosen)
                        else -> Signs(projects)
                    }
                },
                {
                    when {
                        isAll -> FilterWords("All", words, plain)
                        group != null -> FilterWords(group.label, words, chosen)
                        projects.size == 1 -> FilterWords(projects.single().calls, words, chosen)
                        projects.size > SIGNS -> FilterWords("+${projects.size - SIGNS}", words, chosen)
                    }
                },
                { if (!state.value.isAll) FilterArt(CloseSign, FILTER_SIGN, quiet) },
            ),
        modifier = modifier.clearAndSetSemantics {},
        measurePolicy =
            remember(motion, ofKind, ofWhose, ofCross) { SumLayout(motion, number, ofKind, ofWhose, ofCross) },
    )
    LaunchedEffect(motion) { motion.live() }
}

/** The signs of all chosen projects, up to three. */
@Composable
private fun Signs(projects: List<FilterProject>) {
    if (projects.isEmpty()) return
    val color = rememberUpdatedState(LocalNockerlColors.current.accentPrimary)
    val letters =
        MaterialTheme.typography.bodyMedium.copy(
            fontSize = 14.sp,
            lineHeight = 20.sp,
            fontWeight = FontWeight.Light,
        )
    Row(horizontalArrangement = Arrangement.spacedBy(BETWEEN_SIGNS), verticalAlignment = Alignment.CenterVertically) {
        for (project in projects.take(SIGNS)) {
            val size = if (project.picture != null) FILTER_ART else LETTERS_HIGH.grownWith(14.sp)
            FilterSign(project, size, letters, color)
        }
    }
}

/**
 * Its figures roll up when there are more, and down when there are fewer. What rolls fades at the upper and at the lower
 * edge of its own line, so it never leaves the pill.
 */
@Composable
private fun RollingNumber(
    count: Int,
    motion: SumMotion,
) {
    val color = LocalNockerlColors.current.onChrome
    val rolls = remember(count) { motion.counts(count) }
    val style = numberStyle(color)
    Box(
        Modifier
            .graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }
            .drawWithContent {
                drawContent()
                drawRect(FADES, blendMode = BlendMode.DstIn)
            }.padding(start = OLD_NUMBER),
        contentAlignment = Alignment.CenterEnd,
    ) {
        BasicText(
            "${rolls.number}",
            Modifier.graphicsLayer {
                motion.frame
                alpha = rolls.come.coerceAtMost(1f)
                translationY = rolls.way * (1 - rolls.come) * ROLLS * size.height
            },
            style,
            maxLines = 1,
        )
        if (rolls.old == null) return@Box
        BasicText(
            "${rolls.old}",
            // It needs no room of its own, because the pill is only as wide as the new one.
            Modifier.matchParentSize().wrapContentWidth(Alignment.End, unbounded = true).graphicsLayer {
                motion.frame
                alpha = 1 - rolls.gone
                translationY = -rolls.way * rolls.gone * ROLLS * size.height
            },
            style,
            maxLines = 1,
        )
    }
}

@Composable
private fun numberStyle(color: Color): TextStyle =
    MaterialTheme.typography.headlineMedium
        .copy(color, 30.sp, FontWeight.ExtraLight, lineHeight = 36.sp, fontFeatureSettings = "tnum")
        .withFullLines()

/** Puts all of it beside each other, and says how wide the pill has to be for that. */
@Stable
private class SumLayout(
    private val motion: SumMotion,
    private val number: SumPart,
    private val ofKind: SumPart,
    private val ofWhose: SumPart,
    private val ofCross: SumPart,
) : MultiContentMeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<List<Measurable>>,
        constraints: Constraints,
    ): MeasureResult {
        val high = constraints.maxHeight
        val free = Constraints(maxHeight = high)
        val (count, kindSign, kindWord, whoseSign, whoseWord) = measurables.map { it.firstOrNull() }
        val cross = measurables[5].firstOrNull()?.measure(free)
        val (beside, after) = BESIDE_SIGN.roundToPx() to AFTER_NUMBER.roundToPx()
        val its = count!!.measure(free)
        val signs = listOf(kindSign, whoseSign).map { it?.measure(free) }
        val end = (if (cross == null) AT_END else FILTER_CROSS - BEFORE_CROSS + AFTER_FILTER_CROSS).roundToPx()

        // Everything but the words, and they get what is left.
        val fixed =
            BEFORE_NUMBER.roundToPx() + its.width - OLD_NUMBER.roundToPx() +
                signs.sumOf { it?.let { after + it.width } ?: 0 } +
                (if (cross == null) 0 else after) + end
        val wants = listOf(kindWord, whoseWord).map { it?.let { beside + it.maxIntrinsicWidth(high) } ?: 0 }
        val left = constraints.maxWidth - fixed
        val word = kindWord?.takeIf { wants.sum() <= left }?.measure(free)
        val rest = left - beside - if (word == null) 0 else wants[0]
        val name = whoseWord?.measure(free.copy(maxWidth = rest.coerceAtLeast(0)))
        val wide = fixed + (word?.let { beside + it.width } ?: 0) + (name?.let { beside + it.width } ?: 0)
        return layout(wide, high) {
            var x = (BEFORE_NUMBER - OLD_NUMBER).roundToPx()

            fun put(
                part: SumPart,
                vararg things: Placeable?,
            ) {
                val seen = things.filterNotNull()
                if (seen.isEmpty()) return
                motion.places(part, x - wide / 2f)
                for (thing in seen) {
                    show(thing, part, x, high, if (layoutDirection == LayoutDirection.Rtl) -1 else 1)
                    x += thing.width + beside
                }
                x += after - beside
            }
            put(number, its)
            put(ofKind, signs[0], word)
            put(ofWhose, signs[1], name)
            if (cross != null) {
                // Its sign stands in the middle of its own room, and that begins a little before the end of the words.
                x += (FILTER_CROSS.roundToPx() - cross.width) / 2 - BEFORE_CROSS.roundToPx()
                put(ofCross, cross)
            }
            motion.isPlaced(listOf(number, ofKind, ofWhose, ofCross))
        }
    }

    private fun Placeable.PlacementScope.show(
        thing: Placeable,
        part: SumPart,
        x: Int,
        high: Int,
        way: Int,
    ) = thing.placeRelativeWithLayer(x, (high - thing.height) / 2) {
        motion.frame
        translationX = way * part.aside
        translationY = (1 - part.part) * COMES_FROM.toPx()
        alpha = part.part
    }
}

/** So many projects show their sign. For the others there is a number. */
private const val SIGNS = 3
private val BETWEEN_SIGNS = 6.dp
private val LETTERS_HIGH = 20.dp

/** The room at the beginning of the number is for an old one that was longer, while it rolls away. */
private val OLD_NUMBER = 30.dp
private val BEFORE_NUMBER = 22.dp
private val AFTER_NUMBER = 14.dp
private val BESIDE_SIGN = 8.dp
private val AT_END = 24.dp

/** The room of the x. It begins a little before the end of the words, and after it there is only this left of the pill. */
internal val FILTER_CROSS = 44.dp
internal val AFTER_FILTER_CROSS = 6.dp
private val BEFORE_CROSS = 10.dp

/** What is new comes this far from below. */
private val COMES_FROM = 6.dp

/** So much of its height the number goes up or down. */
private const val ROLLS = 0.62f
private val FADES =
    Brush.verticalGradient(0f to Color.Transparent, 0.14f to Color.Black, 0.86f to Color.Black, 1f to Color.Transparent)
