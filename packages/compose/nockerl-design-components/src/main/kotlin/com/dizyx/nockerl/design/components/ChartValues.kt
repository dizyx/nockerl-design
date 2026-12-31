package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.Saver
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInWindow
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalInspectionMode
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.roundToInt

/** A number with a comma between its thousands: "2,967". */
internal fun chartNumber(value: Number): String = NumberFormat.getNumberInstance(Locale.US).format(value)

/** The value of what is as large as it can be. */
internal fun topOf(
    values: List<Number>,
    max: Number?,
): Double = max?.toDouble() ?: maxOf(0.0, values.maxOfOrNull { it.toDouble() } ?: 0.0)

/**
 * What a [NockerlPeakChart] shows.
 *
 * @property written the number of each of the [peaks] in words.
 * @property top the value of a peak that is as high as it can be.
 * @property height how high the drawing is down to its line, in dp.
 */
internal data class ChartValues(
    val peaks: List<NockerlPeak>,
    val written: List<String>,
    val top: Double,
    val height: Float,
) {
    val hasWords get() = height >= PeakLine.WITH_WORDS

    /** "Medium: 93" */
    fun said(i: Int): String = "${peaks[i].label}: ${written[i]}"

    /** All of it for a screen reader, behind the [name] of the chart. */
    fun said(name: String?): String = listOfNotNull(name, peaks.indices.joinToString { said(it) }).joinToString(". ")
}

/**
 * The words of a chart. They are measured before anything is drawn, because it depends on them what has room. Everything
 * here is in dp.
 */
internal class ChartWords(
    private val measurer: TextMeasurer,
    private val number: TextStyle,
    private val name: TextStyle,
    private val density: Density,
) {
    /** How high a line with a number is, and one with a name. */
    val numberHigh by lazy { number("0").high }
    val nameHigh by lazy { name("0").high }

    /** Free above the drawing, for the number of the highest one. It grows with the letters. */
    val above by lazy { ABOVE + maxOf(0f, numberHigh - number.lineHeight.value) }

    fun number(words: String): ChartWord = ChartWord(measurer.measure(words, number, maxLines = 1, softWrap = false))

    fun name(words: String): ChartWord = ChartWord(measurer.measure(words, name, maxLines = 1, softWrap = false))

    /** A name in the middle of its room. It breaks wherever it has to. */
    fun nameIn(
        words: String,
        wide: Float,
    ): ChartWord = measured(words, name.copy(textAlign = TextAlign.Center), wide, isWhole = true)

    /** A name in one line that ends where its room does. */
    fun cutName(
        words: String,
        wide: Float,
    ): ChartWord = measured(words, name, wide, isWhole = false)

    private fun measured(
        words: String,
        style: TextStyle,
        wide: Float,
        isWhole: Boolean,
    ): ChartWord {
        val room = maxOf(0, (wide * density.density).roundToInt())
        return ChartWord(
            measurer.measure(
                text = words,
                style = style,
                overflow = if (isWhole) TextOverflow.Clip else TextOverflow.Ellipsis,
                softWrap = isWhole,
                maxLines = if (isWhole) Int.MAX_VALUE else 1,
                constraints = if (isWhole) Constraints.fixedWidth(room) else Constraints(maxWidth = room),
            ),
        )
    }

    /** Some words as they will be drawn. */
    inner class ChartWord(
        private val layout: TextLayoutResult,
    ) {
        val wide = layout.size.width / density.density
        val high = layout.size.height / density.density

        /** So far below their upper edge the letters stand. */
        val feet = layout.firstBaseline / density.density

        /** Draws them with their upper left corner at this place, on whole pixels. */
        fun DrawScope.draw(
            x: Float,
            y: Float,
            ink: Color,
        ) {
            val corner = Offset((x * density).roundToInt().toFloat(), (y * density).roundToInt().toFloat())
            drawText(textLayoutResult = layout, color = ink, topLeft = corner)
        }
    }
}

