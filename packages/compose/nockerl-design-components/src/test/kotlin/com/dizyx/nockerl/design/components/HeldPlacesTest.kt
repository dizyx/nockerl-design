package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** What somebody looks at stays where it is on the screen. Each row is 100 high here, and the window 300. */
class HeldPlacesTest {
    private val list = HeldPlaces()

    private fun rows(
        names: String,
        vararg heights: Pair<String, Int>,
        above: Int = 0,
        room: Int = 300,
    ) {
        val ids = names.split(" ")
        list.change(ids, ids.associateWith { 100 } + heights, guess = 100, above = above, below = 0, room = room)
    }

    private fun onScreen(names: String) = names.split(" ").map { list.onScreen(it)?.toInt() }

    @Test
    fun `it is as high as what is in it, and never higher than its room`() {
        rows("a b")
        assertEquals(listOf(200, 0), listOf(list.window, list.most))
        rows("a b c d e")
        assertEquals(listOf(300, 200), listOf(list.window, list.most))
        assertEquals(50f, list.scrollBy(50f))
        assertEquals("the end", 150f, list.scrollBy(1000f))
        assertEquals("the beginning", -200f, list.scrollBy(-1000f))
    }

    @Test
    fun `at the beginning, new rows push the others down, and further down nothing moves`() {
        rows("a b c d e f")
        rows("new a b c d e f")
        assertEquals(listOf(0, 100), onScreen("new a"))
        list.scrollBy(250f)
        rows("one two new a b c d e f")
        assertEquals("b is the first one that he sees", listOf(-50, 50), onScreen("b c"))
        rows("one new a b c d e f")
        assertEquals("one above it is gone", listOf(-50, 50), onScreen("b c"))
    }

    @Test
    fun `the row that he has touched stays below his finger, when another one folds up above it`() {
        rows("a b c d e f g h", "b" to 400)
        list.scrollBy(250f)
        list.held = "d"
        assertEquals(listOf(350), onScreen("d"))
        for (high in listOf(300, 200, 100)) {
            rows("a b c d e f g h", "b" to high, "d" to 500 - high)
            assertEquals("$high", listOf(if (high == 100) 300 else 350), onScreen("d"))
        }
    }

    @Test
    fun `as soon as he scrolls, he holds nothing any more`() {
        rows("a b c d e f g h")
        list.held = "d"
        list.scrollBy(150f)
        rows("a b c d e f g h", "b" to 300)
        assertEquals("b begins above the window", listOf(-50, 250), onScreen("b c"))
    }

    @Test
    fun `when the one that he holds is gone, the first one that he sees counts`() {
        rows("a b c d e f g h")
        list.scrollBy(150f)
        list.held = "c"
        rows("new a b d e f g h")
        assertEquals(listOf(-50, 50), onScreen("b d"))
        rows("d e f g h")
        assertEquals("nothing is above it any more", listOf(0), onScreen("d"))
    }

    @Test
    fun `with less room or less in it, it is never scrolled beyond its end`() {
        rows("a b c d e f")
        list.scrollBy(300f)
        rows("a b c d")
        assertEquals(listOf(0, 100, 200), onScreen("b c d"))
        rows("a b c d", room = 1000)
        assertEquals(listOf(0, 300), onScreen("a d"))
    }

    @Test
    fun `only the rows near the window exist, and nobody has to know how high the others are`() {
        val many = List(300) { "row$it" }
        list.change(many, emptyMap(), guess = 100, above = 0, below = 0, room = 300)
        assertEquals(0..5, list.near(many, guess = 100, further = 200))
        list.scrollBy(10_000f)
        assertEquals(97..105, list.near(many, guess = 100, further = 200))
        val taller = (97..105).associate { "row$it" to 140 }
        val before = list.onScreen("row100")
        list.change(many, taller, guess = 100, above = 0, below = 0, room = 300)
        assertEquals("they are higher than the guess", before, list.onScreen("row100"))
        assertEquals("nothing is there", 0, list.near(emptyList(), guess = 100, further = 200).count())
    }
}
