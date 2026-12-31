package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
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

/** Where the filter of a page stands, and what has room in it. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h1280dp-mdpi")
class FilterPillTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it stands in the middle of its page, as far from the edges as it should`() {
        for ((size, its) in SIZES) {
            val (foot, card) = its
            val pages = FilterPages(size.first, size.second).apply { isEmpty = true }
            pages.show {
                val before = pillPlace()
                assertEquals("$size", listOf(size.second - foot, 52f), listOf(before.bottom, before.height))
                assertTrue("$size: $before", abs(before.center.x - size.first / 2f) <= 0.5f)
                tapPill()
                val edge = edge()!!
                val low = size.second - foot
                assertTrue("$size: $edge", abs(edge.width - card) <= 2 && abs(edge.bottom - low) <= 1)
                assertTrue("$size: $edge", abs(edge.center.x - size.first / 2f) <= 1)
                assertEquals("the pill stays where it was", before, pillPlace())
            }
        }
    }

    @Test
    fun `the end of the page is above it, whatever the system needs there`() {
        for (below in listOf(0, 24)) {
            val pages = FilterPages().apply { insets = WindowInsets(bottom = below) }
            pages.show {
                assertEquals(860f - 16 - below, pillPlace().bottom)
                goesTo(99)
                val page = pages.page.layoutInfo
                val last = page.visibleItemsInfo.last()
                // 16 below the pill, 52 for itself and 28 above it.
                assertEquals(96 + below, page.viewportEndOffset - last.offset.y - last.size.height)
            }
        }
    }

    @Test
    fun `it keeps out of what the system needs at the sides, and of nothing twice`() {
        val pages = FilterPages().apply { isEmpty = true }
        pages.insets = WindowInsets(left = 40, bottom = 24)
        pages.show {
            assertEquals(40 + 403 / 2f, pillPlace().center.x, 0.5f)
            tapPill()
            val edge = edge()!!
            assertTrue("$edge", abs(edge.left - 52) <= 1 && abs(edge.right - 431) <= 1)
        }
        // An app that already keeps its page out of there.
        pages.around = Modifier.padding(start = 40.dp, bottom = 24.dp)
        pages.show { assertEquals(40 + 221.5f to 844f, pillPlace().run { center.x to bottom }) }
    }

    @Test
    fun `on a page that still comes in from outside of the window, all of it is in its place already`() {
        val pages = FilterPages().apply { isEmpty = true }
        pages.insets = WindowInsets(bottom = 24)
        pages.around = Modifier.offset(x = 300.dp, y = 500.dp)
        pages.show {
            val pill = pill.fetchSemanticsNode().place
            assertEquals(300 + 221.5f to 500 + 860 - 24 - 16f, pill.center.x to pill.bottom)
        }
    }

    @Test
    fun `a screen reader hears one sentence, and what is chosen`() {
        val pages = FilterPages()
        pages.show {
            assertEquals("Filter, 24 widgets", said())
            for ((value, says) in SAID) {
                runOnIdle { pages.value = value }
                assertEquals(says, said())
            }
        }
    }

    @Test
    fun `an outline lies exactly around what is chosen`() {
        for ((wide, high) in listOf(443 to 860, 1280 to 800)) {
            FilterPages(wide, high).show {
                tapPill()
                for (name in listOf("Web", "Boat", "Garden", "Greenhouse, works")) {
                    tap(name)
                    assertTrue(name, isOn(name))
                    val (picture, its) = screenshot() to place(name)
                    // The names begin where their words do, so the outline lies outside of that.
                    val middle = its.center.y.toInt()
                    val cyan =
                        (0 until its.width.toInt() + 24).map { its.left.toInt() - 12 + it }.filter { x ->
                            x in 0 until picture.width && (-2..2).all { picture.getPixel(x, middle + it).isCyan() }
                        }
                    assertTrue("$name: $cyan around $its", cyan.first() <= its.left + 1 && cyan.last() >= its.right - 2)
                }
            }
        }
    }

    @Test
    fun `it has room for everything`() {
        for ((name, change) in CASES) {
            val pages = FilterPages().apply(change)
            pages.show {
                tapPill()
                assertTrue(name, isOpen())
                val wide = pages.size.first
                val card = edge()!!
                assertTrue("$name: $card", card.left >= 11 && card.right <= wide - 11 && card.top >= 11)
                val things = onAllNodes(CAN_BE_CHOSEN).fetchSemanticsNodes()
                val outside = things.filter { !it.isName && (it.place.left < card.left || it.place.right > card.right) }
                assertEquals(name, emptyList<String>(), outside.map { it.says })
                val chosen = things.filter { it.isChosen && !it.isName }
                val hidden = chosen.filter { it.place.top < card.top || it.place.bottom > pillPlace().top }
                assertEquals("$name: in view", emptyList<String>(), hidden.map { it.says })
                assertTrue("$name: ${pillPlace()}", pillPlace().width <= wide - 32)
            }
        }
    }

    @Test
    fun `turning the phone while it is open keeps it open and in its place`() {
        val pages = FilterPages().apply { isEmpty = true }
        pages.show {
            tapPill()
            runOnIdle { pages.size = 860 to 443 }
            waitForIdle()
            val edge = edge()!!
            assertTrue(isOpen())
            assertTrue("$edge", abs(edge.left - 20) <= 1 && abs(edge.right - 840) <= 1 && edge.top >= 11)
            assertTrue("$edge", abs(edge.bottom - 423) <= 1)
        }
    }

    private companion object {
        /** A page, how far the pill is above its lower edge, and how wide the card is. */
        val SIZES =
            mapOf(
                (443 to 860) to (16f to 419f),
                (852 to 883) to (20f to 812f),
                (800 to 1280) to (20f to 760f),
                (1280 to 800) to (20f to 1000f),
            )

        val SAID =
            listOf(
                NockerlFilterValue(kind = "code") to "Filter, 6 widgets, Code",
                NockerlFilterValue(group = "boat") to "Filter, 3 widgets, Boat",
                Chosen to "Filter, 3 widgets, Code, Design",
                Several to "Filter, 5 widgets, Design, Voice, Kitchen, Sails",
            )

        val CASES =
            mapOf<String, FilterPages.() -> Unit>(
                "320" to {
                    size = 320 to 640
                    value = NockerlFilterValue(kind = "security", projects = listOf("beekeepingassociation"))
                },
                "a phone on its side" to {
                    size = 860 to 360
                    value = NockerlFilterValue(kind = "web")
                },
                "no kinds" to { hasKinds = false },
                "no groups" to { hasGroups = false },
                "no groups on a wide page" to {
                    size = 1280 to 800
                    hasGroups = false
                },
                "no projects" to { projects = emptyList() },
                "one project" to { projects = projects.take(1) },
                "from right to left" to {
                    direction = LayoutDirection.Rtl
                    value = NockerlFilterValue(group = "house")
                },
                "from right to left on a wide page" to {
                    size = 1280 to 800
                    direction = LayoutDirection.Rtl
                },
                "letters twice as large" to { letters = 2f },
                "letters twice as large at 320" to {
                    size = 320 to 640
                    letters = 2f
                    value = Chosen
                },
                "letters twice as large on a wide page" to {
                    size = 1280 to 800
                    letters = 2f
                },
            )

        val CAN_BE_CHOSEN =
            SemanticsMatcher.keyIsDefined(SemanticsProperties.Selected) or
                SemanticsMatcher.keyIsDefined(SemanticsProperties.ToggleableState)
        val SemanticsNode.says: String get() = config[SemanticsProperties.ContentDescription].single()

        /** The names of the groups can be pushed to the side. */
        val SemanticsNode.isName: Boolean get() = says in setOf("All", "Garden", "House", "Boat")
        val SemanticsNode.isChosen: Boolean get() = config.toString().let { "Selected : true" in it || ": On" in it }
    }
}
