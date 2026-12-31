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
    val words = rememberWordsOf(chart)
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
        with(plan) { draw(highs.map { it.value }, risen.value, colors) }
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
    val ink = LocalNockerlColors.current.accentPrimary
    val ring = if (isFocused) Modifier.border(Space.space05, ink, shape) else Modifier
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
    words: ChartWords,
) : ChartPlan<PeaksPlan.Places>(chart.height, chart.fits, words) {
    /** How high they are in a drawing that is as high as the chart. In a card it can be lower. */
    private val heights = PeakLine.heights(chart.height, canHaveWords)
    val highs = chart.peaks.map { heights.of(it.value.toDouble(), chart.top) }
    private val numbers by lazy { chart.written.map(words::number) }
    private val names by lazy { chart.peaks.map { words.name(it.label) } }
    private val path = Path()

    /** @property numbers the ones that have room. */
    class Places(
        val place: ChartPlace,
        val heights: Heights,
        val numbers: List<ChartWords.ChartWord?>,
    )

    /**
     * The names below the line.
     *
     * @property all each one with the place of its upper left corner. Of many without room, some are left out.
     * @property high how high all of them are.
     */
    private class Names(
        val wide: Float,
        val all: List<Pair<ChartWords.ChartWord, Offset>?>,
        val high: Float,
    )

    private var lastNames: Names? = null

    override val line = PeakLine.THICK
    override val wanted: Float
        get() {
            val widest = (numbers + names).maxOfOrNull { it.wide } ?: 0f
            return chart.peaks.size * if (canHaveWords) widest + PeakLine.NAMES_APART else chart.height * NARROW
        }

    override fun namesHigh(wide: Float): Float = namesIn(wide).high

    override fun roomOf(
        i: Int,
        wide: Float,
        high: Float,
    ): Pair<Float, Float> = wide / chart.peaks.size * i to wide / chart.peaks.size * (i + 1)

    override fun arrange(
        wide: Float,
        high: Float,
    ): Places {
        val place = placeIn(wide, high)
        val its = PeakLine.heights(place.height, place.hasWords)
        if (!place.hasWords || chart.peaks.isEmpty()) return Places(place, its, emptyList())
        val now = highs.map { its.of(it, heights) }
        val hasAll = PeakLine.haveRoom(numbers.map { it.wide }, now, wide / now.size, words.numberHigh)
        val best = highs.indexOfHighest()
        return Places(place, its, numbers.mapIndexed { i, number -> number.takeIf { hasAll || i == best } })
    }

    private fun namesIn(wide: Float): Names =
        lastNames?.takeIf { it.wide == wide } ?: arrangeNames(wide).also { lastNames = it }

    private fun arrangeNames(wide: Float): Names {
        if (names.isEmpty()) return Names(wide, emptyList(), 0f)
        val places = PeakLine.namePlaces(names.map { it.wide }, wide, letters = LETTERS * words.nameHigh)
        if (places != null) {
            val all = places.mapIndexed { i, at -> at?.let { names[i] to Offset(it.left, it.line * words.nameHigh) } }
            return Names(wide, all, high = places.maxOf { (it?.line ?: 0) + 1 } * words.nameHigh)
        }
        // A few without room for that stand each below its own peak, and break.
        val room = wide / names.size
        val all = chart.peaks.mapIndexed { i, peak -> words.nameIn(peak.label, room) to Offset(i * room, 0f) }
        return Names(wide, all, all.maxOf { it.first.high })
    }

    /**
     * @param now how high they are, when a value moves to another one.
     * @param risen how much of that has come out of the line, from 0 to 1.
     */
    fun DrawScope.draw(
        now: List<Float>,
        risen: Float,
        colors: NockerlColors,
    ) {
        val wide = size.width / density
        val places = at(wide, size.height / density)
        val low = places.place.low
        val highs = now.map { places.heights.of(it, heights) * risen }
        val isCyan = chart.peaks.map { it.tone == NockerlPeakTone.RUNS }
        val lines = PeakLine.lines(highs.mapIndexed { i, high -> PeakAt(high, isCyan[i]) }, wide, low)
        val stroke = Stroke(width = PeakLine.THICK * density, miter = MITER)
        for ((pieces, ink) in listOf(lines.gray to colors.onCardMuted, lines.cyan to colors.accentPrimary)) {
            path.rewind()
            for (piece in pieces) path.goAlong(piece, density)
            drawPath(path, ink, style = stroke)
        }
        val above = if (fits == ChartFits.IN_CARD) ABOVE_TIP_IN_CARD else ABOVE_TIP
        for ((i, number) in places.numbers.withIndex()) {
            if (number == null) continue
            val left = within((i + 0.5f) * wide / highs.size, number.wide, wide)
            with(number) { draw(left, low - highs[i] - above - number.high, colors.onCard) }
        }
        val top = places.place.names ?: return
        for ((i, name) in namesIn(wide).all.withIndex()) {
            val (word, place) = name ?: continue
            with(word) { draw(place.x, top + place.y, if (isCyan[i]) colors.accentPrimary else colors.onCardMuted) }
        }
    }
}

/** Free between a peak and its number, where the middle of both sides of the peak meets. In a card it is less. */
private const val ABOVE_TIP = 5f
private const val ABOVE_TIP_IN_CARD = 3f

/** So much room each name needs at least before a word in it may break, in lines of it. That is a few letters. */
private const val LETTERS = 1.5f

/** How far the tip of a line may go beyond the place where its sides meet, in parts of its width. A steep peak stays sharp. */
internal const val MITER = 100f

/** How wide a peak without words would like to be, for each dp of its height. */
private const val NARROW = 0.8f
