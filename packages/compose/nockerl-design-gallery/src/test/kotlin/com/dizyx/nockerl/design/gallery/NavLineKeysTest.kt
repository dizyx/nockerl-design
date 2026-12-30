package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.MouseInjectionScope
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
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
            groups = listOf(NockerlNavGroup("Garden", Garden.stops("Greenhouse", "Watering", "Weather", "Path")))
        }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `Tab comes to the line once, to the open sign, and then to the page`() {
        garden.open = "watering"
        show {
            press(listOf(Key.Tab))
            assertEquals("Watering, Garden", focused())
            press(listOf(Key.Tab))
            assertEquals("button on the page", focused())
            onRoot().performKeyInput { withKeyDown(Key.ShiftLeft) { pressKey(Key.Tab) } }
            assertEquals("and back again", "Watering, Garden", focused())
        }
    }

    @Test
    fun `the arrows go along the line, and Enter opens the page`() =
        show {
            press(listOf(Key.Tab))
            press(listOf(Key.DirectionDown, Key.DirectionDown))
            assertEquals("Weather, Garden", focused())
            press(listOf(Key.DirectionUp))
            assertEquals("Watering, Garden", focused())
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
        garden.project("watering") { copy(enabled = false) }
        show {
            press(listOf(Key.Tab, Key.DirectionDown))
            assertEquals("Weather, Garden", focused())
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
            assertEquals("Greenhouse, Garden", focused())
        }

    @Test
    fun `across the top, the arrows point at other places`() {
        garden.size = 411 to 860
        show {
            press(listOf(Key.Tab, Key.DirectionRight))
            assertEquals("Watering, Garden", focused())
            press(listOf(Key.DirectionLeft, Key.DirectionDown))
            assertTrue(areNamesThere())
            assertEquals("the keyboard is in the list", "Greenhouse, Garden", focused())
            press(listOf(Key.Escape))
            assertTrue(!areNamesThere())
            assertEquals("and at the line again", "Greenhouse, Garden", focused())
        }
    }

    @Test
    fun `behind the plus, somebody can just write`() =
        show {
            press(listOf(Key.Tab) + List(garden.projects.size) { Key.DirectionDown })
            assertEquals("Add a project", focused())
            press(listOf(Key.Enter))
            onNode(isFocused()).performTextInput("pat")
            press(listOf(Key.Enter))
            assertEquals(listOf("path"), garden.added)
        }

    @Test
    fun `behind the signs comes the x, and after that the keyboard is at whoever is open`() =
        show {
            press(listOf(Key.Tab, Key.DirectionDown, Key.DirectionUp, Key.DirectionRight, Key.Tab))
            assertEquals("Close Greenhouse", focused())
            press(listOf(Key.Enter))
            assertEquals(listOf("greenhouse"), garden.closed)
            assertEquals("Watering, Garden", focused())
        }

    @Test
    fun `a mouse that rests on a sign sees its name`() =
        show { colors ->
            mainClock.autoAdvance = false
            val at = signs().getValue("Pond")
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

    @Test
    fun `where a mouse is, the signs are larger, as in a dock`() =
        show {
            mainClock.autoAdvance = false
            val (pond, seeds) = signs().run { getValue("Pond") to getValue("Seeds") }
            val rest = wide("Pond")

            fun after(does: MouseInjectionScope.() -> Unit): List<Float> {
                onRoot().performMouseInput(does)
                repeat(40) { frame() }
                return listOf("Pond", "Seeds").map { Math.round(wide(it) / rest * 100) / 100f }
            }
            assertEquals(listOf(1.3f, 1.08f), after { moveTo(pond) })
            assertEquals(listOf(1.08f, 1.3f), after { moveTo(seeds) })
            assertEquals("and it leaves nothing behind", listOf(1f, 1f), after { moveTo(Offset(500f, 500f)) })
        }

    private fun show(then: ComposeUiTest.(NockerlColors) -> Unit) {
        lateinit var mode: InputModeManager
        showInChat(content = {
            mode = LocalInputModeManager.current
            garden.App {
                Box(Modifier.fillMaxSize()) {
                    Box(Modifier.size(100.dp).testTag("button on the page").clickable {})
                }
            }
        }) { colors ->
            runOnIdle { mode.requestInputMode(InputMode.Keyboard) }
            // With a keyboard, the system goes somewhere by itself: to whatever stands closest to the corner.
            onNodeWithTag("button on the page").requestFocus()
            then(colors)
        }
    }

    private fun ComposeUiTest.press(keys: List<Key>) {
        for (key in keys) {
            // The name of a button that is only a sign is a root of its own.
            onAllNodes(isRoot()).onFirst().performKeyInput { pressKey(key) }
            waitForIdle()
        }
    }

    private fun ComposeUiTest.focused(): String {
        val node = onNode(isFocused()).fetchSemanticsNode().config
        return node.getOrNull(SemanticsProperties.ContentDescription)?.joinToString()
            ?: node[SemanticsProperties.TestTag]
    }

    /** The name of the app only stands there with all the others. */
    private fun ComposeUiTest.areNamesThere(): Boolean =
        onAllNodes(hasText("Nockerl")).fetchSemanticsNodes().isNotEmpty()
}
