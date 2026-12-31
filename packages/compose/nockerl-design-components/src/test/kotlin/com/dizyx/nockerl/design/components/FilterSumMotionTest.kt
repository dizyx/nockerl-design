package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

/** What stands on the pill of a filter, in each moment after something has changed. */
class FilterSumMotionTest {
    private val motion = SumMotion()
    private val number = SumPart()
    private val kind = SumPart()

    @Test
    fun `whoever stands there already slides to his new place and never jumps`() {
        places(number to -40f, kind to 10f)
        assertEquals("at first all of it is simply there", listOf(-40f, 10f), sees(1).last())

        // A project comes behind both of them, and the pill gets wider to its two sides.
        val project = SumPart()
        places(number to -80f, kind to -30f, project to 30f)
        val slides = sees(4)
        assertSlides(listOf(listOf(-40f, 10f)) + slides)
        assertTrue("what is new comes softly, too: ${project.part}", project.part in 0f..0.5f)

        // Before they are there, that one is gone again.
        places(number to -40f, kind to 10f)
        val goesBack = sees(40)
        assertSlides(slides.takeLast(1) + goesBack)
        assertEquals(listOf(-40f, 10f), goesBack.last())
    }

    @Test
    fun `more rolls up, fewer rolls down, and the first number is simply there`() {
        assertEquals(1f, motion.counts(9).come)
        for ((next, way) in listOf(10 to 1, 24 to 1, 3 to -1, 0 to -1)) {
            val old = motion.count?.number
            val now = motion.counts(next)
            assertEquals("$next", old to way, now.old to now.way)
            val seen = pictures(look = { now.gone to now.come }, most = 25) { motion.live() }
            assertTrue("$next: ${seen.first()}", seen.first().first < 0.2f && seen.first().second < 0.2f)
            assertEquals("$next", 1f to 1f, seen.last())
        }
        assertEquals("nothing rolls for the same number", 1f, motion.counts(0).come)
    }

    private fun places(vararg all: Pair<SumPart, Float>) {
        all.forEach { (part, x) -> motion.places(part, x) }
        motion.isPlaced(all.map { it.first })
    }

    /** Where the number and the kind stand in so many pictures. */
    private fun sees(most: Int): List<List<Float>> =
        pictures(look = { listOf(number, kind).map { it.at!! + it.aside } }, most) { motion.live() }

    /** All of this way is 40 long, and from one picture to the next it is never more than a third of it. */
    private fun assertSlides(seen: List<List<Float>>) =
        seen.zipWithNext().forEachIndexed { i, (one, next) ->
            val most = one.zip(next).maxOf { (from, to) -> abs(to - from) }
            assertTrue("$most in picture $i: $seen", most <= 40 / 3f)
        }
}
