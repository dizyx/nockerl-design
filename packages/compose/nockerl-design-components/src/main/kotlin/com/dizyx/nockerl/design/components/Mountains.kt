package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.LayoutDirection
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space
import kotlin.math.roundToInt

/**
 * What a [NockerlPeakChart] draws with more than ten values: the mountains of the logo on a cyan line, in front of each
 * other. Only the highest one has its number. The line rises around the one that a finger, a mouse or the keyboard is on,
 * and above it stands what it is.
 */
@Composable
internal fun Mountains(
    chart: ChartValues,
    name: String?,
    onOpen: ((String) -> Unit)?,
    modifier: Modifier,
) {
    val words = rememberWordsOf(chart)
    val plan = remember(chart, words) { MountainsPlan(chart, words) }
    val seen = rememberSeen()
    val risen = seen.rises()
    val highs = chart.movingTo(plan.highs)
    val colors = LocalNockerlColors.current
    val pointed = remember { Pointed() }
    val endsPx = LocalGlideEndsPx.current
    val opens: ((Int) -> Unit)? = onOpen?.let { open -> { i -> open(chart.peaks[i].id) } }
    pointed.Rises(plan.highs)
    ChartFrame(
        plan = plan,
        seen = seen,
        modifier =
            modifier
                // Without words and without a button, there is nothing that somebody could do with it.
                .then(if (plan.canHaveWords || onOpen != null) Modifier.pointedAt(pointed, plan, opens) else Modifier)
                .semantics {
                    pointed.chosen?.let { stateDescription = chart.said(minOf(it, chart.peaks.lastIndex)) }
                }.then(if (onOpen == null) Modifier.chartSays(chart, name) else Modifier.chartGroup(name)),
        rooms = {
            if (onOpen != null) {
                for ((i, peak) in chart.peaks.withIndex()) key(peak.id) { Heard(chart.said(i)) { onOpen(peak.id) } }
            }
        },
    ) {
        val endsWide = endsPx?.invoke()?.let { it / density }
        with(plan) { draw(FloatArray(highs.size) { highs[it].value }, risen.value, pointed, colors, endsWide) }
    }
}

/** Small mountains, one for each number, as high as their row. That has to say by itself what they are. */
@Composable
internal fun SmallMountains(values: List<Number>) {
    // One mountain alone has no distance to the next one, and none at all has no line.
    val some = if (values.size > 1) values else (listOf(0, 0) + values).takeLast(2)
    val peaks = some.mapIndexed { i, value -> NockerlPeak("$i", "", value) }
    val chart = ChartValues(peaks, some.map { "" }, topOf(some, max = null), MountainLine.MOST, ChartFits.IN_ROW)
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        Mountains(chart, name = null, onOpen = null, modifier = Modifier)
    }
}

/** What a screen reader hears of one of them, and it can open it. There is nothing to see, all of them are one drawing. */
@Composable
internal fun Heard(
    said: String,
    onOpen: () -> Unit,
) = Spacer(
    modifier =
        Modifier.semantics {
            contentDescription = said
            role = Role.Button
            onClick {
                onOpen()
                true
            }
        },
)

