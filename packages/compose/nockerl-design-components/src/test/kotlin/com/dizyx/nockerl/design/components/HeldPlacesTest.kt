package com.dizyx.nockerl.design.components

import org.junit.Assert.assertEquals
import org.junit.Test

/** What somebody looks at stays where it is on the screen. Each row is 100 high here, and the window 300. */
class HeldPlacesTest {
    private val list = HeldPlaces()

    private fun rows(
        names: String,
        vararg heights: Pair<String, Int>,
        room: Int = 300,
        touched: Float? = null,
    ) {
        val ids = names.split(" ")
        val all = ids.associateWith { 100 } + heights
        list.change(ids, all, guess = 100, above = 0, below = 0, room = room, touched = touched)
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
        assertEquals("not a little less", -0.1f, list.scrollBy(-0.1f), 0f)
        assertEquals("the beginning", -199.9f, list.scrollBy(-1000f), 0.001f)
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
        list.scrollBy(100f)
        list.hold("d")
        assertEquals(listOf(250), onScreen("d"))
        for (high in listOf(300, 200, 100)) {
            rows("a b c d e f g h", "b" to high, "d" to 500 - high)
            assertEquals("$high", listOf(250), onScreen("d"))
        }
    }

    @Test
    fun `what he has touched in a row stays there, too, whatever comes above it`() {
        rows("a b c", "b" to 800)
        list.scrollBy(200f)
        list.hold("b", inside = 250f)
        assertEquals("he has touched it at 150", listOf(-100), onScreen("b"))
        rows("a b c", "b" to 844, touched = 294f)
        assertEquals(listOf(-144), onScreen("b"))
        rows("new a b c", "b" to 844, touched = 294f)
        assertEquals(listOf(-144), onScreen("b"))
    }

    @Test
    fun `as long as he sees it, it stays, and after that the first one that he sees`() {
        rows("a b c d e f g h")
        list.hold("d")
        list.scrollBy(150f)
        rows("a b c d e f g h", "b" to 300)
        assertEquals("d is still there", listOf(-250, 50, 150), onScreen("b c d"))
        list.scrollBy(200f)
        rows("a b c d e f g h", "e" to 200)
        assertEquals("he doesn't see d any more", listOf(-50, 50, 250), onScreen("d e f"))
        list.hold(null)
        list.scrollBy(-1000f)
        rows("new a b c d e f g h", "b" to 300, "e" to 200)
        assertEquals("the beginning", listOf(0, 100), onScreen("new a"))
    }

    @Test
    fun `a row that has to be in view begins at the upper edge, or stays when somebody sees it well`() {
        list.leadTo("f", part = 0.5f)
        rows("a b c d e f g h i j")
        assertEquals(listOf(0), onScreen("f"))
        rows("new a b c d e f g h i j")
        assertEquals("nothing pushes it away", listOf(0), onScreen("f"))
        list.leadTo("g", part = 0.5f)
        rows("new a b c d e f g h i j")
        assertEquals("100 is in the upper half of 300", listOf(100), onScreen("g"))
        list.leadTo("b", part = 0.5f)
        rows("new a b c d e f g h i j")
        assertEquals("one above the edge comes back", listOf(0), onScreen("b"))
    }

    @Test
    fun `the last row goes up while it unfolds, until somebody scrolls`() {
        list.leadTo("d", part = 0.5f)
        for ((high, at) in listOf(100 to 200, 250 to 50, 900 to 0)) {
            rows("a b c d", "d" to high)
            assertEquals("$high", listOf(at), onScreen("d"))
        }
        list.scrollBy(-20f)
        rows("a b c d", "d" to 950)
        assertEquals(listOf(20), onScreen("d"))
    }

    @Test
    fun `a row that stands well only as far as anybody has guessed goes up, too`() {
        val ids = listOf("a", "b", "c", "d", "e")
        list.leadTo("b", part = 0.5f)
        for ((heights, at) in listOf(emptyMap<String, Int>() to 100, mapOf("a" to 400, "b" to 100) to 0)) {
            list.change(ids, heights, guess = 100, above = 0, below = 0, room = 300)
            assertEquals("$heights", listOf(at), onScreen("b"))
        }
    }

    @Test
    fun `when the one that he holds is gone, the first one that he sees counts`() {
        rows("a b c d e f g h")
        list.scrollBy(150f)
        list.hold("c")
        rows("new a b d e f g h")
        assertEquals(listOf(-50, 50), onScreen("b d"))
        rows("d e f g h")
        assertEquals("nothing is above it any more", listOf(0), onScreen("d"))
    }

    @Test
    fun `when some of them change places, most of the ones that he sees stay where they are`() {
        rows("a b c d e f g h")
        list.scrollBy(150f)
        assertEquals(listOf(-50, 50, 150, 250), onScreen("b c d e"))
        rows("a c d e f g h b")
        assertEquals("the first one that he sees goes to the end", listOf(50, 150, 250), onScreen("c d e"))
        rows("b a c d e f g h")
        assertEquals("one from below goes to the beginning", listOf(50, 150, 250), onScreen("c d e"))
        rows("b a d e c f g h")
        assertEquals(
            "c goes two further, and only what is above it moves",
            listOf(50, 150, 250, 350),
            onScreen("a d e c"),
        )
        rows("b a d f e c g h")
        assertEquals("one more comes between them", listOf(50, 150, 250, 350), onScreen("a d f e"))
    }

    @Test
    fun `made anew, it begins where it was`() {
        list.startsAt("d" to 40f)
        list.change(emptyList(), emptyMap(), guess = 100, above = 0, below = 0, room = 300)
        rows("a b c d e f g h")
        assertEquals(listOf(-60, 40), onScreen("c d"))
        assertEquals("c" to -60f, list.first())
        rows("a b c d e f g h", "a" to 300)
        assertEquals("only at the beginning", listOf(-60, 40), onScreen("c d"))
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

    @Test
    fun `also in another order only the rows near the window exist, before anybody has seen them`() {
        val many = List(300) { "row$it" }
        list.startsAt("row100" to 0f)
        assertEquals("made anew", 97..102, list.near(many, guess = 100, further = 200))
        list.change(many, emptyMap(), guess = 100, above = 40, below = 0, room = 300)
        assertEquals(97..105, list.near(many, guess = 100, further = 200))
        val now = many - "row101" + "row101"
        assertEquals("one of them has gone to the end", 97..105, list.near(now, guess = 100, further = 200))
        val later = many.drop(50)
        assertEquals("fifty above are gone", 47..55, list.near(later, guess = 100, further = 200))
    }
}
