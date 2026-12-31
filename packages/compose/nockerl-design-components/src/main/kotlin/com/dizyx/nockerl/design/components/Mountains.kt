package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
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
    val words = rememberChartWords()
    val plan = remember(chart, words) { MountainsPlan(chart, words) }
    val seen = rememberSeen()
    val risen = seen.rises()
    val highs = chart.movingTo(plan.highs)
    val colors = LocalNockerlColors.current
    val pointed = remember { Pointed() }
    val opens: ((Int) -> Unit)? = onOpen?.let { open -> { i -> open(chart.peaks[i].id) } }
    pointed.Rises(plan.highs)
    // Without words and without a button, there is nothing that somebody could do with it.
    val hand = if (chart.hasWords || onOpen != null) Modifier.pointedAt(pointed, plan, opens) else Modifier
    val said =
        Modifier.semantics {
            pointed.chosen?.let { stateDescription = chart.said(minOf(it, chart.peaks.lastIndex)) }
        }
    ChartFrame(
        plan = plan,
        seen = seen,
        modifier =
            modifier
                .then(hand)
                .then(said)
                .then(if (onOpen == null) Modifier.chartSays(chart, name) else Modifier.chartGroup(name)),
        rooms = {
            if (onOpen != null) {
                for ((i, peak) in chart.peaks.withIndex()) key(peak.id) { Heard(chart.said(i)) { onOpen(peak.id) } }
            }
        },
    ) {
        with(plan) { draw(FloatArray(highs.size) { highs[it].value }, risen.value, pointed, colors) }
    }
}

