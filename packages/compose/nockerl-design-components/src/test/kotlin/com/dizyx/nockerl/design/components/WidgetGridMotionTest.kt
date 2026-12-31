package com.dizyx.nockerl.design.components

import androidx.compose.runtime.BroadcastFrameClock
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.geometry.Offset
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.yield
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The cards of a page with widgets on their way. Two squares of 200 stand beside each other here, with 12 between them. */
class WidgetGridMotionTest {
    private val motion = WidgetGridMotion(GridSize(wide = 1000, least = 140f, density = 1f), screen = 400)

    @Test
    fun `at first all of them simply are there`() =
        lives {
            goes("abC")
            assertFalse("nobody has to come", motion.isMoving)
            assertEquals("the guess was four beside each other. Nobody glides from it", Offset(0f, 212f), at("C"))
            assertEquals(listOf(1.0, 1.0, 1.0), motion.made().map { it.seen })
            assertEquals("a square and a tall one below each other", 624, motion.highNow())
        }

    @Test
    fun `what a filter takes away fades where it is, and the others glide to their places`() =
        lives { passes ->
            goes("abcd")
            goes("ad")
            assertEquals("nobody jumps", Offset(212f, 212f), at("d"))
            assertEquals("nor does the page", 412, motion.highNow())
            assertEquals("the ones that go are below all others", listOf("b", "c", "a", "d"), made())
            passes(56)
            assertEquals(0.5, card("b").seen, 0.05)
            assertEquals("it stays where it is", Offset(212f, 0f), at("b"))
            assertTrue("and the other one is on its way", at("d").y in 20f..200f)
            passes(68)
            assertEquals("both are gone, and nobody has waited for the end", listOf("a", "d"), made())
            assertTrue(motion.isMoving)
            passes(500)
            assertEquals(Offset(212f, 0f), at("d"))
            assertEquals(200, motion.highNow())
            assertFalse(motion.isMoving)
        }

    @Test
    fun `what comes waits until the others have made room`() =
        lives { passes ->
            goes("ad")
            goes("abcd")
            passes(88)
            assertEquals(listOf(0.0, 0.0), listOf("b", "c").map { card(it).seen })
            assertEquals("a little smaller at its beginning", 0.94, card("b").large, 0.0)
            passes(92)
            assertEquals(0.5, card("b").seen, 0.05)
            passes(500)
            assertEquals(1.0, card("b").seen, 0.0)
            assertEquals(1.0, card("b").large, 0.0)
        }

    @Test
    fun `a filter back and forth, quickly`() =
        lives { passes ->
            goes("abcd")
            for (time in listOf(40, 8, 100, 24, 4, 160, 60)) {
                goes("ad")
                passes(time)
                goes("abcd")
                passes(time / 2)
            }
            passes(400)
            goes("ad")
            passes(60)
            goes("abcd")
            val seen = card("b").seen
            assertEquals(0.5, seen, 0.05)
            passes(4)
            assertTrue("one that comes back turns around, and does not begin again", card("b").seen > seen)
            passes(800)
            assertEquals(listOf("a", "b", "c", "d"), made())
            assertEquals(listOf(1.0, 1.0, 1.0, 1.0), motion.made().map { it.seen })
            val places = listOf(Offset(0f, 0f), Offset(212f, 0f), Offset(0f, 212f), Offset(212f, 212f))
            assertEquals(places, "abcd".map { at("$it") })
            assertEquals(412, motion.highNow())
        }

    @Test
    fun `one that has not begun to come, and is not wanted any more, is gone at once`() =
        lives { passes ->
            goes("ad")
            goes("abcd")
            passes(40)
            goes("ad")
            assertEquals(listOf("a", "d"), made())
        }

    @Test
    fun `in a window that gets wider, they glide only when more of them stand beside each other`() =
        lives { passes ->
            goes("abc")
            fits(480)
            assertEquals("everybody has a new place at once", Offset(246f, 0f), at("b"))
            assertFalse(motion.isMoving)
            fits(632)
            assertEquals("the third one was in the next row a moment ago", Offset(0f, 246f), at("c"))
            passes(600)
            assertEquals(Offset(432f, 0f), at("c"))
            assertFalse("three beside each other are no phone", motion.isOnPhone)
        }

    @Test
    fun `only what is near the window is made`() {
        val all = ('a'..'z').joinToString("")
        lives { passes ->
            goes(all)
            assertEquals("the window, and half of one below it", all.take(6), made().joinToString(""))
            motion.see(above = 1272f, screen = 400)
            assertEquals("rows 5 to 8", all.substring(10, 18), made().joinToString(""))
            // Whoever somebody still sees going away or gliding is there until then.
            goes("abcdefghijklmnopz")
            assertEquals("qr" + "klmnopz", made().joinToString(""))
            motion.see(above = 0f, screen = 400)
            assertEquals("qr" + "abcdef" + "klmnopz", made().joinToString(""))
            passes(800)
            assertEquals("abcdef", made().joinToString(""))
        }
    }

    @Test
    fun `whoever has the focus scrolls away and does not lose it`() {
        val all = ('a'..'z').joinToString("")
        lives {
            goes(all)
            val card = card("b")
            motion.reaches(card, hasFocus = true)
            motion.see(above = 2120f, screen = 400)
            assertTrue("b" in made())
            motion.reaches(card, hasFocus = false)
            assertFalse("b" in made())
        }
    }

    /** A page as a word: small letters are squares, and large ones are tall. */
    private fun goes(page: String) {
        motion.show(page.map { GridCell("$it", GridTakes(if (it.isUpperCase()) TALL else SQUARE)) })
        motion.fit(size, isForPhone = true)
        motion.made()
    }

    private var size = GridSize(wide = 412, least = 140f, density = 1f)

    private fun fits(wide: Int) {
        size = size.copy(wide = wide)
        motion.fit(size, isForPhone = true)
    }

    private fun made(): List<String> = motion.made().map { it.id }

    private fun card(id: String): GridCard = motion.made().single { it.id == id }

    private fun at(id: String): Offset = card(id).run { Offset(box.left + x.at.toFloat(), box.top + y.at.toFloat()) }

    /** Lets it live, and looks at it four times as often as a screen does. */
    private fun lives(does: suspend (passes: suspend (milliseconds: Int) -> Unit) -> Unit) =
        runBlocking {
            val clock = BroadcastFrameClock()
            val lives = launch(clock) { motion.live() }
            var now = 0L
            does { time ->
                repeat(time / 4) {
                    Snapshot.sendApplyNotifications()
                    yield()
                    now += 4_000_000
                    clock.sendFrame(now)
                    yield()
                }
            }
            lives.cancel()
        }
}
