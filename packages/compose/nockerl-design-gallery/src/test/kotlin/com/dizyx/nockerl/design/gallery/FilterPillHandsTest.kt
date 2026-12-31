package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.Confirm
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.LongPress
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.SegmentFrequentTick
import androidx.compose.ui.test.click
import androidx.compose.ui.test.up
import com.dizyx.nockerl.design.components.NockerlFilterValue
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What a finger does on the filter of a page. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h860dp-mdpi")
class FilterPillHandsTest {
    @Before
    fun host() = declareHostActivity()

    private val pages = FilterPages()

    @Test
    fun `what somebody rests on is on the page a moment later, and letting go keeps it`() {
        pages.tries = true
        pages.show {
            tapPill()
            pages.heard()
            val (code, web) = place("Code").center to place("Web").center
            clock.autoAdvance = false
            finger { down(code) }
            passes(64)
            assertEquals(emptyList<String>(), pages.heard())
            passes(200)
            assertEquals(listOf("tries code"), pages.heard())
            assertEquals("Filter, 6 widgets, Code", said())
            // Sliding goes from one to the next, also through what lies between.
            finger { repeat(6) { moveBy((web - code) / 6f) } }
            passes(200)
            assertEquals(listOf("tries web"), pages.heard())
            finger { up() }
            passes(48)
            assertEquals(listOf("chose web", "tries nothing"), pages.heard())
            assertEquals(listOf(SegmentFrequentTick, SegmentFrequentTick, Confirm), pages.felt())
            assertEquals("it stays open", true to "Filter, 5 widgets, Web", isOpen() to said())
            // Letting go beside everything leaves all as it was.
            finger { down(code) }
            passes(200)
            finger { repeat(5) { moveBy(Offset(0f, -60f)) } }
            passes(100)
            finger { up() }
            passes(100)
            assertEquals(listOf("tries code", "tries nothing"), pages.heard())
            assertEquals(true to "Filter, 5 widgets, Web", isOpen() to said())
        }
    }

    @Test
    fun `a group takes all of its projects, and holding a project adds it`() =
        pages.show {
            tapPill()
            tap("Boat")
            assertEquals(listOf("opened", "chose boat"), pages.heard())
            assertEquals("Filter, 3 widgets, Boat", said())
            assertTrue("all eight of them", BOAT.all { isThere(it) } && !isThere("Kitchen"))
            tap("Sails")
            hold("Crew")
            assertEquals(listOf("chose sails", "chose sails crew"), pages.heard())
            assertEquals(LongPress, pages.felt().last())
            // From two on, every tap adds one or takes one away.
            tap("Engine")
            tap("Sails")
            tap("Crew")
            assertEquals(listOf("chose sails crew engine", "chose crew engine", "chose engine"), pages.heard())
            tap("Clear the filter")
            // A tap on what is chosen takes it away again.
            tap("House")
            tap("House")
            assertEquals(listOf("chose nothing", "chose house", "chose nothing"), pages.heard())
        }

    @Test
    fun `a tap beside it, a pull down and a second tap close it, and nothing else happens`() =
        pages.show {
            val beside = Offset(60f, 24f)
            val pull = { from: Offset, by: Float -> finger { drags(from, by) } }
            val ways =
                mapOf(
                    "beside" to { tap(beside) },
                    "the pill" to { tapPill() },
                    "from a name" to { pull(place("House").center, 100f) },
                    "from the pill" to { pull(pillPlace().center, 100f) },
                    "back" to { runOnIdle { pages.back.onBackPressed() } },
                )
            for ((name, closes) in ways) {
                tapPill()
                assertEquals(name, true to listOf("opened"), isOpen() to pages.heard())
                closes()
                waitForIdle()
                assertEquals(name, false to listOf("closed"), isOpen() to pages.heard())
            }
            tap(beside)
            assertEquals("closed, the page hears it", listOf("pressed on the page"), pages.heard())
        }

    @Test
    fun `pulled a little and let go, it stays`() {
        pages.isEmpty = true
        pages.show {
            tapPill()
            val before = edge()
            finger { drags(pillPlace().center, 40f, letsGo = false) }
            waitForIdle()
            assertTrue("it goes along: ${edge()} $before", edge()!!.top > before!!.top + 10)
            finger { up() }
            waitForIdle()
            assertEquals(true to before, isOpen() to edge())
            // Quickly, a little is enough.
            finger { drags(pillPlace().center, 75f, rests = false) }
            waitForIdle()
            assertEquals(false, isOpen())
        }
    }

    @Test
    fun `while it opens, somebody can choose already, and ten quick taps end where they should`() =
        pages.show {
            clock.autoAdvance = false
            val at = pillPlace().center
            finger { click(at) }
            passes(96)
            finger { click(place("Web").center) }
            passes(48)
            assertEquals(listOf("opened", "chose web"), pages.heard())
            clock.autoAdvance = true
            waitForIdle()
            clock.autoAdvance = false
            repeat(9) {
                finger { click(at) }
                passes(32 + 16 * it)
            }
            clock.autoAdvance = true
            waitForIdle()
            assertEquals(false, isOpen())
        }

    @Test
    fun `when the phone takes the finger away, nobody has done anything`() =
        pages.show {
            fun isLost(
                name: String,
                at: Offset,
                by: Float = 0f,
            ) {
                val before = isOpen()
                finger { drags(at, by, rests = false, letsGo = false) }
                finger { cancel() }
                waitForIdle()
                assertEquals(name, before to emptyList<String>(), isOpen() to pages.heard())
            }
            isLost("the pill", pillPlace().center)
            tapPill()
            pages.heard()
            for (name in listOf("Code", "Kitchen", "Boat")) isLost(name, place(name).center)
            isLost("beside it", Offset(60f, 24f))
            isLost("pulled down", pillPlace().center, 100f)
        }

    @Test
    fun `scrolling the page while it is open moves the page, and nothing else`() =
        pages.show {
            tapPill()
            pages.heard()
            scroll(200f)
            assertTrue(pages.page.firstVisibleItemIndex > 0)
            assertEquals(true to emptyList<String>(), isOpen() to pages.heard())
        }

    @Test
    fun `an app that opens it itself is asked, and nothing happens without it`() {
        pages.expanded = false
        pages.show {
            tapPill()
            assertEquals(false to listOf("opened"), isOpen() to pages.heard())
            runOnIdle { pages.expanded = true }
            waitForIdle()
            assertEquals(true to emptyList<String>(), isOpen() to pages.heard())
        }
    }

    @Test
    fun `the tap on a chosen project takes it away, and a kind stays`() {
        pages.value = Chosen
        pages.show {
            tapPill()
            tap("Garden Design, works")
            assertEquals(NockerlFilterValue(kind = "code"), pages.value)
        }
    }

    private companion object {
        val BOAT =
            listOf(
                "Anchor",
                "Beekeepingassociation",
                "Crew",
                "Engine",
                "Harbor Fees",
                "Logbook",
                "Sails",
                "Tide Tables",
            )
    }
}
