package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import kotlin.math.min
import kotlin.math.roundToInt

/** What says how high a chart is. */
internal enum class ChartFits {
    /** The app. One that is lower than [PeakLine.WITH_WORDS] has no words. */
    AS_SAID,

    /** Its card. The line stands at the lower edge of that, and everything is a little closer. */
    IN_CARD,

    /** The row that it is in. That says by itself what it is, so there are never any words. */
    IN_ROW,
}

/** How high the lowest and the highest one of a drawing are. A zero is not there at all. */
internal data class Heights(
    val least: Float,
    val most: Float,
) {
    /** How high the drawing of a [value] is, when the one of the [top] is as high as it can be. */
    fun of(
        value: Double,
        top: Double,
    ): Float = if (value > 0 && top > 0) least + (most - least) * min(1.0, value / top).toFloat() else 0f

    /** How high something is in here that is so [high] in a drawing with [other] heights. */
    fun of(
        high: Float,
        other: Heights,
    ): Float =
        when {
            other == this -> high
            high <= other.least -> if (other.least > 0) high / other.least * least else 0f
            else -> least + (high - other.least) / (other.most - other.least) * (most - least)
        }
}

/**
 * Where a drawing stands in its place, in dp.
 *
 * @property height how high it is down to its line.
 * @property low where that line is, from the upper edge of the place.
 * @property names where the names below it begin. Without them, it has no words at all.
 */
internal class ChartPlace(
    val height: Float,
    val low: Float,
    val names: Float? = null,
) {
    val hasWords: Boolean get() = names != null
}

/**
 * What a chart knows before it is drawn. It is asked for one size again and again, so it keeps the last answer. Everything
 * here is in dp.
 *
 * @param height how high the drawing is down to its line. In a card and in a row, it is so high at most.
 */
internal abstract class ChartPlan<A : Any>(
    private val height: Float,
    protected val fits: ChartFits,
    protected val words: ChartWords,
) {
    private var wide = Float.NaN
    private var high = Float.NaN

    /** The last answer. */
    var last: A? = null
        private set

    /** How wide it would like to be. */
    abstract val wanted: Float

    /** How thick its line is without words. */
    protected abstract val line: Float

    /** A drawing in a card that would be lower than this has no words. */
    protected open val least = PeakLine.WITH_WORDS

    /** So high is it at most in a card where it has none. */
    protected open val bare = PeakLine.WITH_WORDS - 1

    /** Free above the drawing, for the number of the highest one. It grows with the letters. */
    protected open val above: Float get() = (if (fits == ChartFits.AS_SAID) ABOVE else ABOVE_IN_CARD) + words.more

    private val aboveNames = if (fits == ChartFits.AS_SAID) ABOVE_NAMES else ABOVE_NAMES_IN_CARD

    /** Whether it has words where there is enough room. */
    val canHaveWords = fits == ChartFits.IN_CARD || (fits == ChartFits.AS_SAID && height >= PeakLine.WITH_WORDS)

    /** How high all names below it are in so much room. */
    protected abstract fun namesHigh(wide: Float): Float

    /** From where to where the room of a value goes. */
    abstract fun roomOf(
        i: Int,
        wide: Float,
        high: Float,
    ): Pair<Float, Float>

    /** How high all of it would like to be in so much room. */
    fun highIn(wide: Float): Float {
        if (!canHaveWords) return height
        val names = namesHigh(wide)
        return above + height + BELOW_LINE + if (names > 0) aboveNames + names else 0f
    }

    protected fun placeIn(
        wide: Float,
        high: Float,
    ): ChartPlace {
        val besides = above + BELOW_LINE + aboveNames
        return when {
            fits == ChartFits.IN_ROW -> ChartPlace(min(height, high), high - line / 2)
            !canHaveWords -> ChartPlace(height, height - line / 2)
            fits == ChartFits.AS_SAID -> ChartPlace(height, above + height, above + height + BELOW_LINE + aboveNames)
            // Whether there is room for words does not depend on how many lines the names have.
            high < least + besides + words.nameHigh -> ChartPlace(min(bare, high), high - line / 2)
            else -> {
                val names = high - namesHigh(wide)
                ChartPlace(min(height, names - besides), names - aboveNames - BELOW_LINE, names)
            }
        }
    }

    protected abstract fun arrange(
        wide: Float,
        high: Float,
    ): A

    fun at(
        wide: Float,
        high: Float,
    ): A = last?.takeIf { this.wide == wide && this.high == high } ?: arrange(wide, high).also { keep(wide, high, it) }

    private fun keep(
        wide: Float,
        high: Float,
        now: A,
    ) {
        this.wide = wide
        this.high = high
        last = now
    }

    /** All of it, in pixels. In a card and in a row it takes the height that it gets. */
    fun Density.sizeIn(
        width: Int,
        high: IntRange,
    ): IntSize {
        val wide = if (width == Constraints.Infinity) (wanted * density).roundToInt() else width
        val its = (highIn(wide / density) * density).roundToInt()
        return IntSize(wide, if (fits == ChartFits.AS_SAID) its else its.coerceIn(high))
    }
}

/**
 * The drawing, as wide as its place. The [rooms] of its values lie below it, so whatever shows there that somebody touches
 * one is below the line, too.
 */
@Composable
internal fun ChartFrame(
    plan: ChartPlan<*>,
    seen: Seen,
    modifier: Modifier,
    rooms: @Composable () -> Unit,
    draw: DrawScope.() -> Unit,
) = Layout(
    contents = listOf(rooms, { Spacer(modifier = seen.modifier.drawBehind(draw)) }),
    modifier = modifier.fillMaxWidth(),
    measurePolicy = remember(plan) { ChartLayout(plan) },
)

private class ChartLayout(
    private val plan: ChartPlan<*>,
) : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val all = with(plan) { sizeIn(width, high) }
        val (rooms, drawing) = parts
        for ((i, room) in rooms.withIndex()) {
            val (from, to) = plan.roomOf(i, all.width / density, all.height / density)
            val left = (from * density).roundToInt()
            room.fill(IntSize((to * density).roundToInt() - left, all.height)).at(left, 0)
        }
        drawing.single().fill(all).at(0, 0)
        return all
    }
}

/** The lower half of the line, and a little more. */
private const val BELOW_LINE = 2f

/** Free between that and the names, and so much in a card. */
private const val ABOVE_NAMES = 8f
private const val ABOVE_NAMES_IN_CARD = 6f

/** Free above the drawing, when the letters are as large as usual, and so much in a card. */
private const val ABOVE = 10f
private const val ABOVE_IN_CARD = 6f
