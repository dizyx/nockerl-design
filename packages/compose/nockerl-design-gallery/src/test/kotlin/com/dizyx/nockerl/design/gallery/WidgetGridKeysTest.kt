package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.withKeyDown
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation
import kotlin.math.roundToInt

/**
 * Keyboard menu, arrow-key moving, focus preservation, and TalkBack custom action tests for [NockerlWidgetGrid], ported
 * from the web's `pictures/widget-grid-keys.browser.ts` plus Android TalkBack actions.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h970dp-mdpi")
class WidgetGridKeysTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
    }

    @Test
    fun `with the keyboard, Move in its menu lifts a card, the arrows move it, and Enter keeps it with the focus`() {
        val h = WidgetGridHarness(widgets = "abcdefg", wide = 852)
        h.show {
            reachHead(h, "b")
            onRoot().performKeyInput { pressKey(Key.Menu) }
            waitForIdle()
            onNodeWithText("Move").assertExists()
            onNodeWithText("Take away").assertExists()
            onNodeWithText("Move").assertIsFocused()

            onNodeWithText("Move").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            val moveNode = onNode(hasContentDescription("Move b.", substring = true))
            moveNode.assertIsFocused()

            val announcements = mutableListOf<String>()
            val sequence =
                listOf(
                    Key.DirectionRight,
                    Key.DirectionDown,
                    Key.DirectionLeft,
                    Key.MoveHome,
                    Key.MoveEnd,
                    Key.DirectionUp,
                )
            for (key in sequence) {
                moveNode.performKeyInput { pressKey(key) }
                waitForIdle()
                announcements += gridSays()
            }
            assertEquals(listOf("3 of 7", "7 of 7", "6 of 7", "1 of 7", "7 of 7", "3 of 7"), announcements)
            assertEquals("not committed before Enter", emptyList<String>(), h.calls)

            moveNode.performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(listOf("order acbdefg"), h.drainCalls())
            assertEquals("acbdefg", h.widgets)
            cardHead("b").assertIsFocused()
        }
    }

    @Test
    fun `Shift and F10 opens the same menu with Move first`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852, growsIds = mapOf("b" to LARGE))
        h.show {
            reachHead(h, "b")
            onRoot().performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.F10) } }
            waitForIdle()
            onNodeWithText("Move").assertIsFocused()
            onNodeWithText("Make larger").assertDoesNotExist()
            onNodeWithText("Take away").assertExists()
        }
    }

    @Test
    fun `beside a wide one, the arrows go from place to place, and whoever counts does that as he sees them`() {
        val h = WidgetGridHarness(widgets = "a1bc", wide = 419)
        h.show {
            reachHead(h, "b")
            onRoot().performKeyInput { pressKey(Key.Menu) }
            waitForIdle()
            onNodeWithText("Move").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            val moveNode = onNode(hasContentDescription("Move b.", substring = true))
            val announcements = mutableListOf<String>()
            for (key in listOf(Key.DirectionRight, Key.DirectionLeft, Key.MoveHome, Key.MoveEnd)) {
                moveNode.performKeyInput { pressKey(key) }
                waitForIdle()
                announcements += gridSays()
            }
            assertEquals(listOf("4 of 4", "2 of 4", "1 of 4", "4 of 4"), announcements)
            moveNode.performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(listOf("order a1cb"), h.drainCalls())
            cardHead("b").assertIsFocused()
        }
    }

    @Test
    fun `Escape puts it back, and the focus is where it was`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show {
            val before = cardCorner("c")
            reachHead(h, "c")
            onRoot().performKeyInput { pressKey(Key.Menu) }
            waitForIdle()
            onNodeWithText("Move").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            val moveNode = onNode(hasContentDescription("Move c.", substring = true))
            moveNode.performKeyInput {
                pressKey(Key.MoveHome)
                pressKey(Key.Escape)
            }
            waitForIdle()
            assertEquals(before, cardCorner("c"))
            assertEquals(emptyList<String>(), h.calls)
            cardHead("c").assertIsFocused()
            assertEquals("Back to 3 of 4", gridSays())
        }
    }

    @Test
    fun `whoever goes on with Tab keeps it, and a click on another card puts it there`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852)
        h.show {
            reachHead(h, "a")
            onRoot().performKeyInput { pressKey(Key.Menu) }
            waitForIdle()
            onNodeWithText("Move").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            val moveA = onNode(hasContentDescription("Move a.", substring = true))
            moveA.performKeyInput {
                pressKey(Key.DirectionRight)
                pressKey(Key.Tab)
            }
            waitForIdle()
            assertEquals(listOf("order bacd"), h.drainCalls())
            assertEquals("bacd", h.widgets)

            reachHead(h, "d")
            onRoot().performKeyInput { pressKey(Key.Menu) }
            waitForIdle()
            onNodeWithText("Move").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            onRoot().performMouseInput { click(cardHeadPoint("b")) }
            waitForIdle()
            assertEquals(listOf("order dbac"), h.drainCalls())
            assertEquals("dbac", h.widgets)
            cardHead("d").assertIsFocused()
        }
    }

    @Test
    fun `a card that goes out of the window with the keyboard brings the page along`() {
        val h = WidgetGridHarness(widgets = "abcdefghijkl", wide = 419, high = 500)
        h.show {
            reachHead(h, "a")
            onRoot().performKeyInput { pressKey(Key.Menu) }
            waitForIdle()
            onNodeWithText("Move").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            val moveA = onNode(hasContentDescription("Move a.", substring = true))
            repeat(4) {
                moveA.performKeyInput { pressKey(Key.DirectionDown) }
                waitForIdle()
            }
            assertTrue("page scrolled down: ${h.scroll.value}", h.scroll.value > 200)
            val windowTop = cardPlace("a").top
            val windowBottom = cardPlace("a").bottom
            assertTrue("card in view: top=$windowTop bottom=$windowBottom", windowTop >= -5f && windowBottom <= 525f)
            moveA.performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
        }
    }

    @Test
    fun `the focus stays on the card that had it, also when the app puts all of them somewhere else`() {
        val h = WidgetGridHarness(widgets = "abcdefg", wide = 852)
        h.show {
            for (id in listOf("a", "d", "g")) {
                reachHead(h, id)
                for (next in listOf("gfedcba", "cabgfde", "abcdefg")) {
                    h.widgets = next
                    waitForIdle()
                    cardHead(id).assertIsFocused()
                }
            }
        }
    }

    @Test
    fun `in RTL, Left moves forward and Right moves backward`() {
        val h = WidgetGridHarness(widgets = "abcd", wide = 852, isMirrored = true)
        h.show {
            reachHead(h, "a")
            onRoot().performKeyInput { pressKey(Key.Menu) }
            waitForIdle()
            onNodeWithText("Move").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            val moveA = onNode(hasContentDescription("Move a.", substring = true))
            moveA.performKeyInput {
                pressKey(Key.DirectionLeft)
                pressKey(Key.Enter)
            }
            waitForIdle()
            assertEquals(listOf("order bacd"), h.drainCalls())
            assertEquals(cardCorner("b").x.roundToInt() - 217, cardCorner("a").x.roundToInt())
        }
    }

    @Test
    fun `TalkBack actions move before and after neighbors, toggle size, take away, and announce position`() {
        val names =
            mapOf(
                "a" to "Errors",
                "b" to "Messages",
                "c" to "Servers",
                "d" to "Traffic",
                "e" to "Domains",
                "f" to "Log",
                "g" to "Cluster",
                "h" to "Keys",
                "i" to "Checks",
            )
        val h =
            WidgetGridHarness(
                widgets = "abcdefghi",
                wide = 852,
                growsIds = mapOf("b" to LARGE),
                named = names,
            )
        h.show {
            fun actionsOf(name: String) =
                cardHead(name)
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsActions.CustomActions)
                    .orEmpty()

            assertEquals(
                listOf("Move after Messages", "Take away"),
                actionsOf("Errors").map { it.label },
            )
            assertEquals(
                listOf("Move before Errors", "Move after Servers", "Make larger", "Take away"),
                actionsOf("Messages").map { it.label },
            )
            assertEquals(
                listOf("Move before Keys", "Take away"),
                actionsOf("Checks").map { it.label },
            )

            // Move Messages after Servers -> position 3 of 9!
            runOnIdle { actionsOf("Messages").first { it.label == "Move after Servers" }.action() }
            waitForIdle()
            assertEquals(listOf("order acbdefghi"), h.drainCalls())
            assertEquals("3 of 9", gridSays())

            // Move Messages before Servers -> back to 2 of 9!
            runOnIdle { actionsOf("Messages").first { it.label == "Move before Servers" }.action() }
            waitForIdle()
            assertEquals(listOf("order abcdefghi"), h.drainCalls())
            assertEquals("2 of 9", gridSays())

            // Make larger via TalkBack action.
            runOnIdle { actionsOf("Messages").first { it.label == "Make larger" }.action() }
            waitForIdle()
            assertEquals(listOf("b"), h.large)
            assertEquals(listOf("large b"), h.drainCalls())

            // Take away via TalkBack action moves focus to the next card (Servers).
            runOnIdle { actionsOf("Messages").first { it.label == "Take away" }.action() }
            waitForIdle()
            assertEquals(listOf("remove b"), h.drainCalls())
            cardHead("Servers").assertIsFocused()
        }
    }
}
