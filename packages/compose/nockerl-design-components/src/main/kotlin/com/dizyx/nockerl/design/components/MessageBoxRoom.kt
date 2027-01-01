package com.dizyx.nockerl.design.components

import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp

/**
 * Gives every tag its piece of a line that is so [wide]. The question, the plan, a notice and "Stop" come first, and
 * what runs gets what they leave. A tag that is just going needs no room any more.
 *
 * With too little room for the first four, the longest one ends with "…", when that is the question or the notice. When
 * that is not enough, they show nothing but their signs: first the notice, then the plan, the question, and "Stop".
 *
 * @param parts the tags that are there, in the order of the line.
 */
internal fun MeasureScope.measureTags(
    state: MessageBoxState,
    parts: List<Measurable?>,
    wide: Int,
): List<Pair<TagState<*>, Placeable>> {
    val (question, plan, running, notice, stop) = parts
    val line = wide - (TAG_AT + if (stop == null) TAG_AT else STOP_AT).dp.roundToPx()
    val apart = APART.dp.roundToPx()
    val around = 2 * Reach.BESIDE.roundToPx()

    // In the order in which they give up their words.
    val first =
        listOf(state.notice to notice, state.plan to plan, state.question to question, state.stop to stop)
            .mapNotNull { (tag, part) -> part?.let { TagRoom(tag, it, around) } }
    val stay = first.filter { it.tag.isWanted }

    fun tooWide(): Int = stay.sumOf { it.wide + apart } - apart - line
    while (tooWide() > 0) {
        val longest = stay.filter { it.hasWords }.maxByOrNull { it.wide } ?: break
        val cut = longest.wide - tooWide()
        val canEndEarly = longest.tag === state.question || longest.tag === state.notice
        if (canEndEarly && cut >= longest.sign + BESIDE_TAG_SIGN.roundToPx() + LEAST_TAG_WORDS.roundToPx()) {
            longest.wide = cut
        } else {
            stay.first { it.hasWords }.let { it.wide = it.sign }
        }
    }
    val placed = first.associate { it.tag to it.part.measure(Constraints(maxWidth = it.wide + around)) }
    val left = (line - stay.sumOf { it.wide + apart }).coerceAtLeast(0)
    val runs = running?.measure(Constraints(maxWidth = left + around))
    // One without room is not there, neither for a finger nor for a screen reader.
    return listOf(state.question, state.plan, state.running, state.notice, state.stop).mapNotNull { tag ->
        (if (tag === state.running) runs else placed[tag])?.takeIf { tag.isSeen }?.let { tag to it }
    }
}

/** A tag that gets its room before what runs, so [wide] at first that all of its words are there. */
private class TagRoom(
    val tag: TagState<*>,
    val part: Measurable,
    around: Int,
) {
    var wide = part.maxIntrinsicWidth(Constraints.Infinity) - around

    /** So wide it is with nothing but its sign. */
    val sign = part.minIntrinsicWidth(Constraints.Infinity) - around
    val hasWords: Boolean get() = wide > sign
}
