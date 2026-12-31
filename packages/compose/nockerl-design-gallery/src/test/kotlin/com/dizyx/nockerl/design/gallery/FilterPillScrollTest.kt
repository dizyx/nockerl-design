package com.dizyx.nockerl.design.gallery

import android.content.Context
import android.view.accessibility.AccessibilityManager
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performMouseInput
import com.dizyx.nockerl.design.components.NockerlFilterValue
import kotlinx.coroutines.launch
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The filter of a page and scrolling: the pill falls off the page and comes back, and the page goes where it should. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h860dp-mdpi")
class FilterPillScrollTest {
    @Before
    fun host() = declareHostActivity()

    private val pages = FilterPages()

    @Test
    fun `scrolling down lets it fall off the page, and scrolling up brings it back`() =
        pages.show {
            val home = edge()
            assertTrue("$home", home != null)
            scroll(9f)
            assertEquals("not for a little: ${place()}", home, edge())
            scroll(11f)
            assertEquals("nothing of it is left", null, edge())
            // A finger there is for the page.
            tap(pillPlace().center)
            assertEquals(false to emptyList<String>(), isOpen() to pages.heard())
            scroll(-4f)
            assertEquals(null, edge())
            scroll(-4f)
            assertEquals(home, edge())
            // At the top it is always there, whoever has moved the page.
            scroll(300f)
            assertEquals(null, edge())
            goesTo(0)
            assertEquals(home, edge())
        }

    @Test
    fun `on its way it turns around where it is`() =
        pages.show {
            val low = edge()!!.bottom
            clock.autoAdvance = false
            finger {
                down(Offset(120f, 500f))
                repeat(8) { moveBy(Offset(0f, -8f)) }
            }
            val places = mutableListOf<Float>()
            passes(48) { places += edge()!!.bottom - low }
            finger { repeat(4) { moveBy(Offset(0f, 8f)) } }
            passes(600) { places += (edge()?.bottom ?: 860f) - low }
            assertTrue("$places", places.max() in 1f..60f)
            assertEquals("$places", 0f, places.last())
            assertTrue("it never jumps: $places", places.zipWithNext().all { (one, next) -> next - one in -30f..30f })
        }

    @Test
    fun `only somebody who scrolls himself lets it fall, and nothing that moves the page`() =
        pages.show {
            val home = edge()
            goesTo(7)
            assertEquals("the app has moved it", home, edge())
            runOnIdle { pages.scope.launch { pages.page.animateScrollBy(300f) } }
            waitForIdle()
            assertEquals(home, edge())
            wheel(-1f)
            assertEquals(home, edge())
            wheel(1f)
            assertEquals("a wheel is somebody", null, edge())
            goesTo(3)
            assertEquals("the app does not bring it back either", null, edge())
            wheel(-1f)
            assertEquals(home, edge())
        }

    @Test
    fun `whoever can not see it always finds it, and so does the keyboard`() {
        pages.show {
            val home = edge()
            scroll(200f)
            assertEquals(null, edge())
            press(Key.Tab)
            assertEquals("Filter, 24 widgets", focused())
            // There is the ring of the keyboard around it, too.
            assertEquals(home!!.center, edge()!!.center)
        }
        val manager = RuntimeEnvironment.getApplication().getSystemService(Context.ACCESSIBILITY_SERVICE)
        shadowOf(manager as AccessibilityManager).setTouchExplorationEnabled(true)
        pages.show {
            val home = edge()
            scroll(200f)
            assertEquals(home, edge())
        }
    }

    @Test
    fun `while it is open it stays, and opening it brings it back`() =
        pages.show {
            tapPill()
            val open = edge()
            scroll(200f)
            assertEquals(open, edge())
            tapPill()
            scroll(200f)
            assertEquals(null, edge())
            runOnIdle { pages.expanded = true }
            waitForIdle()
            assertEquals(open, edge())
        }

    @Test
    fun `for something new the page goes to its top, and without a filter back to where it was`() =
        pages.show {
            scroll(500f)
            scroll(-20f)
            val before = place()
            assertTrue("$before", before.first > 0)
            tapPill()
            tap("Web")
            assertEquals(0 to 0, place())
            tap("Code")
            assertEquals(0 to 0, place())
            tap("Clear the filter")
            assertEquals(before, place())
            assertEquals(NockerlFilterValue(), pages.value)
            assertTrue(edge() != null)
        }

    @Test
    fun `whoever has only tried something is where he was`() {
        pages.tries = true
        pages.show {
            scroll(500f)
            scroll(-20f)
            val before = place()
            tapPill()
            val web = place("Web").center
            clock.autoAdvance = false
            finger { down(web) }
            passes(400)
            assertEquals(0 to 0, place())
            finger { moveBy(Offset(0f, -300f)) }
            finger { up() }
            clock.autoAdvance = true
            waitForIdle()
            assertEquals(before, place())
        }
    }

    private fun place(): Pair<Int, Int> = pages.page.run { firstVisibleItemIndex to firstVisibleItemScrollOffset }

    @OptIn(ExperimentalTestApi::class)
    private fun FilterHand.wheel(way: Float) {
        test.onRoot().performMouseInput {
            moveTo(Offset(120f, 420f))
            scroll(way)
        }
        waitForIdle()
    }
}
