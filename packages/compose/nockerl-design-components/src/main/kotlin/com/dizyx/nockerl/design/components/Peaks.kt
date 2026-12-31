package com.dizyx.nockerl.design.components

import androidx.compose.foundation.LocalIndication
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/** Up to ten values: a line with a peak for each of them. */
@Composable
internal fun Peaks(
    chart: ChartValues,
    name: String?,
    onOpen: ((String) -> Unit)?,
    modifier: Modifier,
) {
    val words = rememberChartWords()
    val plan = remember(chart, words) { PeaksPlan(chart, words) }
    val seen = rememberSeen()
    val risen = seen.rises()
    val highs = chart.movingTo(plan.highs)
    val colors = LocalNockerlColors.current
    ChartFrame(
        plan = plan,
        seen = seen,
        modifier = if (onOpen == null) modifier.chartSays(chart, name) else modifier.chartGroup(name),
        rooms = {
            if (onOpen != null) {
                for ((i, peak) in chart.peaks.withIndex()) key(peak.id) { Room(chart.said(i)) { onOpen(peak.id) } }
            }
        },
    ) {
        val now = highs.map { it.value * risen.value }
        with(plan) { draw(now, colors) }
    }
}

/** The chart is one picture that says every name and every number. */
internal fun Modifier.chartSays(
    chart: ChartValues,
    name: String?,
): Modifier =
    clearAndSetSemantics {
        contentDescription = chart.said(name)
        role = Role.Image
    }

/** With a button for each value, only the name of the chart is left to say. */
internal fun Modifier.chartGroup(name: String?): Modifier =
    semantics {
        isTraversalGroup = true
        name?.let { contentDescription = it }
    }

/** As a button, a peak has the ground of its whole room. */
@Composable
private fun Room(
    said: String,
    onOpen: () -> Unit,
) {
    val touches = remember { MutableInteractionSource() }
    val isFocused by touches.collectIsFocusedAsState()
    val shape = RoundedCornerShape(Radius.small)
    val ring =
        if (isFocused) {
            Modifier.border(
                Space.space05,
                LocalNockerlColors.current.accentPrimary,
                shape,
            )
        } else {
            Modifier
        }
    Spacer(
        modifier =
            Modifier
                .clip(shape)
                .semantics { contentDescription = said }
                .clickable(touches, LocalIndication.current, role = Role.Button, onClick = onOpen)
                .then(ring),
    )
}

/** Where everything in a line of peaks stands. */
private class PeaksPlan(
    private val chart: ChartValues,
    private val words: ChartWords,
) : ChartPlan<PeaksPlan.Places>() {
    val highs = chart.peaks.map { PeakLine.highOf(it.value.toDouble(), chart.top, chart.height) }
    private val numbers by lazy { chart.written.map(words::number) }
    private val names by lazy { chart.peaks.map { words.name(it.label) } }
    private val path = Path()

    /**
     * @property numbers the ones that have room.
     * @property names each one with the place of its upper left corner, below the line. Of many without room, some are left out.
     * @property below how high all names are.
     */
    class Places(
        val numbers: List<ChartWords.ChartWord?>,
        val names: List<Pair<ChartWords.ChartWord, Offset>?>,
        val below: Float,
    )

    /** Where the line is flat. Without words, its lower edge is the one of the drawing. */
    private val low = if (chart.hasWords) words.above + chart.height else chart.height - PeakLine.THICK / 2

    override val wanted: Float
        get() {
            val widest = if (chart.hasWords) (numbers + names).maxOfOrNull { it.wide } ?: 0f else chart.height * NARROW
            return chart.peaks.size * widest
        }

    override fun highIn(wide: Float): Float {
        if (!chart.hasWords) return chart.height
        val names = if (chart.peaks.isEmpty()) 0f else ABOVE_NAMES + at(wide).below
        return low + BELOW_LINE + names
    }

    override fun roomOf(
        i: Int,
        wide: Float,
    ): Pair<Float, Float> = wide / chart.peaks.size * i to wide / chart.peaks.size * (i + 1)

    override fun arrange(wide: Float): Places {
        if (!chart.hasWords || chart.peaks.isEmpty()) return Places(emptyList(), emptyList(), 0f)
        val room = wide / chart.peaks.size
        val hasAll = PeakLine.haveRoom(numbers.map { it.wide }, highs, room, words.numberHigh)
        val best = highs.indexOfHighest()
        val places = PeakLine.namePlaces(names.map { it.wide }, wide, letters = LETTERS * words.nameHigh)
        // A few without room for that stand each below its own peak, and break.
        val broken = if (places == null) chart.peaks.map { words.nameIn(it.label, room) } else emptyList()
        val lines = places?.maxOf { (it?.line ?: 0) + 1 }
        return Places(
            numbers = numbers.mapIndexed { i, number -> number.takeIf { hasAll || i == best } },
            names =
                places?.mapIndexed { i, at -> at?.let { names[i] to Offset(it.left, it.line * words.nameHigh) } }
                    ?: broken.mapIndexed { i, name -> name to Offset(i * room, 0f) },
            below = lines?.let { it * words.nameHigh } ?: broken.maxOf { it.high },
        )
    }

    fun DrawScope.draw(
        now: List<Float>,
        colors: NockerlColors,
    ) {
        val wide = size.width / density
        val isCyan = chart.peaks.map { it.tone == NockerlPeakTone.RUNS }
        val lines = PeakLine.lines(now.mapIndexed { i, high -> PeakAt(high, isCyan[i]) }, wide, low)
        val stroke = Stroke(width = PeakLine.THICK * density, miter = MITER)
        for ((pieces, ink) in listOf(lines.gray to colors.onCardMuted, lines.cyan to colors.accentPrimary)) {
            path.rewind()
            for (piece in pieces) path.goAlong(piece, density)
            drawPath(path, ink, style = stroke)
        }
        val places = at(wide)
        for ((i, number) in places.numbers.withIndex()) {
            if (number == null) continue
            val left = within((i + 0.5f) * wide / now.size, number.wide, wide)
            with(number) { draw(left, low - now[i] - ABOVE_TIP - number.high, colors.onCard) }
        }
        for ((i, name) in places.names.withIndex()) {
            val (word, place) = name ?: continue
            val ink = if (isCyan[i]) colors.accentPrimary else colors.onCardMuted
            with(word) { draw(place.x, low + BELOW_LINE + ABOVE_NAMES + place.y, ink) }
        }
    }
}

/** Free between a peak and its number, where the middle of both sides of the peak meets. */
private const val ABOVE_TIP = 5f

/** So much room each name needs at least before a word in it may break, in lines of it. That is a few letters. */
private const val LETTERS = 1.5f

/** The lower half of the line, and a little more. */
internal const val BELOW_LINE = 2f

/** Free between that and the names. */
internal const val ABOVE_NAMES = 8f

/** How far the tip of a line may go beyond the place where its sides meet, in parts of its width. A steep peak stays sharp. */
internal const val MITER = 100f

/** How wide a peak without words would like to be, for each dp of its height. */
private const val NARROW = 0.8f
