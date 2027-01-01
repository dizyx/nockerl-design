package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.LongPress
import androidx.compose.ui.hapticfeedback.HapticFeedbackType.Companion.SegmentFrequentTick
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.roundToInt

/**
 * Touch holding, haptics, menu size toggles, large card head-only hold, filter pill edge-scrolling, 58-card composition
 * count, font scale 2.0, and single-column tests for [NockerlWidgetGrid].
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetGridTouchTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    @Test
    fun `with a finger, a swipe scrolls the page, a tap opens, and who stays on one lifts it with haptics`() {
        val h = WidgetGridHarness(widgets = "abcdefghijkl", wide = 419, high = 700)
        h.show {
            val pt = cardHeadPoint("c")
            onRoot().performTouchInput {
                down(pt)
                for (i in 1..10) moveTo(pt - Offset(0f, 20f * i))
                up()
            }
            waitForIdle()
            assertTrue("swipe scrolled page: ${h.scroll.value}", h.scroll.value > 80)
            assertEquals(emptyList<String>(), h.calls)
            assertEquals(false, LongPress in h.felt)

            runBlocking { h.scroll.scrollTo(0) }
            waitForIdle()
            val tapPt = cardHeadPoint("c")
            onRoot().performTouchInput { click(tapPt) }
            waitForIdle()
            assertEquals(listOf("open c"), h.drainCalls())

            mainClock.autoAdvance = false
            h.felt.clear()
            val start = cardHeadPoint("c")
            val to = cardHeadPoint("b")
            touchHold(start)
            assertEquals("strong vibration on lift", listOf(LongPress), h.felt)
            val scrollBefore = h.scroll.value
            onRoot().performTouchInput {
                for (i in 1..8) moveTo(start + (to - start) * (i / 8f))
            }
            rests(500)
            assertEquals("page stayed still while dragging", scrollBefore, h.scroll.value)
            assertTrue("tick vibration when others made room", SegmentFrequentTick in h.felt)
            onRoot().performTouchInput { up() }
            rests(700)
            assertEquals(listOf("order acbdefghijkl"), h.drainCalls())
            assertEquals("acbdefghijkl", h.widgets)
            onNodeWithText("Take away").assertDoesNotExist()
        }
    }

    @Test
    fun `holding without moving opens a menu with Take away, and with nothing else on a card that grows`() {
        val h =
            WidgetGridHarness(
                widgets = "abcd",
                wide = 419,
                growsIds = mapOf("a" to LARGE),
            )
        h.show {
            mainClock.autoAdvance = false
            val pt = cardHeadPoint("a")
            touchHold(pt)
            onRoot().performTouchInput { up() }
            rests(300)
            onNodeWithText("Take away").assertExists()
            onNodeWithText("Move").assertDoesNotExist()
            onNodeWithText("Make larger").assertDoesNotExist()
            assertEquals(emptyList<String>(), h.large)
            onNodeWithText("Take away").performClick()
            rests(700)
            assertEquals(listOf("remove a"), h.drainCalls())
        }
    }

    @Test
    fun `where nobody can move a card or take it away, holding it does nothing, and a tap still makes it larger`() {
        val h =
            WidgetGridHarness(
                widgets = "abcd",
                wide = 419,
                growsIds = mapOf("a" to LARGE),
                canOrder = false,
                canRemove = false,
            )
        h.show {
            mainClock.autoAdvance = false
            val before = cardPlace("a")
            touchHold(cardHeadPoint("a"))
            rests(200)
            assertEquals(before, cardPlace("a"))
            assertTrue("nothing felt", h.felt.isEmpty())
            onRoot().performTouchInput { up() }
            rests(700)
            onNodeWithText("Take away").assertDoesNotExist()
            h.drainCalls()
            h.large = emptyList()
            rests(900)
            onRoot().performTouchInput {
                down(cardHeadPoint("a"))
                up()
            }
            rests(900)
            assertEquals(listOf("large a"), h.drainCalls())
        }
    }

    @Test
    fun `a large card can be held at its head while staying large, and its body still scrolls`() {
        val h =
            WidgetGridHarness(
                widgets = "abcd",
                wide = 419,
                growsIds = mapOf("a" to TALL),
            ).apply { large = listOf("a") }
        h.show {
            val largeBefore = cardPlace("a")
            assertTrue("starts tall", largeBefore.height > 380f)

            // Swiping or holding inside the scrolling body scrolls the list and never lifts the card.
            val row1Before = onNode(hasContentDescription("Row 1, 1m")).fetchSemanticsNode().place.top
            onNodeWithTag("card-a").performTouchInput {
                swipeUp(startY = bottom - 20f, endY = top + 120f)
            }
            waitForIdle()
            val row1After = onNode(hasContentDescription("Row 1, 1m")).fetchSemanticsNode().place.top
            assertTrue("inner list scrolled", row1After < row1Before - 20f)
            assertEquals(emptyList<String>(), h.calls)

            // Holding inside the body for 450 ms does not lift the card.
            mainClock.autoAdvance = false
            h.felt.clear()
            touchHold(Offset(largeBefore.center.x, largeBefore.bottom - 50f))
            assertEquals("body hold did not lift", emptyList<Any>(), h.felt)
            onRoot().performTouchInput { up() }
            rests(200)
            h.drainCalls()

            // Holding on the head DOES lift the card while it remains large!
            val headPt = cardHeadPoint("a")
            val bPt = cardHeadPoint("b")
            touchHold(headPt)
            assertEquals(listOf(LongPress), h.felt)
            onRoot().performTouchInput {
                for (i in 1..6) moveTo(headPt + (bPt - headPt) * (i / 6f))
            }
            rests(500)
            assertTrue("still large while held: h=${cardPlace("a").height}", cardPlace("a").height > 380f)
            onRoot().performTouchInput { up() }
            rests(700)
            assertEquals(listOf("order bacd"), h.drainCalls())
            assertEquals("still large after drop", listOf("a"), h.large)
        }
    }

    @Test
    fun `edge scrolling respects LocalLiesOverPage and keeps the filter pill on screen`() {
        val h =
            WidgetGridHarness(
                widgets = "abcdefghijkl",
                wide = 443,
                high = 640,
                withPill = true,
            )
        h.show {
            mainClock.autoAdvance = false
            val pillBefore = onNode(hasContentDescription("Filter, ", substring = true)).fetchSemanticsNode().place
            val start = cardHeadPoint("a")
            touchHold(start)
            // Drag to just above the filter pill (pill top is ~570dp on a 640dp viewport -> within 72dp edge zone above pill!).
            val abovePill = Offset(start.x, pillBefore.top - 16f)
            onRoot().performTouchInput {
                for (i in 1..6) moveTo(start + (abovePill - start) * (i / 6f))
            }
            repeat(40) {
                mainClock.advanceTimeBy(16L)
                waitForIdle()
            }
            assertTrue("page scrolled down above the pill: ${h.scroll.value}", h.scroll.value > 80)
            val pillAfter = onNode(hasContentDescription("Filter, ", substring = true)).fetchSemanticsNode().place
            assertEquals("filter pill did not fall off the page", pillBefore.top, pillAfter.top, 2f)
            onRoot().performTouchInput { up() }
            rests(600)
        }
    }

    @Test
    fun `58 cards cost no more than the ones near the window, and dragging recomposes zero cards`() {
        val all = (0 until 58).map { i -> ('A' + (i % 26)).toString() + i }
        val h = WidgetGridHarness(widgets = "", wide = 419, high = 700)
        // Use custom 58-widget setup directly to prove composition count.
        val counts = mutableMapOf<String, Int>()
        showInChat(content = {
            Column(Modifier.width(419.dp).height(700.dp).verticalScroll(h.scroll)) {
                NockerlWidgetGrid(
                    widgets = all.map { NockerlWidgetGridItem(it, "Widget $it") },
                    onOrder = { h.calls += "order ${it.size}" },
                    onRemove = {},
                ) { id, _ ->
                    counts[id] = (counts[id] ?: 0) + 1
                    NockerlWidget(title = "Widget $id", modifier = Modifier.testTag("card-$id"))
                }
            }
        }) {
            assertTrue("only near-window cards composed: ${counts.size}", counts.size <= 16)
            val snapshotBefore = counts.toMap()
            mainClock.autoAdvance = false
            val start = cardHeadPoint(all[0])
            touchHold(start)
            onRoot().performTouchInput {
                for (i in 1..15) moveTo(start + Offset(14f * i, 4f * i))
            }
            repeat(20) {
                mainClock.advanceTimeBy(16L)
                waitForIdle()
            }
            assertEquals("zero card recompositions during finger movement", snapshotBefore, counts)
            onRoot().performTouchInput { up() }
            rests(500)
        }
    }

    @Test
    fun `with font scale 2 and in one column, holding and moving work cleanly`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 240, high = 970, fontScale = 2f)
        h.show {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("a")
            val bPt = cardHeadPoint("b")
            assertEquals("one column", 0, cardCorner("a").x.roundToInt())
            assertEquals("b below a", 0, cardCorner("b").x.roundToInt())
            assertTrue("tall enough for 2x font", cardPlace("a").height > 230f)
            touchHold(start)
            onRoot().performTouchInput {
                for (i in 1..6) moveTo(start + (bPt - start) * (i / 6f))
            }
            rests(500)
            onRoot().performTouchInput { up() }
            rests(700)
            assertEquals(listOf("order bacd"), h.drainCalls())
            assertEquals("bacd", h.widgets)
        }
    }
}
