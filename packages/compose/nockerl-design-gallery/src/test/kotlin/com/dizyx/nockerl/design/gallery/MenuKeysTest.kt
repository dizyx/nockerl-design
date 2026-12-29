package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMenuItem
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** What a menu does with a keyboard. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class MenuKeysTest {
    private val app = MenuInApp()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `with a key it begins on the first entry, and with a finger nothing is marked`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        app.show {
            openMenuWithKey()
            assertEquals("Rename", reachedInMenu())
            press(Key.DirectionDown, Key.DirectionDown, Key.DirectionDown, Key.DirectionDown)
            assertEquals("Delete", reachedInMenu())
            press(Key.Enter)
            assertEquals(1 to listOf("closes", "delete"), windows() to app.heard)
            assertEquals("More", reachedInMenu())
            tapMore()
            assertEquals(null, reachedInMenu())
            press(Key.DirectionDown)
            assertEquals("a key after that", "Rename", reachedInMenu())
        }
    }

    @Test
    fun `the keys go through the entries and around, and past the ones that nobody can choose`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        app.items =
            listOf("First", "Second", "Third", "Fourth").map {
                NockerlMenuItem(
                    it,
                    it,
                    enabled =
                        it != "First" && it != "Third",
                )
            }
        app.show {
            openMenuWithKey()
            val ways =
                listOf(Key.DirectionDown, Key.DirectionDown, Key.DirectionUp, Key.MoveHome, Key.MoveEnd, Key.Tab, Key.F)
            val seen = listOf(reachedInMenu()) + ways.map { press(it).run { reachedInMenu() } }
            val expected = listOf("Second", "Fourth", "Second", "Fourth", "Second", "Fourth", "Second", "Fourth")
            assertEquals(expected, seen)
            menu().performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.Tab) } }
            waitForIdle()
            assertEquals("Second", reachedInMenu())
            entry("Third").performTouchInput { click() }
            waitForIdle()
            assertEquals(2 to emptyList<String>(), windows() to app.heard)
        }
    }

    @Test
    fun `the arrow opens the list of an entry and goes into it, and the other one comes back`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        app.show {
            openMenuWithKey()
            press(Key.E, Key.DirectionRight)
            assertEquals("Markdown", reachedInMenu())
            press(Key.DirectionUp)
            assertEquals("the entries of both lists are one way", "Export as", reachedInMenu())
            press(Key.DirectionRight, Key.DirectionDown)
            assertEquals("JSON", reachedInMenu())
            press(Key.DirectionLeft)
            assertEquals("Export as" to false, reachedInMenu() to seenInMenu("JSON"))
            press(Key.Enter, Key.DirectionDown)
            assertEquals("Markdown", reachedInMenu())
            goBack()
            assertEquals("Export as" to false, reachedInMenu() to seenInMenu("JSON"))
            press(Key.DirectionLeft, Key.DirectionRight, Key.Enter)
            assertEquals(1 to listOf("closes", "markdown"), windows() to app.heard)
        }
    }

    @Test
    fun `from right to left, places and arrows are the other way around`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Row(Modifier.fillMaxWidth().padding(16.dp)) { app.Menu() }
            }
        }) {
            openMenuWithKey()
            assertEquals(443 - 16, menuPlace().right)
            val words = onNode(hasText("Rename"), useUnmergedTree = true).fetchSemanticsNode().letters
            // 4 around all entries, 12 in each, and 32 for the checks in front of the words.
            assertEquals("the words begin at the right", menuPlace().width - 4f - 12f - 32f, words.right, 2f)
            press(Key.E, Key.DirectionLeft)
            assertEquals("Markdown", reachedInMenu())
            press(Key.DirectionRight)
            assertEquals("Export as" to false, reachedInMenu() to seenInMenu("Markdown"))
        }
    }

    @Test
    fun `while it is open, the name of its button is silent`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        app.show {
            onNode(hasContentDescription("More")).requestFocus()
            waitForIdle()
            assertEquals("the keyboard brings the name", 1, onAllNodes(hasText("More")).fetchSemanticsNodes().size)
            openMenuWithKey()
            assertEquals(2 to 0, windows() to onAllNodes(hasText("More")).fetchSemanticsNodes().size)
            goBack()
            assertEquals(1, windows())
        }
    }

    @Test
    fun `opened again while it still goes away, it begins anew`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        app.show {
            openMenuWithKey()
            press(Key.E, Key.DirectionRight)
            assertEquals("Markdown", reachedInMenu())
            mainClock.autoAdvance = false
            runOnIdle { app.isOpen = false }
            repeat(4) { frame() }
            assertEquals("it is on its way", 2, windows())
            runOnIdle { app.isOpen = true }
            mainClock.autoAdvance = true
            waitForIdle()
            assertEquals("Rename" to false, reachedInMenu() to seenInMenu("Markdown"))
        }
    }
}
