package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlNavGroup
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A keyboard and a mouse on the line around an app. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w900dp-h1000dp-mdpi")
class NavLineKeysTest {
    private val garden =
        Garden(852, 883).apply {
            groups = listOf(NockerlNavGroup("Garden", Garden.stops("Greenhouse", "Watering", "Weather", "Pond")))
        }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `Tab comes to the line once, to the open sign, and then to the page`() {
        garden.open = "pm"
        show {
            press(listOf(Key.Tab))
            assertEquals("PM, Greenhouse", focused())
            press(listOf(Key.Tab))
            assertEquals("button on the page", focused())
            onRoot().performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.Tab) } }
            assertEquals("and back again", "PM, Greenhouse", focused())
        }
    }

    @Test
    fun `the arrows go along the line, and Enter opens the page`() =
        show {
            press(listOf(Key.Tab))
            press(listOf(Key.DirectionDown, Key.DirectionDown))
            assertEquals("Builder 1, Greenhouse", focused())
            press(listOf(Key.DirectionUp))
            assertEquals("PM, Greenhouse", focused())
            press(listOf(Key.MoveEnd))
            assertEquals("Files", focused())
            press(listOf(Key.DirectionDown))
            assertEquals("there is nothing behind it", "Files", focused())
            press(listOf(Key.Enter))
            assertEquals(listOf("files"), garden.tapped)
            assertEquals("the keyboard stays there", "Files", focused())
        }

    @Test
    fun `whoever cannot be used is left out`() {
        garden.session("pm") { copy(enabled = false) }
        show {
            press(listOf(Key.Tab, Key.DirectionDown))
            assertEquals("Builder 1, Greenhouse", focused())
        }
    }

    @Test
    fun `the arrow to the page pulls the names out, and the other one pushes them back`() =
        show {
            press(listOf(Key.Tab, Key.DirectionRight))
            assertTrue(areNamesThere())
            press(listOf(Key.DirectionLeft))
            assertTrue(!areNamesThere())
            press(listOf(Key.DirectionRight, Key.Escape))
            assertTrue("so does Escape", !areNamesThere())
            assertEquals("Main, Greenhouse", focused())
        }

    @Test
    fun `across the top, the arrows point at other places`() {
        garden.size = 411 to 860
        show {
            press(listOf(Key.Tab, Key.DirectionRight))
            assertEquals("PM, Greenhouse", focused())
            press(listOf(Key.DirectionLeft, Key.DirectionDown))
            assertTrue(areNamesThere())
            assertEquals("the keyboard is in the list", "Main, Greenhouse", focused())
            press(listOf(Key.Escape))
            assertTrue(!areNamesThere())
            assertEquals("and at the line again", "Main, Greenhouse", focused())
        }
    }

    @Test
    fun `behind the dots, somebody can just write`() =
        show {
            press(
                listOf(
                    Key.Tab,
                    Key.DirectionDown,
                    Key.DirectionDown,
                    Key.DirectionDown,
                    Key.DirectionDown,
                    Key.DirectionDown,
                    Key.DirectionDown,
                ),
            )
            assertEquals("All projects", focused())
            press(listOf(Key.Enter))
            onNode(isFocused()).performTextInput("pon")
            press(listOf(Key.Enter))
            assertEquals(listOf("pond"), garden.tapped)
        }

    @Test
    fun `a mouse that rests on a sign sees its name`() =
        show { colors ->
            mainClock.autoAdvance = false
            val at = signs().getValue("Builder 1, Greenhouse")
            // Beside the line, at the height of that sign.
            val beside = { screenshot().getPixel(84, at.y.toInt()) }
            val before = beside()
            onRoot().performMouseInput { moveTo(at) }
            mainClock.advanceTimeBy(200)
            waitForIdle()
            assertEquals("not when it only comes by", before, beside())
            mainClock.advanceTimeBy(400)
            waitForIdle()
            assertTrue(isLike(beside(), colors.onCanvas))
            onRoot().performMouseInput { moveTo(Offset(500f, 500f)) }
            repeat(3) { frame() }
            assertEquals(before, beside())
        }

    private fun show(then: ComposeUiTest.(NockerlColors) -> Unit) {
        lateinit var mode: InputModeManager
        lateinit var focus: FocusManager
        showInChat(content = {
            mode = LocalInputModeManager.current
            focus = LocalFocusManager.current
            garden.App {
                Box(
                    Modifier.fillMaxSize(),
                ) { Box(Modifier.size(100.dp).testTag("button on the page").clickable {}) }
            }
        }) { colors ->
            runOnIdle { mode.requestInputMode(InputMode.Keyboard) }
            // With a keyboard, the system may already have gone somewhere.
            runOnIdle { focus.clearFocus(force = true) }
            then(colors)
        }
    }

    private fun ComposeUiTest.press(keys: List<Key>) {
        for (key in keys) {
            onRoot().performKeyInput { pressKey(key) }
            waitForIdle()
        }
    }

    private fun ComposeUiTest.focused(): String {
        val node = onNode(isFocused()).fetchSemanticsNode().config
        return node.getOrNull(SemanticsProperties.ContentDescription)?.joinToString()
            ?: node[SemanticsProperties.TestTag]
    }

    private fun ComposeUiTest.areNamesThere(): Boolean =
        onAllNodes(hasContentDescription("New session")).fetchSemanticsNodes().isNotEmpty()
}
