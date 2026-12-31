package com.dizyx.nockerl.design.components

import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.runtime.Stable
import kotlin.math.abs

/**
 * Moves what stands on the pill of a filter. All of it stands in the middle and gets longer or shorter. So what stays there
 * slides to its new place, what is new comes a moment later, and the number rolls. The web moves with the same times.
 */
@Stable
internal class SumMotion : SpringClock(moves = false) {
    private val parts = mutableSetOf<SumPart>()
    private var isNew = true

    /** The number stands there, and maybe another one that goes. */
    var count: RollingCount? = null
        private set

    /**
     * A part of it has its place.
     *
     * @param x how far it begins from the middle, in pixels.
     */
    fun places(
        part: SumPart,
        x: Float,
    ) {
        val was = part.at
        part.at = x
        when {
            was == null -> if (!isNew) goes(part.comes)
            abs(was - x) > 0.5f -> {
                // Whoever is still on his way goes on from where he is.
                part.from = was + part.aside - x
                goes(part.slides)
            }
        }
    }

    /** All of it has its place. Whatever is there in the beginning does not move. */
    fun isPlaced(all: List<SumPart>) {
        isNew = false
        parts.retainAll(all.toSet())
        parts += all
    }

    /** The number that stands there now, and the one before it. */
    fun counts(next: Int): RollingCount {
        val was = count?.number
        val now = RollingCount(next, was.takeIf { it != next })
        if (was == null || was == next) now.time.rest() else moves = true
        return now.also { count = it }
    }

    private fun goes(time: Runs) {
        time.begin()
        moves = true
        draw()
    }

    private val all get() = parts.flatMap { listOf(it.slides, it.comes) } + listOfNotNull(count?.time)

    override fun step() = all.forEach { it.step() }

    override fun isStill(): Boolean = all.all { it.isOver }

    override fun rest() = all.forEach { it.rest() }
}

/** A part of what stands on the pill. */
internal class SumPart {
    /** Where it begins, beside the middle of the pill. Nobody knows it before it has been there. */
    var at: Float? = null
    var from = 0f
    val slides = Runs(280)
    val comes = Runs(300)

    /** So far to the side of its place it is. */
    val aside: Float get() = from * (1 - SOFT.transform(slides.part(280)))

    /** How much of it is there. */
    val part: Float get() = SOFT.transform(comes.part(240, after = 60))
}

/** A number, and the one that was there before it. They roll up when there are more, and down when there are fewer. */
internal class RollingCount(
    val number: Int,
    val old: Int?,
) {
    val time = Runs(330).also { it.begin() }
    val way: Int get() = if (old == null || number > old) 1 else -1

    /** How far the old one has gone, and the new one has come. */
    val gone: Float get() = GOES_IN.transform(time.part(150))
    val come: Float get() = OVER.transform(time.part(260, after = 70))
}

/** A time that runs, in thousandths of a second. */
internal class Runs(
    private val lasts: Int,
) {
    private var now = lasts
    val isOver: Boolean get() = now >= lasts

    fun begin() {
        now = 0
    }

    fun rest() {
        now = lasts
    }

    fun step() {
        if (now < lasts) now++
    }

    /** How much of something is over that takes so [long], [after] a moment. */
    fun part(
        long: Int,
        after: Int = 0,
    ): Float = ((now - after) / long.toFloat()).coerceIn(0f, 1f)
}

/** The way of everything small here: quick at first, and soft at its end. */
internal val SOFT: Easing = CubicBezierEasing(0.2f, 0.8f, 0.2f, 1f)
private val GOES_IN: Easing = CubicBezierEasing(0.42f, 0f, 1f, 1f)

/** The new number goes a little too far first. */
private val OVER: Easing = CubicBezierEasing(0.2f, 0.9f, 0.2f, 1.1f)
