package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationVector1D
import androidx.compose.animation.core.spring
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.key
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Constraints
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlin.math.abs

/**
 * The rows of a list that are on their way to another place. Whoever gets another place begins where somebody sees him right
 * now, also in the middle of a way, and keeps the speed that he has.
 */
@Stable
internal class RowSlides {
    private val slides = mutableMapOf<String, RowSlide>()
    private var stood = mapOf<String, Stood>()

    /** Where a row was when it got another place, and the way that it was on. */
    private class Stood(
        val at: Float,
        val slide: RowSlide?,
        val speed: Float,
    )

    /** So far beside its place somebody sees a row right now. */
    fun beside(id: String): Float = slides[id]?.way?.value ?: 0f

    /** The rows stand in another order from now on. Until then each one belongs where [placeOf] says. */
    fun willSlide(
        rows: List<String>,
        placeOf: (String) -> Float?,
    ) {
        stood =
            buildMap {
                for (id in rows) {
                    val at = placeOf(id) ?: continue
                    put(id, Stood(at + beside(id), slides[id], slides[id]?.way?.velocity ?: 0f))
                }
            }
    }

    /** Now they stand in it. A row without a height does not exist. */
    fun begin(
        heightOf: (String) -> Int?,
        placeOf: (String) -> Float?,
    ) {
        for ((id, before) in stood) {
            val from = before.at - (placeOf(id) ?: continue)
            val high = heightOf(id)
            if (high == null || from == 0f) {
                slides -= id
            } else {
                slides[id] = RowSlide(from, high, before.speed, before.slide)
            }
        }
        stood = emptyMap()
    }

    /**
     * All of them go there.
     *
     * @param stepBack whether one steps back while it passes others.
     */
    suspend fun go(stepBack: Boolean) {
        coroutineScope { for (slide in slides.values) launch { slide.goesThere(stepBack) } }
        slides.clear()
    }

    /** For the layer of a row: it is seen where it is on its way. */
    fun GraphicsLayerScope.seen(id: String) {
        val slide = slides[id] ?: return
        translationY = slide.way.value
        alpha = slide.ink.value.coerceIn(0f, 1f)
    }
}

/**
 * The way of a row to its new place.
 *
 * @param from so far away from it the row begins, in pixels.
 * @param high how high the row is.
 * @param speed how fast it was already.
 * @param before the way that it was on.
 */
@Stable
internal class RowSlide(
    from: Float,
    high: Int,
    private val speed: Float,
    before: RowSlide?,
) {
    val way = Animatable(from)

    /** One that passes others steps back while it does, or nobody could read any of them. */
    val ink: Animatable<Float, AnimationVector1D> = Animatable(before?.ink?.value ?: 1f)

    /** As long as it is further away than that, it passes others. One that only makes room for others never does. */
    private val passes = if (abs(from) > 1.5f * high) high / 2f else Float.POSITIVE_INFINITY

    suspend fun goesThere(stepsBack: Boolean) =
        coroutineScope {
            launch { way.animateTo(0f, SLIDES, initialVelocity = speed) }
            if (!stepsBack || coroutineContext[MotionDurationScale]?.scaleFactor == 0f) return@coroutineScope
            launch {
                if (abs(way.value) > passes) {
                    launch { ink.animateTo(PASSING, STEPS_BACK) }
                    snapshotFlow { abs(way.value) }.first { it <= passes }
                }
                ink.animateTo(1f, STEPS_BACK)
            }
        }
}

/**
 * Lets the rows of a list slide as soon as their order is another one. Somebody who only comes or goes makes room for himself.
 *
 * @param ids the rows, in their order.
 * @param stepBack whether one steps back while it passes others.
 * @param onArrived called when all of them are where they belong.
 * @param willSlide called with the rows that stay, before they stand in the other order.
 */
@Composable
internal fun RowSlides.InOrder(
    ids: List<String>,
    stepBack: Boolean,
    onArrived: () -> Unit = {},
    willSlide: (rows: List<String>) -> Unit,
) {
    val before = remember { arrayOf(ids) }
    val moves = remember { intArrayOf(0) }
    if (before[0] != ids) {
        val were = before[0].filter(ids.toSet()::contains)
        if (were != ids.filter(were.toSet()::contains)) {
            willSlide(were)
            moves[0]++
        }
        before[0] = ids
    }
    LaunchedEffect(moves[0]) {
        go(stepBack)
        onArrived()
    }
}

/**
 * Rows below each other in something else that scrolls. One that gets another place slides there, as in a [HeldList], and
 * steps back while it passes others. All of them exist.
 */
@Composable
internal fun <T> SlidingRows(
    rows: List<T>,
    idOf: (T) -> String,
    modifier: Modifier = Modifier,
    row: @Composable (T) -> Unit,
) {
    val ids = rows.map(idOf)
    val slides = remember { RowSlides() }
    val tops = remember { mutableMapOf<String, Float>() }
    slides.InOrder(ids, stepBack = true) { slides.willSlide(it, tops::get) }
    Layout(
        content = { for ((at, item) in rows.withIndex()) key(ids[at]) { Box { row(item) } } },
        modifier = modifier,
    ) { measurables, space ->
        val room = space.copy(minHeight = 0, maxHeight = Constraints.Infinity)
        val real = ids.zip(measurables.map { it.measure(room) }).toMap()
        val wide = maxOf(space.minWidth, real.values.maxOfOrNull { it.width } ?: 0)
        layout(wide, maxOf(space.minHeight, real.values.sumOf { it.height })) {
            var top = 0
            tops.clear()
            for ((id, one) in real) {
                tops[id] = top.toFloat()
                top += one.height
            }
            slides.begin({ real[it]?.height }, tops::get)
            for ((id, one) in real) {
                one.placeRelativeWithLayer(0, tops.getValue(id).toInt()) { with(slides) { seen(id) } }
            }
        }
    }
}

/** Whatever goes to another place goes a very little too far and comes back. */
internal val SLIDES = spring<Float>(dampingRatio = 0.9f, stiffness = 380f)

/** So much of its ink a row has while it passes others, and so soon it has. */
private const val PASSING = 0.25f
private val STEPS_BACK = spring<Float>(dampingRatio = 1f, stiffness = 900f)
