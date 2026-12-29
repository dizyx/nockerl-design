package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.toOffset
import com.dizyx.nockerl.design.components.NockerlInfoTip
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The small "i", and the panel that it opens in a window of its own. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h640dp-mdpi")
class InfoTipTest {
    @Before
    fun host() = declareHostActivity()

    private fun show(
        system: AnimationScale = AnimationScale(1f),
        direction: LayoutDirection = LayoutDirection.Ltr,
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest(effectContext = system) {
        setContent {
            NockerlTheme {
                CompositionLocalProvider(LocalLayoutDirection provides direction) {
                    Box(Modifier.fillMaxSize().padding(20.dp), Alignment.TopStart) { NockerlInfoTip(WORDS) }
                }
            }
        }
        waitForIdle()
        then()
    }

    private fun ComposeUiTest.button(): SemanticsNodeInteraction = onNode(hasContentDescription("More information"))

    /** How well one can read the words in each of so many pictures, and 1 when there is no panel. */
    private fun ComposeUiTest.pictures(): List<Float> =
        List(16) {
            frame()
            if (windows() == 1) return@List 1f
            screen().contrastIn(placeInMenu(WORDS).translate(menuPlace().topLeft.toOffset()))
        }

    @Test
    fun `it comes step by step, and goes back the same way`() =
        show {
            mainClock.autoAdvance = false
            button().performTouchInput { click() }
            val comes = pictures()
            assertTrue("step by step: $comes", comes.distinct().size > 5)
            assertTrue("in the end one can read it: $comes", comes.last() > 4.5f)
            touchBesideMenu()
            val goes = pictures()
            assertTrue("step by step: $goes", goes.distinct().size > 5)
            assertEquals("in the end it is gone: $goes", 1f, goes.last())
            assertEquals(1, windows())
        }

    @Test
    fun `with the animations of the system off, it is there at once, and gone at once`() =
        show(AnimationScale(0f)) {
            mainClock.autoAdvance = false
            button().performTouchInput { click() }
            val comes = pictures().drop(2)
            assertEquals("$comes", 1, comes.distinct().size)
            touchBesideMenu()
            assertEquals(listOf(1f), pictures().drop(2).distinct())
        }

    @Test
    fun `the panel begins where its button begins, and its shadow is a part of the window`() {
        for (direction in LayoutDirection.entries) {
            show(direction = direction) {
                val button = button().fetchSemanticsNode().place
                button().performTouchInput { click() }
                waitForIdle()
                val panel = menuPlace()
                assertEquals("$direction", button.top, panel.top.toFloat(), 0.1f)
                val (its, buttons) =
                    if (direction == LayoutDirection.Ltr) panel.left to button.left else panel.right to button.right
                assertEquals("$direction", buttons, its.toFloat(), 0.1f)
                // Below the edge of the panel, in the last rows of its window.
                val below = Rect(panel.left + 40f, panel.bottom - 4f, panel.right - 40f, panel.bottom.toFloat())
                assertTrue("$direction: one sees the shadow", screen().contrastIn(below) > 1.05f)
            }
        }
    }
}

private const val WORDS = "Runs on your own hardware."
