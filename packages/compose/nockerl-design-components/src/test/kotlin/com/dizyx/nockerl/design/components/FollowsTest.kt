package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

/** Numbers of a drawing that move to where they belong, picture by picture. */
class FollowsTest {
    /** Each one has a place and a height. One that is not there has no height. */
    private val things = Follows<String> { (x) -> listOf(x, 0f) }

    private fun goals(vararg all: Pair<String, List<Float>>) = mapOf(*all)

    private fun moves(
        to: Map<String, List<Float>>,
        most: Int = 300,
        scale: Float = 1f,
    ) = pictures({ things.now }, most, scale) { things.goTo(to) }

    private fun List<Float>.largestStep() = zipWithNext { one, next -> abs(next - one) }.max()

    @Test
    fun `what is new grows where it belongs, and what nobody wants any more gets small where it stands`() {
        things.areAt(goals("a" to listOf(10f, 40f), "b" to listOf(50f, 20f)))
        val all = moves(goals("a" to listOf(30f, 40f), "c" to listOf(90f, 30f)))
        assertEquals("before anything has moved", listOf(10f, 40f), all.first()["a"])
        assertEquals("it comes where it belongs", listOf(90f, 0f), all.first()["c"])
        assertTrue("b stays at its place", all.dropLast(1).all { it.getValue("b").first() == 50f })
        assertEquals("and then it is gone", goals("a" to listOf(30f, 40f), "c" to listOf(90f, 30f)), all.last())
        for ((name, at) in listOf("a" to 0, "b" to 1, "c" to 1)) {
            val way = all.mapNotNull { it[name]?.get(at) }
            assertTrue("$name goes step by step: $way", way.largestStep() in 1f..7f)
        }
        assertTrue("in about half a second: ${all.size}", all.size in 15..45)
    }

    @Test
    fun `whoever wants something else in between lets them turn around, with the speed that they have`() {
        things.areAt(goals("a" to listOf(0f, 0f)))
        val there = moves(goals("a" to listOf(100f, 0f)), most = 7).map { it.getValue("a").first() }
        val back = moves(goals("a" to listOf(0f, 0f))).map { it.getValue("a").first() }
        assertTrue("it is on its way: $there", there.last() in 20f..80f)
        assertEquals(there.last(), back.first(), 0f)
        assertTrue("it goes on for a moment: $back", back[1] > back[0])
        assertEquals(0f, back.last(), 0f)
        assertTrue("step by step", (there + back).largestStep() < 15f)
    }

    @Test
    fun `somebody stops it and wants the same again, and it goes on`() {
        things.areAt(goals("a" to listOf(0f, 0f)))
        val goal = goals("a" to listOf(100f, 0f))
        val first = moves(goal, most = 7).map { it.getValue("a").first() }
        val then = moves(goal).map { it.getValue("a").first() }
        assertTrue("$first, $then", then.first() == first.last() && then.last() == 100f)
        assertEquals("nothing is left to do", 0, moves(goal).size)
    }

    @Test
    fun `without animations it is there in the next picture`() {
        things.areAt(goals("a" to listOf(0f, 0f)))
        val goal = goals("a" to listOf(100f, 7f))
        assertEquals(goal, moves(goal, scale = 0f).take(2).last())
        things.areAt(goals("b" to listOf(3f, 4f)))
        assertEquals("simply there", goals("b" to listOf(3f, 4f)), things.now)
    }
}