/** What a screen reader hears of one of them, and it can open it. There is nothing to see, all of them are one drawing. */
@Composable
private fun Heard(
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
    private val words: ChartWords,
) : ChartPlan<MountainsPlan.Places>() {
    val highs = chart.peaks.map { MountainLine.highOf(it.value.toDouble(), chart.top, chart.height) }
    private val last = highs.lastIndex
    private val best = highs.indexOfHighest()
    private val path = Path()

    /** Where the line is. Without words, its lower edge is the one of the drawing. */
    private val low = if (chart.hasWords) words.above + chart.height else chart.height - MountainLine.SMALL_LINE / 2

    /**
     * @property middles of the mountains, as soon as nothing moves any more.
     * @property names the ones that have room, each with the number of its mountain.
     */
    class Places(
        val slope: Float,
        val middles: FloatArray,
        val names: List<Pair<Int, ChartWords.ChartWord>>,
    )

    override val wanted: Float get() = chart.peaks.size * EACH

    override fun highIn(wide: Float): Float =
        if (chart.hasWords) low + BELOW_LINE + ABOVE_NAMES + words.nameHigh else chart.height

    override fun roomOf(
        i: Int,
        wide: Float,
    ): Pair<Float, Float> {
        val middles = at(wide).middles
        val from = if (i == 0) 0f else (middles[i - 1] + middles[i]) / 2
        return from to if (i == last) wide else (middles[i] + middles[i + 1]) / 2
    }

    /** Which one is the closest to this place. Without any room, nobody can say it. */
    fun closestTo(
        x: Float,
        wide: Float,
    ): Int? {
        val middles = at(wide).middles
        val step = (middles[last] - middles[0]) / last
        return if (step > 0) ((x - middles[0]) / step).roundToInt().coerceIn(0, last) else null
    }

    override fun arrange(wide: Float): Places {
        val slope = MountainLine.slopeOf(chart.height, wide, highs.size)
        val middles = MountainLine.middlesOf(highs.toFloatArray(), wide, slope)
        if (!chart.hasWords) return Places(slope, middles, emptyList())
        val there = MountainLine.namesThere(highs.size, wide)
        val all = there.map { words.name(chart.peaks[it].label) }
        val shown = MountainLine.namesWithRoom(there, all.map { it.wide }, middles, wide)
        // The first and the last one are always there. When they don't fit beside each other, both end sooner.
        val both = all.first().wide + all.last().wide
        val part = minOf(1f, maxOf(0f, wide - BETWEEN_ENDS) / maxOf(1f, both))
        val names =
            there.zip(all).filter { it.first in shown }.map { (i, name) ->
                i to if (part < 1) words.cutName(chart.peaks[i].label, name.wide * part) else name
            }
        return Places(slope, middles, names)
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
    ) {
        val wide = size.width / density
        val places = at(wide)
        val middles = MountainLine.middlesOf(now, wide, places.slope)
        val (light, shade) = colors.faces()
        // They stand in front of each other, and the highest one at the back.
        for (i in now.indices.sortedByDescending { now[it] }) {
            val high = now[i] * risen
            if (high <= 0) continue
            val (x, half) = middles[i] to places.slope * high
            // The shaded one goes a little below the light one, so there is no gap between them.
            face(shade, x, x, x + half, high)
            face(light, x - half, x, x + MountainLine.LIT * half, high)
        }

        val step = (middles[last] - middles[0]) / last
        val around = middles[0] + step * pointed.at
        line(colors.accentPrimary, around, pointed.high, places.slope, wide)
        if (pointed.on != null) ring(colors.accentPrimary)
        if (!chart.hasWords) return

        val chosen = pointed.chosen
        if (chosen == null) {
            val number = saidOf(best, wide).number
            val y = low - now[best] * risen - ABOVE_MOUNTAIN - number.high
            with(number) { draw(within(middles[best], number.wide, wide), y, colors.onCard) }
        } else {
            val said = saidOf(minOf(chosen, last), wide)
            val left = within(around, said.name.wide + BEFORE_NUMBER + said.number.wide, wide)
            val top = words.above + SAID - said.number.high
            with(said.name) { draw(left, top + said.number.feet - feet, colors.onCardMuted) }
            with(said.number) { draw(left + said.name.wide + BEFORE_NUMBER, top, colors.onCard) }
        }
        for ((i, name) in places.names) {
            val left =
                when (i) {
                    0 -> 0f
                    last -> wide - name.wide
                    else -> middles[i] - name.wide / 2
                }
            with(name) { draw(left, low + BELOW_LINE + ABOVE_NAMES, colors.onCardMuted) }
        }
    }

    /** One side of a mountain, from its foot at [from] over the tip to the one at [to]. */
    private fun DrawScope.face(
        ink: Color,
        from: Float,
        x: Float,
        to: Float,
        high: Float,
    ) {
        path.rewind()
        path.goAlong(listOf(Offset(from, low), Offset(x, low - high), Offset(to, low)), density)
        path.close()
        drawPath(path, ink)
    }

    /** The line, with a peak around one of the mountains. */
    private fun DrawScope.line(
        ink: Color,
        x: Float,
        high: Float,
        slope: Float,
        wide: Float,
    ) {
        val half = slope * high
        val peak = listOf(Offset(x - half, low), Offset(x, low - high), Offset(x + half, low))
        path.rewind()
        path.goAlong(listOf(Offset(0f, low)) + (if (high > 0) peak else emptyList()) + Offset(wide, low), density)
        val thick = if (chart.hasWords) MountainLine.LINE else MountainLine.SMALL_LINE
        val stroke = Stroke(width = thick * density, miter = MITER)
        drawPath(path, ink, alpha = if (chart.hasWords) 1f else SMALL, style = stroke)
    }

    /** The keyboard is here. The line around the mountain says at which one. */
    private fun DrawScope.ring(ink: Color) {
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
}

/**
 * The light side of a mountain, and the shaded one. The light comes from the left, so that side is the lighter one in both
 * themes. Both are solid, because mountains lie in front of each other.
 */
private fun NockerlColors.faces(): Pair<Color, Color> {
    val (light, shade) = if (cardSurface1.luminance() < 0.5f) 0.85f to 0.48f else 0.5f to 0.78f
    return onCardMuted.copy(alpha = light).compositeOver(cardSurface1) to
        onCardMuted.copy(alpha = shade).compositeOver(cardSurface1)
}

/** So wide each value would like to be. */
private const val EACH = 8f

/** Free between the tip of the highest one and its number. */
private const val ABOVE_MOUNTAIN = 3f

/** So far below the upper edge of the drawing the words end that say which one it is. */
private const val SAID = 21f

/** Between the name of one and its number. */
private const val BEFORE_NUMBER = 6f

/** At least so much is free between the first name and the last one. */
private const val BETWEEN_ENDS = 12f

/** How much one sees of the line of a small chart. */
private const val SMALL = 0.8f