@Composable
internal fun rememberChartWords(): ChartWords {
    val measurer = rememberTextMeasurer(cacheSize = 0)
    val number = MaterialTheme.typography.bodyMedium.withFullLines()
    val name =
        MaterialTheme.typography.bodySmall
            .copy(lineHeight = 16.sp, fontWeight = NockerlLabelWeight)
            .withFullLines()
    val density = LocalDensity.current
    return remember(measurer, number, name, density) { ChartWords(measurer, number, name, density) }
}

/** What a chart knows before it is drawn. It is asked for one width again and again, so it keeps the last answer. */
internal abstract class ChartPlan<A : Any> {
    private var wide = Float.NaN
    private var last: A? = null

    /** How wide it would like to be, in dp. */
    abstract val wanted: Float

    /** How high all of it is in so much room, in dp. */
    abstract fun highIn(wide: Float): Float

    /** From where to where the room of a value goes, in dp. */
    abstract fun roomOf(
        i: Int,
        wide: Float,
    ): Pair<Float, Float>

    protected abstract fun arrange(wide: Float): A

    fun at(wide: Float): A = last?.takeIf { this.wide == wide } ?: arrange(wide).also { keep(wide, it) }

    private fun keep(
        wide: Float,
        now: A,
    ) {
        this.wide = wide
        last = now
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
    ): IntSize {
        val wide = if (width == Constraints.Infinity) (plan.wanted * density).roundToInt() else width
        val all = IntSize(wide, (plan.highIn(wide / density) * density).roundToInt())
        val (rooms, drawing) = parts
        for ((i, room) in rooms.withIndex()) {
            val (from, to) = plan.roomOf(i, wide / density)
            val left = (from * density).roundToInt()
            room.fill(IntSize((to * density).roundToInt() - left, all.height)).at(left, 0)
        }
        drawing.single().fill(all).at(0, 0)
        return all
    }
}

/**
 * Whether something has been on the screen, down to its lower edge. A drawing that grows out of its line does it then, so
 * whoever scrolls to it sees more than its tips. A list that puts it away and takes it out again does not forget it.
 */
internal class Seen(
    first: Boolean,
) {
    private var isIt by mutableStateOf(first)

    val modifier: Modifier
        get() = if (isIt) Modifier else Modifier.onGloballyPositioned { if (it.isWhole()) isIt = true }

    /** From 0 to 1, as soon as somebody has seen it. */
    @Composable
    fun rises(): State<Float> =
        animateFloatAsState(
            targetValue = if (isIt) 1f else 0f,
            animationSpec = spring(DAMPING, STIFFNESS, visibilityThreshold = 0.001f),
            label = "rises",
        )

    private fun LayoutCoordinates.isWhole(): Boolean {
        val seen = boundsInWindow()
        return seen.height > 0 && seen.bottom >= positionInWindow().y + size.height - 1
    }

    companion object {
        val KEPT = Saver<Seen, Boolean>(save = { it.isIt }, restore = { Seen(it) })
    }
}

@Composable
internal fun rememberSeen(): Seen {
    val isPreview = LocalInspectionMode.current
    return rememberSaveable(saver = Seen.KEPT) { Seen(isPreview) }
}

/**
 * How high each of them is right now. A value that changes moves there. When the whole chart has another height, all of
 * them are simply there.
 */
@Composable
internal fun ChartValues.movingTo(highs: List<Float>): List<State<Float>> =
    key(height) {
        peaks.mapIndexed { i, peak -> key(peak.id) { animateFloatAsState(highs[i], RISES, label = "peak") } }
    }

/** Rows of points as lines. */
internal fun Path.goAlong(
    points: List<Offset>,
    density: Float,
) {
    for ((i, point) in points.withIndex()) {
        if (i == 0) moveTo(point.x * density, point.y * density) else lineTo(point.x * density, point.y * density)
    }
}

private const val DAMPING = 0.9f
private const val STIFFNESS = 420f

/** How everything in a chart moves. */
internal val RISES: FiniteAnimationSpec<Float> = spring(DAMPING, STIFFNESS, visibilityThreshold = 0.05f)

/** Free above the drawing, when the letters are as large as usual. */
private const val ABOVE = 10f
