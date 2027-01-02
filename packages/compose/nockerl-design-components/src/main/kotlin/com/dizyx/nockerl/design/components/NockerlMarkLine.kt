package com.dizyx.nockerl.design.components

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import kotlin.math.max
import kotlin.math.min

/**
 * One mark of a [NockerlMarkLine].
 *
 * @property id what it is, different from all others.
 * @property at where it stands: 0 is the beginning of the line, and 1 its end.
 * @property label when it was, and what: "7:02 PM, website".
 */
@Immutable
data class NockerlMark(
    val id: String,
    val at: Float,
    val label: String,
)

/**
 * The line of a day or of a month, with a red peak at each time when something was wrong. Between them, everything was fine.
 * Without a mark it is only a line, and that is the good news.
 *
 * What was wrong stands above a mark as soon as somebody points at it: with a finger, with a mouse, or with the arrows of a
 * keyboard. The number of them, and what they are, belong to the card around it.
 *
 * With a height, such as the one of a card, the line stands at the lower edge of it. It goes from left to right in every
 * language, as the time in it.
 *
 * ```
 * NockerlMarkLine(
 *     marks = listOf(NockerlMark("a", at = 0.79f, label = "7:02 PM, website")),
 *     from = "12 AM",
 *     to = "Now",
 *     contentDescription = "Errors of today",
 * )
 * ```
 *
 * @param marks what was wrong, in any order.
 * @param from the word below the beginning of the line, such as "12 AM".
 * @param to the word below its end, such as "Now".
 * @param modifier for the line. It is as wide as its place. In a card, `Modifier.fillMaxHeight()` gives it all of the height.
 * @param onOpen makes every mark a button, and is called with the [id][NockerlMark.id] of the one that somebody has tapped.
 * @param contentDescription what it shows, for a screen reader, such as "Errors of today". Behind it come the marks.
 */
@Composable
fun NockerlMarkLine(
    marks: List<NockerlMark>,
    from: String,
    to: String,
    modifier: Modifier = Modifier,
    onOpen: ((id: String) -> Unit)? = null,
    contentDescription: String? = null,
) = CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
    val words = rememberChartWords(cardWords())
    val all = remember(marks) { marks.sortedBy { it.at } }
    val plan = remember(all, from, to, words) { MarksPlan(all, from, to, words) }
    val seen = rememberSeen()
    val risen = seen.rises()
    // One that is new rises out of the line.
    val goals = remember(all) { all.associate { it.id to listOf(MarkLine.HIGH) } }
    val highs = remember { Follows<String> { listOf(0f) }.apply { areAt(goals) } }
    LaunchedEffect(goals) { highs.goTo(goals) }
    val colors = LocalNockerlColors.current
    val pointed = remember { Pointed() }
    pointed.GoesInTime()
    val opens: ((Int) -> Unit)? = onOpen?.let { open -> { i -> open(all[i].id) } }
    val name = contentDescription ?: "$from to $to"
    ChartFrame(
        plan = plan,
        seen = seen,
        modifier =
            modifier
                .widgetGraphKind(WidgetGraphKind.MARKS)
                .then(if (all.isEmpty()) Modifier else Modifier.pointedAt(pointed, plan, opens))
                .semantics {
                    pointed.chosen?.let { stateDescription = all.getOrNull(it)?.label.orEmpty() }
                }.then(if (onOpen == null) Modifier.saysMarks(name, all) else Modifier.chartGroup(name)),
        rooms = {
            if (onOpen != null) for (one in all) key(one.id) { Heard(one.label) { onOpen(one.id) } }
        },
    ) {
        with(plan) { draw(all.map { (highs.now[it.id]?.first() ?: 0f) * risen.value }, pointed, colors) }
    }
}

/** All marks are one picture. Of many, only the last one has its words. */
private fun Modifier.saysMarks(
    name: String,
    all: List<NockerlMark>,
): Modifier {
    val labels =
        when {
            all.isEmpty() -> "None"
            all.size > PeakLine.FEW -> "${all.size} in all, the last one ${all.last().label}"
            else -> all.joinToString("; ") { it.label }
        }
    return clearAndSetSemantics {
        contentDescription = "$name. $labels"
        role = Role.Image
    }
}