/** Where everything in a chart with mountains stands. */
internal class MountainsPlan(
    private val chart: ChartValues,
    words: ChartWords,
) : ChartPlan<MountainsPlan.Places>(chart.height, chart.fits, words),
    CanBePointedAt {
    /** How high they are in a drawing that is as high as the chart. In a card it can be lower. */
    private val heights = MountainLine.heights(chart.height, canHaveWords)
    val highs = chart.peaks.map { heights.of(it.value.toDouble(), chart.top) }
    override val lastOne = highs.lastIndex
    private val best = highs.indexOfHighest()
    private val path = Path()

    /**
     * @property middles of the mountains, as soon as nothing moves any more.
     * @property names the ones that have room, each with the number of its mountain.
     */
    class Places(
        val place: ChartPlace,
        val heights: Heights,
        val slope: Float,
        val middles: FloatArray,
        val names: List<Pair<Int, ChartWords.ChartWord>>,
    )

    override val line = MountainLine.SMALL_LINE
    override val wanted: Float get() = chart.peaks.size * EACH

    override fun namesHigh(wide: Float): Float = words.nameHigh

    override fun roomOf(
        i: Int,
        wide: Float,
        high: Float,
    ): Pair<Float, Float> {
        val middles = at(wide, high).middles
        val from = if (i == 0) 0f else (middles[i - 1] + middles[i]) / 2
        return from to if (i == lastOne) wide else (middles[i] + middles[i + 1]) / 2
    }

    override fun saysSomething(
        wide: Float,
        high: Float,
    ) = at(wide, high).place.hasWords

    /** The closest one. Without any room, nobody can say it. */
    override fun closestTo(
        x: Float,
        wide: Float,
        high: Float,
    ): Int? {
        val middles = at(wide, high).middles
        val step = (middles[lastOne] - middles[0]) / lastOne
        return if (step > 0) ((x - middles[0]) / step).roundToInt().coerceIn(0, lastOne) else null
    }

    override fun arrange(
        wide: Float,
        high: Float,
    ): Places {
        val place = placeIn(wide, high)
        val its = MountainLine.heights(place.height, place.hasWords)
        val slope = MountainLine.slopeOf(place.height, wide, highs.size, place.hasWords)
        val middles = MountainLine.middlesOf(FloatArray(highs.size) { its.of(highs[it], heights) }, wide, slope)
        val names = if (place.hasWords) namesIn(wide, middles) else emptyList()
        return Places(place, its, slope, middles, names)
    }

    private fun namesIn(
        wide: Float,
        middles: FloatArray,
    ): List<Pair<Int, ChartWords.ChartWord>> {
        val between = if (chart.fits == ChartFits.IN_CARD) MountainLine.BETWEEN_IN_CARD else MountainLine.BETWEEN
        val there = MountainLine.namesThere(highs.size, wide, between)
        val all = there.map { words.name(chart.peaks[it].label) }
        val shown = MountainLine.namesWithRoom(there, all.map { it.wide }, middles, wide, between)
        // The first and the last one are always there.
        val (first, last) = words.bothEnds(chart.peaks.first().label, chart.peaks.last().label, wide)
        return there.zip(all).filter { it.first in shown }.map { (i, name) ->
            when (i) {
                0 -> i to first
                lastOne -> i to last
                else -> i to name
            }
        }
    }

    /** What stands above the one that somebody points at. */
    private class Said(
        val i: Int,
        val wide: Float,
        val name: ChartWords.ChartWord,
        val number: ChartWords.ChartWord,
    )

    private var lastSaid: Said? = null

    private fun saidOf(
        i: Int,
        wide: Float,
    ): Said {
        lastSaid?.let { if (it.i == i && it.wide == wide) return it }
        val number = words.number(chart.written[i])
        val name = words.cutName(chart.peaks[i].label, wide - number.wide - BEFORE_NUMBER)
        return Said(i, wide, name, number).also { lastSaid = it }
    }

    /**
     * @param now how high they are, when a value moves to another one.
     * @param risen how much of that has come out of the line, from 0 to 1.
     */
    fun DrawScope.draw(
        now: FloatArray,
        risen: Float,
        pointed: Pointed,
        colors: NockerlColors,
        endsWide: Float? = null,
    ) {
        if (size.isEmpty()) return
        val wide = size.width / density
        val places = at(wide, size.height / density)
        val low = places.place.low
        val highs = FloatArray(now.size) { places.heights.of(now[it], heights) }
        val middles = MountainLine.middlesOf(highs, wide, places.slope)
        val faces = colors.mountainFaces()
        // They stand in front of each other, and the highest one at the back.
        for (i in highs.indices.sortedByDescending { highs[it] }) {
            val high = highs[i] * risen
            if (high <= 0) continue
            val (x, half) = middles[i] to places.slope * high
            drawMountain(path, faces, Offset(x, low), high, half)
        }

        val step = (middles[lastOne] - middles[0]) / lastOne
        val around = middles[0] + step * pointed.at
        line(colors.accentPrimary, places, around, places.heights.of(pointed.high, heights), wide)
        if (pointed.on != null) keyboardRing(colors.accentPrimary)
        val names = places.place.names ?: return

        val chosen = pointed.chosen
        if (chosen == null) {
            val number = saidOf(best, wide).number
            val y = low - highs[best] * risen - ABOVE_MOUNTAIN - number.high
            with(number) { draw(within(middles[best], number.wide, wide), y, colors.onCard) }
        } else {
            val said = saidOf(minOf(chosen, lastOne), wide)
            val left = within(around, said.name.wide + BEFORE_NUMBER + said.number.wide, wide)
            val top = low - places.place.height + SAID - said.number.high
            with(said.name) { draw(left, top + said.number.feet - feet, colors.onCardMuted) }
            with(said.number) { draw(left + said.name.wide + BEFORE_NUMBER, top, colors.onCard) }
        }
        val visibleNames =
            if (endsWide != null && endsWide < wide) {
                val endSlope = MountainLine.slopeOf(places.place.height, endsWide, highs.size, places.place.hasWords)
                val endMiddles = MountainLine.middlesOf(highs, endsWide, endSlope)
                namesIn(endsWide, endMiddles).map { it.first }.toSet()
            } else {
                null
            }
        for ((i, name) in places.names) {
            if (visibleNames != null && i !in visibleNames) continue
            val left =
                when (i) {
                    0 -> 0f
                    lastOne -> wide - name.wide
                    else -> middles[i] - name.wide / 2
                }
            with(name) { draw(left, names, colors.onCardMuted) }
        }
    }

    /** The line, with a peak around one of the mountains. */
    private fun DrawScope.line(
        ink: Color,
        places: Places,
        x: Float,
        high: Float,
        wide: Float,
    ) {
        val (half, low) = places.slope * high to places.place.low
        val peak = listOf(Offset(x - half, low), Offset(x, low - high), Offset(x + half, low))
        path.rewind()
        path.goAlong(listOf(Offset(0f, low)) + (if (high > 0) peak else emptyList()) + Offset(wide, low), density)
        val hasWords = places.place.hasWords
        val thick = if (hasWords) MountainLine.LINE else MountainLine.SMALL_LINE
        drawPath(path, ink, if (hasWords) 1f else SMALL, Stroke(width = thick * density, miter = MITER))
    }
}

/** The keyboard is here. Something else says at which one, such as the line around a mountain. */
internal fun DrawScope.keyboardRing(ink: Color) {
    val thick = Space.space05.toPx()
    val out = Space.space1.toPx() + thick / 2
    drawRoundRect(
        color = ink,
        topLeft = Offset(-out, -out),
        size = Size(size.width + 2 * out, size.height + 2 * out),
        cornerRadius = CornerRadius(Radius.small.toPx()),
        style = Stroke(thick),
    )
}

/** So wide each value would like to be. */
private const val EACH = 8f

/** Free between the tip of the highest one and its number. */
private const val ABOVE_MOUNTAIN = 3f

/** So far below the upper edge of the drawing the words end that say which one it is. */
private const val SAID = 21f

/** Between the name of one and its number. */
private const val BEFORE_NUMBER = 6f

/** How much one sees of the line of a small chart. */
private const val SMALL = 0.8f
