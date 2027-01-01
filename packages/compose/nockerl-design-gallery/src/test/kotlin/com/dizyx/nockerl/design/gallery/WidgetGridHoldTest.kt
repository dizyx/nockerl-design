package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.rightClick
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs
import kotlin.math.roundToInt

/**
 * Mouse holding, pulling, menu, edge scrolling, clamping, RTL, and lifecycle tests for [NockerlWidgetGrid], ported from the
 * web's `pictures/widget-grid-hold.browser.ts`.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h970dp-mdpi")
class WidgetGridHoldTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    @Test
    fun `the mouse pulls a card from the sixth pixel on, the others make room, and the app hears the new order once`() {
        val h = WidgetGridHarness(widgets = "abcdefg", wide = 852)
        h.show {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("a")
            val startCenter = cardCenter("a")
            onRoot().performMouseInput {
                moveTo(start)
                press()
                moveTo(start + Offset(5f, 0f))
            }
            mainClock.advanceTimeByFrame()
            waitForIdle()
            assertEquals("not lifted before 6 px", startCenter, cardCenter("a"))
            onRoot().performMouseInput { moveTo(start + Offset(7f, 0f)) }
            mainClock.advanceTimeByFrame()
            waitForIdle()
            assertTrue("no jump on lift", near(cardCenter("a").x, startCenter.x, 3f))
            rests(500)
            assertTrue("glided to cursor", near(cardCenter("a").x, startCenter.x + 7f, 2f))
            val to = cardHeadPoint("c")
            onRoot().performMouseInput {
                val from = start + Offset(7f, 0f)
                for (i in 1..8) moveTo(from + (to - from) * (i / 8f))
            }
            rests(600)
            assertEquals("order not committed yet", emptyList<String>(), h.calls)
            assertEquals("b closed up to col 0", 0, cardCorner("b").x.roundToInt())
            assertEquals("c closed up to col 1", 217, cardCorner("c").x.roundToInt())
            assertEquals("d stayed at col 3", 651, cardCorner("d").x.roundToInt())
            onRoot().performMouseInput { release() }
            rests(700)
            assertEquals(listOf("order bcadefg"), h.drainCalls())
            assertEquals("bcadefg", h.widgets)
            assertEquals(434, cardCorner("a").x.roundToInt())
            onNodeWithText("Take away").assertDoesNotExist()
        }
    }

    @Test
    fun `a card that somebody pulls is a little larger, lies above the others and has the long shadow`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show {
            mainClock.autoAdvance = false
            val beforeWidth = cardPlace("a").width
            val start = cardHeadPoint("a")
            onRoot().performMouseInput {
                moveTo(start)
                press()
                for (i in 1..3) moveTo(start + Offset(20f * i, 20f * i))
            }
            rests(500)
            val liftedWidth = cardPlace("a").width
            assertTrue("scaled ~1.03x: before=$beforeWidth lifted=$liftedWidth", liftedWidth > beforeWidth * 1.02f)
            onRoot().performMouseInput { release() }
            rests(700)
            assertEquals(beforeWidth, cardPlace("a").width, 1f)
        }
    }

    @Test
    fun `nobody jumps, not when a card lifts, not when the others make room, and not when it sinks into its place`() {
        val h = WidgetGridHarness(widgets = "aBcdefg", wide = 852)
        h.show {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("a")
            val to = cardHeadPoint("d")
            onRoot().performMouseInput {
                moveTo(start)
                press()
                moveTo(start + Offset(60f, 60f))
            }
            val liftFrames =
                List(30) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    cardCorner("a")
                }
            val maxLiftStep = liftFrames.zipWithNext { p, q -> (q - p).getDistance() }.max()
            assertTrue("smooth lift catch-up: maxStep=$maxLiftStep", maxLiftStep < 25f)

            val bBefore = cardCorner("B")
            onRoot().performMouseInput { moveTo(to + Offset(30f, 40f)) }
            val bFrames =
                mutableListOf(bBefore).apply {
                    repeat(35) {
                        mainClock.advanceTimeByFrame()
                        waitForIdle()
                        add(cardCorner("B"))
                    }
                }
            val maxBStep = bFrames.zipWithNext { p, q -> (q - p).getDistance() }.max()
            assertTrue("B glides smoothly: maxStep=$maxBStep", maxBStep < 45f)
            assertTrue("B moved to col 0: ${bFrames.last().x}", bFrames.last().x < 20f)

            val aBeforeSink = cardCorner("a")
            onRoot().performMouseInput { release() }
            val sinkFrames =
                mutableListOf(aBeforeSink).apply {
                    repeat(35) {
                        mainClock.advanceTimeByFrame()
                        waitForIdle()
                        add(cardCorner("a"))
                    }
                }
            val maxSinkStep = sinkFrames.zipWithNext { p, q -> (q - p).getDistance() }.max()
            assertTrue("smooth sink: maxStep=$maxSinkStep", maxSinkStep < 45f)
            rests(500)
            assertEquals("Bcdaefg", h.widgets)
        }
    }

    @Test
    fun `a small one goes to a place beside a wide one, and a wide one keeps its whole width in the page`() {
        val h = WidgetGridHarness(widgets = "a1bc", wide = 419)
        h.show {
            mainClock.autoAdvance = false
            mouseDrag(cardHeadPoint("c"), cardHeadPoint("b"))
            rests(700)
            assertEquals(listOf("order a1cb"), h.drainCalls())
            assertEquals("a1cb", h.widgets)

            val wideStart = cardHeadPoint("1")
            onRoot().performMouseInput {
                moveTo(wideStart)
                press()
                for (i in 1..6) moveTo(wideStart + Offset(150f * i / 6f, -215f * i / 6f))
            }
            rests(500)
            val heldWide = cardPlace("1")
            assertTrue("wide clamped near left edge: left=${heldWide.left}", heldWide.left < 10f)
            assertTrue("wide pulled up slightly past top: top=${heldWide.top}", heldWide.top < 10f)
            assertTrue("wide kept full width: ${heldWide.width}", heldWide.width >= 419f)
            onRoot().performMouseInput { release() }
            rests(700)
            assertEquals(listOf("order 1acb"), h.drainCalls())
            assertEquals(0, cardCorner("1").x.roundToInt())
            assertEquals(0, cardCorner("1").y.roundToInt())
        }
    }

    @Test
    fun `an app that takes the order a moment later, or not at all, sees no jump either`() {
        val h = WidgetGridHarness(widgets = "abcdefg", wide = 852, isDeaf = true)
        h.show {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("a")
            val to = cardHeadPoint("g")
            mouseDrag(start, to, release = false)
            rests(500)
            onRoot().performMouseInput { release() }
            // Settles in new place, then springs back to original place because app ignored onOrder.
            val backFrames =
                List(90) {
                    mainClock.advanceTimeBy(16L)
                    waitForIdle()
                    cardCorner("a")
                }
            val maxBack = backFrames.zipWithNext { p, q -> (q - p).getDistance() }.max()
            val travel = (backFrames.last() - backFrames.first()).getDistance().coerceAtLeast(1f)
            assertTrue("smooth spring-back: ratio=${maxBack / travel}", maxBack / travel < 0.15f)
            assertTrue("returned to col 0", near(cardCorner("a").x, cardCorner("e").x, 4f))

            // Server answers late: glides smoothly to the new order.
            h.widgets = "bcdefga"
            val lateFrames =
                List(40) {
                    mainClock.advanceTimeBy(16L)
                    waitForIdle()
                    cardCorner("a")
                }
            val maxLate = lateFrames.zipWithNext { p, q -> (q - p).getDistance() }.max()
            val lateTravel = (lateFrames.last() - lateFrames.first()).getDistance().coerceAtLeast(1f)
            assertTrue("smooth late accept: ratio=${maxLate / lateTravel}", maxLate / lateTravel < 0.15f)
            rests(400)
            assertTrue("a arrived at last place", cardCorner("a").y > 180f)
        }
    }

    @Test
    fun `without motion, a card is at the mouse and in its place at once`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show(reducedMotion = true) {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("a")
            val to = cardHeadPoint("c")
            mouseDrag(start, to, steps = 4, release = false)
            mainClock.advanceTimeByFrame()
            waitForIdle()
            assertEquals("b moved immediately", 0, cardCorner("b").x.roundToInt())
            assertEquals("c moved immediately", 217, cardCorner("c").x.roundToInt())
            onRoot().performMouseInput { release() }
            mainClock.advanceTimeByFrame()
            waitForIdle()
            assertEquals("a snapped into place immediately", 434, cardCorner("a").x.roundToInt())
        }
    }

    @Test
    fun `a click opens the card, a pull does not, and neither does a hold`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show {
            val pt = cardHeadPoint("b")
            onRoot().performMouseInput { click(pt) }
            waitForIdle()
            assertEquals(listOf("open b"), h.drainCalls())

            mouseDrag(pt, pt + Offset(20f, 0f), steps = 3)
            rests(500)
            assertEquals(emptyList<String>(), h.drainCalls())

            onRoot().performMouseInput { click(pt) }
            waitForIdle()
            assertEquals(listOf("open b"), h.drainCalls())
        }
    }

    @Test
    fun `whoever holds one and lets go without moving it gets its menu, and Take away gives focus to the next one`() {
        org.robolectric.shadows.ShadowInstrumentation
            .getInstrumentation()
            .setInTouchMode(false)
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show {
            mainClock.autoAdvance = false
            val pt = cardHeadPoint("b")
            onRoot().performMouseInput {
                moveTo(pt)
                press()
            }
            mainClock.advanceTimeBy(450L)
            waitForIdle()
            onRoot().performMouseInput {
                moveTo(pt + Offset(2f, 2f))
                release()
            }
            rests(300)
            assertEquals(emptyList<String>(), h.calls)
            onNodeWithText("Take away").assertExists()
            onNodeWithText("Take away").performClick()
            rests(500)
            assertEquals(listOf("remove b"), h.drainCalls())
            assertEquals("acd", h.widgets)
            cardHead("c").assertIsFocused()
        }
    }

    @Test
    fun `the right button opens the same menu, and Escape closes it without calling anything`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show {
            onRoot().performMouseInput { rightClick(cardHeadPoint("c")) }
            waitForIdle()
            onNodeWithText("Take away").assertExists()
            onNodeWithText("Take away").performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            onNodeWithText("Take away").assertDoesNotExist()
            assertEquals(emptyList<String>(), h.calls)
        }
    }

    @Test
    fun `Escape while somebody pulls puts it back, and nothing has happened`() {
        val h = WidgetGridHarness(widgets = "aBcd", wide = 852)
        h.show {
            mainClock.autoAdvance = false
            val beforeA = cardCorner("a")
            val beforeB = cardCorner("B")
            val start = cardHeadPoint("a")
            mouseDrag(start, start + Offset(430f, 30f), release = false)
            rests(500)
            assertEquals("B moved to col 0", 0, cardCorner("B").x.roundToInt())
            onRoot().performKeyInput { pressKey(Key.Escape) }
            onRoot().performMouseInput {
                moveTo(start + Offset(200f, 0f))
                release()
            }
            rests(700)
            assertEquals(beforeA, cardCorner("a"))
            assertEquals(beforeB, cardCorner("B"))
            assertEquals(emptyList<String>(), h.calls)
        }
    }

    @Test
    fun `with a filter, the moved one stands behind the one before it on the page, and hidden ones stay put`() {
        val h = WidgetGridHarness(widgets = "aXbYcZ", shown = "abc", wide = 852)
        h.show {
            mainClock.autoAdvance = false
            mouseDrag(cardHeadPoint("a"), cardHeadPoint("b"))
            rests(700)
            assertEquals(listOf("order XbaYcZ"), h.drainCalls())
            assertEquals("XbaYcZ", h.widgets)
        }
    }

    @Test
    fun `no card can be pulled out of the page`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 419, high = 500)
        h.show {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("b")
            mouseDrag(start, start + Offset(300f, -200f), release = false)
            rests(500)
            val held = cardPlace("b")
            assertTrue("clamped inside right edge: left=${held.left}", held.left < 225f)
            assertTrue("clamped inside top edge: top=${held.top}", held.top > -15f)
            onRoot().performMouseInput { release() }
            rests(500)
            assertEquals(emptyList<String>(), h.calls)
        }
    }

    @Test
    fun `at the lower edge the page scrolls, and the card stays at the mouse`() {
        val h = WidgetGridHarness(widgets = "abcdefghijkl", wide = 419, high = 600)
        h.show {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("a")
            mouseDrag(start, Offset(start.x, 580f), release = false)
            var scrolledFrames = 0
            var maxDrift = 0f
            repeat(80) {
                mainClock.advanceTimeBy(16L)
                waitForIdle()
                if (h.scroll.value in 50..500) {
                    scrolledFrames++
                    val windowTop = cardPlace("a").top
                    val drift = abs((windowTop + 20f) - 580f)
                    if (drift > maxDrift) maxDrift = drift
                }
            }
            assertTrue("scrolled down: scroll=${h.scroll.value}", h.scroll.value > 150)
            assertTrue("observed scrolling frames: $scrolledFrames", scrolledFrames >= 5)
            assertTrue("card stayed near cursor while scrolling: maxDrift=$maxDrift", maxDrift < 30f)

            onRoot().performMouseInput { moveTo(Offset(start.x, 300f)) }
            rests(300)
            val stoppedAt = h.scroll.value
            rests(150)
            assertEquals("scrolling stopped away from edge", stoppedAt, h.scroll.value)
            onRoot().performMouseInput { release() }
            rests(700)
            val heard = h.drainCalls()
            assertEquals(1, heard.size)
            assertTrue(
                "a moved down: ${heard.single()}",
                heard.single().startsWith("order ") && heard.single() != "order abcdefghijkl",
            )
        }
    }

    @Test
    fun `from right to left, it goes to the other side in the same way`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852, isMirrored = true)
        h.show {
            mainClock.autoAdvance = false
            val aPt = cardHeadPoint("a")
            val bPt = cardHeadPoint("b")
            assertTrue("in RTL, b is to the left of a: b=${bPt.x} a=${aPt.x}", bPt.x < aPt.x)
            mouseDrag(aPt, bPt, release = false)
            rests(500)
            assertTrue("a followed pointer left", near(cardHeadPoint("a").x, bPt.x, 12f))
            onRoot().performMouseInput { release() }
            rests(700)
            assertEquals(listOf("order bacd"), h.drainCalls())
            assertEquals("bacd", h.widgets)
        }
    }

    @Test
    fun `the app goes on meanwhile, another card comes, and the one in his hand can go`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("a")
            val to = cardHeadPoint("c")
            mouseDrag(start, to, release = false)
            rests(400)
            h.widgets = "abcdE"
            rests(400)
            assertTrue("still holds a near c", near(cardHeadPoint("a").x, to.x, 12f))
            assertTrue("new card E appeared", cardPlace("E").width > 100f)

            h.widgets = "bcdE"
            rests(400)
            onRoot().performMouseInput { release() }
            rests(400)
            assertEquals(emptyList<String>(), h.calls)
            assertEquals("bcdE", h.widgets)
        }
    }

    @Test
    fun `a page that goes away while somebody holds a card leaves nothing behind`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show {
            mainClock.autoAdvance = false
            val start = cardHeadPoint("a")
            mouseDrag(start, start + Offset(200f, 100f), release = false)
            mainClock.advanceTimeBy(100L)
            waitForIdle()
            h.isGone = true
            waitForIdle()
            onRoot().performMouseInput {
                moveTo(start + Offset(300f, 100f))
                release()
            }
            rests(300)
            h.isGone = false
            rests(400)
            assertEquals(emptyList<String>(), h.calls)
            assertEquals(0, cardCorner("a").x.roundToInt())
        }
    }

    @Test
    fun `without onOrder nobody can pull one, and holding opens the menu at once`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852, canOrder = false, canRemove = true)
        h.show {
            mainClock.autoAdvance = false
            val pt = cardHeadPoint("a")
            onRoot().performMouseInput {
                moveTo(pt)
                press()
            }
            mainClock.advanceTimeBy(450L)
            waitForIdle()
            // Opens immediately after 400 ms, before mouse release!
            onNodeWithText("Take away").assertExists()
            onNodeWithTag("grid").performMouseInput { release() }
            waitForIdle()
            assertEquals(emptyList<String>(), h.calls)
        }

        // Without both onOrder and onRemove (and without grows), holding does nothing.
        val plain = WidgetGridHarness(widgets = "abcd", wide = 852, canOrder = false, canRemove = false)
        plain.show {
            mainClock.autoAdvance = false
            val pt = cardHeadPoint("a")
            mouseDrag(pt, pt + Offset(100f, 0f), steps = 4, release = false)
            mainClock.advanceTimeBy(450L)
            waitForIdle()
            assertEquals(0, cardCorner("a").x.roundToInt())
            onNodeWithText("Take away").assertDoesNotExist()
            onRoot().performMouseInput { release() }
        }
    }
}
