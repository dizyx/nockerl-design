package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

/** What the filter of a page looks like in each moment. The table is the one of the web. */
class FilterShapeTest {
    @Test
    fun `each moment has the same line around it as on the web`() =
        CASES.forEach {
            assertEquals(
                it.what,
                it.outline,
                it.form
                    .corners()
                    .outline(it.form.radius)
                    .asSvg(),
            )
        }

    @Test
    fun `a side never bends inwards, so its foot never sticks out below the mountain`() {
        var seed = 7L

        fun next(
            from: Double,
            to: Double,
        ): Double {
            seed = seed * 48271 % 2147483647
            return from + seed / 2147483647.0 * (to - from)
        }
        repeat(500) {
            val (bottom, corner) = next(60.0, 500.0) to next(PILL_HIGH, 400.0)
            val high = corner + next(0.0, 200.0)
            val corners =
                FilterForm(
                    bottom = bottom,
                    top = bottom * next(0.7, 1.0),
                    corner = corner,
                    shoulder = bottom * next(0.3, 0.6),
                    high = high,
                    tipX = next(-60.0, 60.0),
                    tip = high + next(0.0, 200.0),
                    radius = next(16.0, 26.0),
                ).corners()
            // Going around with the clock, one always turns to the right there, or goes straight on.
            assertTrue(corners.slice(0..2).around() > -0.01)
            assertTrue(corners.slice(4..6).around() > -0.01)
        }
    }

    @Test
    fun `eleven triangles cover all of it, and none of them lies on another one`() =
        CASES.forEach { (what, form) ->
            val corners = form.corners()
            val sizes = corners.triangles(0.0).map { its -> its.map { FilterPoint(it.x, it.y) }.around() }
            assertEquals(FILTER_TRIANGLES.size, sizes.size)
            assertTrue(what, sizes.min() > -0.5)
            assertEquals(what, 1.0, sizes.sum() / corners.around(), 0.0005)
        }

    @Test
    fun `something in the card is seen as soon as the edge has gone over all of it`() {
        val corners = FilterForm(200.0, 200.0, 100.0, 100.0, 100.0, 0.0, 200.0, 0.0).corners()

        fun at(
            x: Int,
            y: Int,
        ) = corners.sees(FilterBox(x.toDouble(), y.toDouble(), 40.0, 40.0))
        val seen = listOf(at(0, 50), at(0, 150), at(-150, 40), at(-150, 55), at(-150, 60), at(-190, 0))
        assertEquals(listOf(1.0, 0.0, 1.0, 0.5, 0.0, 0.0), seen)
    }

    /** Twice the size of what lies between these points. It is negative when they go around it against the clock. */
    private fun List<FilterPoint>.around(): Double =
        indices.sumOf { i ->
            val (one, next) = this[i] to this[(i + 1) % size]
            one.x * next.y - one.y * next.x
        }

    /** The outline in the words of an svg, as the web writes it. */
    private fun List<OutlinePiece>.asSvg(): String =
        mapIndexed { i, piece ->
            val to = "${piece.x.short()} ${piece.y.short()}"
            when (piece) {
                is OutlinePiece.Line -> "${if (i == 0) 'M' else 'L'}$to"
                is OutlinePiece.Arc -> "A${piece.radius.short()} ${piece.radius.short()} 0 0 1 $to"
            }
        }.joinToString("") + "Z"

    /** With two digits at most, as the web writes a number. */
    private fun Double.short(): String {
        val rounded = Math.round(this * 100) / 100.0
        if (rounded != Math.rint(rounded)) return "$rounded"
        return abs(rounded.toLong()).let { if (rounded < 0) "-$it" else "$it" }
    }

    /** What it is in that moment, where its corners want to be, and the line around it. */
    private data class Moment(
        val what: String,
        val form: FilterForm,
        val outline: String,
    )

    private companion object {
        val CASES =
            listOf(
                Moment(
                    "the pill at rest",
                    FilterForm(70.0, 70.0, 52.0, 44.0, 52.0, 0.0, 52.0, 26.0),
                    "M-44 0A26 26 0 0 1 -70 -26L-70 -26A26 26 0 0 1 -44 -52L-44 -52L0 -52L44 -52L44 -52" +
                        "A26 26 0 0 1 70 -26L70 -26A26 26 0 0 1 44 0Z",
                ),
                Moment(
                    "a short pill",
                    FilterForm(40.0, 40.0, 52.0, 14.0, 52.0, 0.0, 52.0, 26.0),
                    "M-14 0A26 26 0 0 1 -40 -26L-40 -26A26 26 0 0 1 -14 -52L-14 -52L0 -52L14 -52L14 -52" +
                        "A26 26 0 0 1 40 -26L40 -26A26 26 0 0 1 14 0Z",
                ),
                Moment(
                    "the card at rest",
                    FilterForm(210.0, 210.0, 288.0, 109.0, 288.0, 0.0, 288.0, 16.0),
                    "M-194 0A16 16 0 0 1 -210 -16L-210 -272A16 16 0 0 1 -194 -288L-109 -288L0 -288L109 -288" +
                        "L194 -288A16 16 0 0 1 210 -272L210 -16A16 16 0 0 1 194 0Z",
                ),
                Moment(
                    "a tap at its left opens it",
                    FilterForm(80.0, 72.0, 54.0, 60.0, 110.0, -40.0, 200.0, 25.0),
                    "M-54.07 0A25 25 0 0 1 -79.06 -25.91L-78.06 -53.44A25 25 0 0 1 -78.02 -54.56L-76 -110" +
                        "L-40 -200L44 -110L70.22 -57.57A25 25 0 0 1 72.58 -50.05L76 -27" +
                        "A23.55 23.55 0 0 1 52.71 0Z",
                ),
                Moment(
                    "a moment later",
                    FilterForm(160.0, 130.0, 120.0, 92.0, 230.0, -12.0, 296.0, 20.0),
                    "M-134.38 0A20 20 0 0 1 -153.79 -24.85L-130.12 -119.53A20 20 0 0 1 -129.86 -120.46" +
                        "L-96.8 -230L-12 -296L87.2 -230L129.54 -121.18A20 20 0 0 1 130.31 -118.78L153.79 -24.85" +
                        "A20 20 0 0 1 134.38 0Z",
                ),
                Moment(
                    "it closes",
                    FilterForm(150.0, 140.0, 120.0, 70.0, 120.0, 0.0, 164.0, 16.0),
                    "M-132.61 0A16 16 0 0 1 -148.56 -17.33L-141.22 -105.33A16 16 0 0 1 -125.28 -120L-70 -120" +
                        "L0 -164L70 -120L125.28 -120A16 16 0 0 1 141.22 -105.33L148.56 -17.33" +
                        "A16 16 0 0 1 132.61 0Z",
                ),
            )
    }
}
