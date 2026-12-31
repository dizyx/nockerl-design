package com.dizyx.nockerl.design.gallery

import androidx.activity.BackEventCompat
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.withKeyDown
import com.dizyx.nockerl.design.components.NockerlFilterValue
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** The filter of a page with the keyboard of a tablet, with the one of a phone, and with "Back". */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h1280dp-mdpi")
class FilterPillKeysTest {
    @Before
    fun host() = declareHostActivity()

    private val pages = FilterPages()

    @Test
    fun `the arrows go through a row, and Tab goes from row to row`() {
        pages.value = NockerlFilterValue(projects = listOf("greenhouse"))
        pages.show {
            press(listOf(Key.Tab, Key.Enter))
            assertEquals("opening puts it on what is chosen", "Greenhouse, works", focused())
            assertEquals(
                listOf("Garden Design, works", "Garden Design, works", "Garden Design, works", "Sails"),
                goes(listOf(Key.DirectionRight, Key.MoveEnd, Key.DirectionRight, Key.MoveHome)),
            )
            assertEquals(
                listOf("All", "Infrastructure", "Code, nothing there"),
                goes(listOf(Key.Tab, Key.DirectionRight, Key.DirectionRight)),
            )
            pages.heard()
            press(Key.Enter)
            assertEquals(listOf("chose code, greenhouse"), pages.heard())
            val itself = "Filter, 0 widgets, Code, Greenhouse"
            assertEquals(listOf(itself, "Clear the filter"), goes(listOf(Key.Tab, Key.Tab)))
            test.onAllNodes(isRoot()).onFirst().performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.Tab) } }
            assertEquals(itself, focused())
            press(Key.Escape)
            assertEquals(false to itself, isOpen() to focused())
        }
    }

    @Test
    fun `whoever types finds a project, and Enter takes the first one`() {
        for ((wide, high) in listOf(443 to 860, 1280 to 800)) {
            pages.size = wide to high
            pages.value = NockerlFilterValue()
            pages.heard()
            pages.show {
                press(listOf(Key.Tab, Key.G, Key.R, Key.E))
                assertEquals("$wide", 1, onAllNodes(hasSetTextAction() and hasText("gre")).fetchSemanticsNodes().size)
                press(Key.Enter)
                assertEquals(true to listOf("opened", "chose greenhouse"), isOpen() to pages.heard())
                assertEquals("the keyboard goes on from there", "Greenhouse, works", focused())
                // Escape first ends the search, and then closes.
                press(listOf(Key.X, Key.Y))
                assertEquals(wide < 620, onAllNodes(hasText(NOBODY)).fetchSemanticsNodes().isNotEmpty())
                press(Key.Escape)
                assertEquals(true to "Greenhouse, works", isOpen() to focused())
                press(Key.Escape)
                assertEquals(false, isOpen())
            }
        }
    }

    @Test
    fun `with a finger the search has the keyboard of the phone, and gives it back`() =
        pages.show {
            tapPill()
            tap("Find a project")
            assertEquals("Find a project", focused())
            tap("Back")
            assertTrue(isThere("Garden") && focused() == null)
            tap("Find a project")
            runOnIdle { pages.back.onBackPressed() }
            waitForIdle()
            assertEquals("back ends the search first", true to true, isOpen() to isThere("Garden"))
            runOnIdle { pages.back.onBackPressed() }
            waitForIdle()
            assertEquals(false, isOpen())
        }

    @Test
    fun `the keyboard of the phone lifts it, and it goes back down after that`() {
        pages.isEmpty = true
        pages.show {
            tapPill()
            val before = edge()!!
            test.keyboard(420)
            waitForIdle()
            val lifted = edge()!!
            assertTrue("$lifted", abs(lifted.bottom - (860 - 420 - 16)) <= 1 && lifted.top >= 12)
            test.keyboard(0)
            waitForIdle()
            assertEquals(before, edge())
            // Another field of the page has nothing to do with it.
            tapPill()
            val closed = edge()
            test.keyboard(420)
            waitForIdle()
            assertEquals(closed, edge())
        }
    }

    @Test
    fun `back shows on its way what it does, and whoever changes his mind has lost nothing`() {
        pages.isEmpty = true
        pages.show {
            tapPill()
            val before = edge()!!
            runOnIdle { pages.back.dispatchOnBackStarted(at(0f)) }
            runOnIdle { pages.back.dispatchOnBackProgressed(at(1f)) }
            waitForIdle()
            assertTrue("${edge()}", edge()!!.top > before.top + 20)
            runOnIdle { pages.back.dispatchOnBackCancelled() }
            waitForIdle()
            assertEquals(true to before, isOpen() to edge())
        }
    }

    @Test
    fun `without a keyboard, the field on a wide page does not say that one can just type`() {
        pages.size = 1280 to 800
        for ((hasKeys, says) in mapOf(false to "Find", true to "Just type")) {
            pages.hasKeys = hasKeys
            pages.show {
                tapPill()
                assertEquals(says, 1, onAllNodes(hasText(says)).fetchSemanticsNodes().size)
            }
        }
    }

    /** Where the keyboard is after each of these. */
    private fun FilterHand.goes(keys: List<Key>) = keys.map { press(it).let { focused() } }

    private fun at(progress: Float) = BackEventCompat(0f, 400f, progress, BackEventCompat.EDGE_LEFT)

    private companion object {
        const val NOBODY = "No project is called that"
    }
}