/** Where everything on a line with marks stands. */
private class MarksPlan(
    private val marks: List<NockerlMark>,
    private val from: String,
    private val to: String,
    words: ChartWords,
) : ChartPlan<MarksPlan.Places>(MarkLine.HIGH + ABOVE_MARKS, ChartFits.IN_CARD, words),
    CanBePointedAt {
    /**
     * @property high how high all marks are.
     * @property at where each one stands.
     */
    class Places(
        val place: ChartPlace,
        val high: Float,
        val at: List<Float>,
        val from: ChartWords.ChartWord,
        val to: ChartWords.ChartWord,
    )

    private val path = Path()
    private var lastSaid: Triple<Int, Float, ChartWords.ChartWord>? = null
    override val lastOne = marks.lastIndex
    override val line = PeakLine.THICK
    override val least = LEAST
    override val bare = BARE
    override val above = 0f
    override val wanted = WANTED

    override fun namesHigh(wide: Float): Float = words.nameHigh

    override fun roomOf(
        i: Int,
        wide: Float,
        high: Float,
    ): Pair<Float, Float> = MarkLine.roomOf(at(wide, high).at, i, wide)

    override fun closestTo(
        x: Float,
        wide: Float,
        high: Float,
    ): Int? = MarkLine.nearest(at(wide, high).at, x)

    override fun saysSomething(
        wide: Float,
        high: Float,
    ) = true

    override fun arrange(
        wide: Float,
        high: Float,
    ): Places {
        val place = placeIn(wide, high)
        val its = max(0f, min(MarkLine.HIGH, place.height - if (place.hasWords) ABOVE_MARK else PeakLine.THICK))
        val (first, last) = words.bothEnds(from, to, wide)
        return Places(place, its, marks.map { MarkLine.placeOf(it.at, wide, its) }, first, last)
    }

    private fun saidOf(
        i: Int,
        wide: Float,
    ): ChartWords.ChartWord {
        lastSaid?.let { (its, room, word) -> if (its == i && room == wide) return word }
        return words.cutName(marks[i].label, wide).also { lastSaid = Triple(i, wide, it) }
    }

    /** @param now how high each of them is right now, of [MarkLine.HIGH]. */
    fun DrawScope.draw(
        now: List<Float>,
        pointed: Pointed,
        colors: NockerlColors,
    ) {
        if (size.isEmpty()) return
        val wide = size.width / density
        val places = at(wide, size.height / density)
        val low = places.place.low
        val marks = now.mapIndexed { i, high -> MarkLine.Mark(places.at[i], high / MarkLine.HIGH * places.high) }
        val lines = MarkLine.lines(marks, wide, low)
        val stroke = Stroke(width = PeakLine.THICK * density, miter = MITER)
        for ((pieces, ink) in listOf(lines.gray to colors.onCardMuted, lines.red to colors.statusError)) {
            path.rewind()
            for (piece in pieces) path.goAlong(piece, density)
            drawPath(path, ink, style = stroke)
        }
        if (pointed.on != null) keyboardRing(colors.accentPrimary)
        pointed.chosen?.let {
            val i = min(it, lastOne)
            val word = saidOf(i, wide)
            val left = within(places.at[i], word.wide, wide)
            with(word) { draw(left, low - places.high - ABOVE_TIP - word.high, colors.onCard) }
        }
        val names = places.place.names ?: return
        with(places.from) { draw(0f, names, colors.onCardMuted) }
        with(places.to) { draw(wide - places.to.wide, names, colors.onCardMuted) }
    }

    private companion object {
        /** Above the marks there is room for the words of one of them. */
        const val ABOVE_MARKS = 22f

        /** Free between a mark and these words. */
        const val ABOVE_TIP = 5f

        /** In a card with little room, this is still free above a mark. */
        const val ABOVE_MARK = 6f

        /** A card with less room for the drawing than this has no words, and then the drawing is so high at most. */
        const val LEAST = 18f
        const val BARE = 11f

        /** So wide would the line like to be. */
        const val WANTED = 160f
    }
}
