package com.dizyx.nockerl.design.components

import androidx.compose.runtime.BroadcastFrameClock
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.unit.IntSize
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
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

    @Test
    fun `a card that grows stays above its neighbors and changes its size smoothly`() =
        lives { passes ->
            goes("abcd")
            assertEquals(Offset(212f, 0f), at("b"))
            assertEquals(IntSize(200, 200), card("b").sizeNow())
            goesGrowing("abcd", large = setOf("b"))
            assertTrue("growing card rises above neighbors", card("b").isAbove)
            assertEquals("no jump on frame 0: position", Offset(212f, 0f), at("b"))
            assertEquals("no jump on frame 0: size", IntSize(200, 200), card("b").sizeNow())
            passes(120)
            val midAt = at("b")
            val midSize = card("b").sizeNow()
            assertTrue("moves to the left while growing: x=${midAt.x}", midAt.x in 5f..205f)
            assertTrue("width grows smoothly: w=${midSize.width}", midSize.width in 220..405)
            assertTrue("height grows smoothly: h=${midSize.height}", midSize.height in 220..405)
            assertTrue("neighbor a glides down out of the way: y=${at("a").y}", at("a").y in 10f..420f)
            passes(600)
            assertEquals(Offset(0f, 0f), at("b"))
            assertEquals(IntSize(412, 412), card("b").sizeNow())
            assertEquals(Offset(0f, 424f), at("a"))
            assertFalse("settled, no longer above", card("b").isAbove)
            assertFalse(motion.isMoving)
        }

    @Test
    fun `a growing card that turns around mid-way changes size without jumping`() =
        lives { passes ->
            goes("abcd")
            goesGrowing("abcd", large = setOf("b"))
            var prevAt = at("b")
            var prevSize = card("b").sizeNow()
            repeat(20) {
                passes(4)
                val curAt = at("b")
                val curSize = card("b").sizeNow()
                assertTrue("x step small", kotlin.math.abs(curAt.x - prevAt.x) <= 25f)
                assertTrue("w step small", kotlin.math.abs(curSize.width - prevSize.width) <= 25)
                prevAt = curAt
                prevSize = curSize
            }
            // Turn around back to small mid-growth.
            goesGrowing("abcd", large = emptySet())
            assertEquals("no jump on reversal: x", prevAt.x, at("b").x, 0.5f)
            assertEquals("no jump on reversal: size", prevSize, card("b").sizeNow())
            repeat(20) {
                passes(4)
                val curAt = at("b")
                val curSize = card("b").sizeNow()
                assertTrue("reverse x step small", kotlin.math.abs(curAt.x - prevAt.x) <= 25f)
                assertTrue("reverse w step small", kotlin.math.abs(curSize.width - prevSize.width) <= 25)
                prevAt = curAt
                prevSize = curSize
            }
            passes(600)
            assertEquals(Offset(212f, 0f), at("b"))
            assertEquals(IntSize(200, 200), card("b").sizeNow())
            assertFalse(motion.isMoving)
        }

    @Test
    fun `filtering a growing card away lets it fade below the others`() =
        lives { passes ->
            goes("abcd")
            goesGrowing("abcd", large = setOf("b"))
            passes(80)
            assertTrue(card("b").isAbove)
            goes("acd")
            assertFalse("gone card is never above live cards", card("b").isAbove)
            assertTrue(card("b").isGone)
            passes(600)
            assertEquals(listOf("a", "c", "d"), made())
        }

    @Test
    fun `holding lifts a card to 1_03, follows the pointer smoothly, and lets others make room`() =
        lives { passes ->
            goes("abcd")
            motion.hold("a", listOf("b", "a", "c", "d"), Offset(20f, 10f))
            assertTrue("held card is above others", card("a").isAbove)
            assertEquals("no jump on first frame", Offset(0f, 0f), at("a"))
            passes(90)
            assertTrue("lifted partway", card("a").lifted in 0.2..0.8)
            assertTrue("scale rising toward 1.03", card("a").large in 1.005..1.028)
            passes(500)
            assertEquals("fully lifted", 1.0, card("a").lifted, 0.001)
            assertEquals("1.03x scale", 1.03, card("a").large, 0.001)
            assertEquals("caught up to pointer", Offset(20f, 10f), at("a"))
            assertEquals("b moved to first place", Offset(0f, 0f), at("b"))
            motion.letGo(listOf("b", "a", "c", "d"))
            assertTrue("still above while sinking", card("a").isAbove)
            goes("bacd")
            passes(600)
            assertEquals("settled in second place", Offset(212f, 0f), at("a"))
            assertEquals("back to 1.0 scale", 1.0, card("a").large, 0.001)
            assertFalse("no longer above at rest", card("a").isAbove)
        }

    @Test
    fun `when the app does not take the order, cards spring back cleanly after settling`() =
        lives { passes ->
            goes("abcd")
            motion.hold("a", listOf("b", "c", "d", "a"), Offset(212f, 212f))
            passes(400)
            motion.letGo(listOf("b", "c", "d", "a"))
            passes(600)
            // After settling in the wanted order with no app update, motion springs back to abcd.
            passes(800)
            assertEquals(Offset(0f, 0f), at("a"))
            assertEquals(Offset(212f, 0f), at("b"))
            assertFalse(motion.isMoving)
        }

    @Test
    fun `with reduced motion, holding and releasing snap immediately`() =
        lives {
            motion.reducedMotion = true
            goes("abcd")
            motion.hold("a", listOf("b", "a", "c", "d"), Offset(180f, 10f))
            assertEquals(Offset(180f, 10f), at("a"))
            assertEquals(1.03, card("a").large, 0.001)
            assertEquals(Offset(0f, 0f), at("b"))
            motion.letGo(listOf("b", "a", "c", "d"))
            goes("bacd")
            assertEquals(Offset(212f, 0f), at("a"))
            assertEquals(1.0, card("a").large, 0.001)
        }

    /** A page as a word: small letters are squares, and large ones are tall. */
    private fun goes(page: String) {
        motion.show(page.map { GridCell("$it", GridTakes(if (it.isUpperCase()) TALL else SQUARE)) })
        motion.fit(size, isForPhone = true)
        motion.made()
    }

    private fun goesGrowing(
        page: String,
        large: Set<String>,
    ) {
        motion.show(
            page.map { ch ->
                val id = "$ch"
                val base = if (ch.isUpperCase()) TALL else SQUARE
                val takes = if (id in large) GridTakes(LARGE, small = base) else GridTakes(base)
                GridCell(id, takes)
            },
        )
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
