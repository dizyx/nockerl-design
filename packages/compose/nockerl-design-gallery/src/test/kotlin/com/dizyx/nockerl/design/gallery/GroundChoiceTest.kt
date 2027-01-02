package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlGroundChoice
import com.dizyx.nockerl.design.components.hitTestGroundStrip
import com.dizyx.nockerl.design.tokens.NockerlGround
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Verifies [NockerlGroundChoice] layout switching by own width, exact slanted-polygon hit testing,
 * TalkBack radio group semantics, and keyboard navigation.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w800dp-h900dp-mdpi")
class GroundChoiceTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `switches between stacked and row strips by its own width`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var width by mutableStateOf(400.dp)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(width)) {
                        NockerlGroundChoice(
                            value = NockerlGround.PLATES,
                            onChange = {},
                            modifier = Modifier.testTag("choice"),
                        )
                    }
                }
            }
            waitForIdle()
            val stacked = onNodeWithTag("choice").fetchSemanticsNode().size
            assertEquals("stacked width", 400, stacked.width)
            assertEquals("stacked height is 617dp", 617, stacked.height)

            width = 600.dp
            waitForIdle()
            val row = onNodeWithTag("choice").fetchSemanticsNode().size
            assertEquals("row width", 600, row.width)
            assertEquals("row height is 220dp", 220, row.height)
        }

    @Test
    fun `exposes a TalkBack radio group with all eight grounds and updates selection`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var selected by mutableStateOf(NockerlGround.PLATES)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(400.dp)) {
                        NockerlGroundChoice(
                            value = selected,
                            onChange = { selected = it },
                            label = "Page background",
                        )
                    }
                }
            }
            waitForIdle()

            onNodeWithContentDescription("Page background").assertExists()
            val radios = onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.RadioButton))
            assertEquals(8, radios.fetchSemanticsNodes().size)

            onNodeWithText("Plates").assertIsSelected()
            onNodeWithText("Twist").assertIsNotSelected()

            onNodeWithText("Twist").performClick()
            waitForIdle()

            assertEquals(NockerlGround.TWIST, selected)
            onNodeWithText("Twist").assertIsSelected()
            onNodeWithText("Plates").assertIsNotSelected()
        }

    @Test
    fun `supports Arrow, Home, and End keyboard navigation wrapping at both ends`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var selected by mutableStateOf(NockerlGround.PLATES)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(700.dp)) {
                        NockerlGroundChoice(
                            value = selected,
                            onChange = { selected = it },
                        )
                    }
                }
            }
            waitForIdle()

            onNodeWithText("Plates").requestFocus()
            waitForIdle()

            onNodeWithText("Plates").performKeyInput { pressKey(Key.DirectionRight) }
            waitForIdle()
            assertEquals(NockerlGround.PAPER, selected)

            onNodeWithText("Folded paper").performKeyInput { pressKey(Key.DirectionDown) }
            waitForIdle()
            assertEquals(NockerlGround.LINES, selected)

            onNodeWithText("Lines").performKeyInput { pressKey(Key.MoveEnd) }
            waitForIdle()
            assertEquals(NockerlGround.RIBBONS, selected)

            // Wrapping forward from last returns to first.
            onNodeWithText("Ribbons").performKeyInput { pressKey(Key.DirectionRight) }
            waitForIdle()
            assertEquals(NockerlGround.PLATES, selected)

            // Wrapping backward from first goes to last.
            onNodeWithText("Plates").performKeyInput { pressKey(Key.DirectionLeft) }
            waitForIdle()
            assertEquals(NockerlGround.RIBBONS, selected)

            onNodeWithText("Ribbons").performKeyInput { pressKey(Key.MoveHome) }
            waitForIdle()
            assertEquals(NockerlGround.PLATES, selected)
        }

    @Test
    fun `touch hit testing respects the exact slanted cut and ignores the 3dp gap`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var picked: NockerlGround? = null
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(400.dp)) {
                        NockerlGroundChoice(
                            value = NockerlGround.PLATES,
                            onChange = { picked = it },
                            modifier = Modifier.testTag("choice"),
                        )
                    }
                }
            }
            waitForIdle()
            // Stacked mode at 1x density (mdpi), width = 400:
            // Strip 0 (Plates): y = 0..190, bottom edge goes from (0, 190) to (400, 168).
            // Strip 1 (Folded paper): y = 171..251, top edge goes from (0, 193) to (400, 171).
            // In the overlap band (x = 10, y = 185): lies inside Strip 1's bounding rect (y >= 171),
            // yet strictly ABOVE Strip 0's bottom cut (190 - 22 * 10/400 = 189.45) -> MUST hit Plates!
            onNodeWithTag("choice").performTouchInput { click(Offset(10f, 185f)) }
            waitForIdle()
            assertEquals("left corner above cut belongs to Plates", NockerlGround.PLATES, picked)

            // Right side (x = 390, y = 180): inside Strip 0's bounding rect (y <= 190),
            // yet strictly BELOW Strip 1's top cut (171 + 22 * 10/400 = 171.55) -> MUST hit Folded paper!
            picked = null
            onNodeWithTag("choice").performTouchInput { click(Offset(390f, 180f)) }
            waitForIdle()
            assertEquals("right corner below cut belongs to Folded paper", NockerlGround.PAPER, picked)

            // Right in the middle of the 3dp gap at x = 200:
            // Strip 0 bottom at x=200 is 190 - 11 = 179; Strip 1 top at x=200 is 171 + 11 = 182.
            // y = 180.5 is strictly in the 3dp gap -> MUST hit nothing!
            picked = null
            onNodeWithTag("choice").performTouchInput { click(Offset(200f, 180.5f)) }
            waitForIdle()
            assertEquals("tap in 3dp gap selects nothing", null, picked)
        }

    @Test
    fun `hitTestGroundStrip handles row slanted boundaries and gaps accurately`() {
        // Two strips in row mode: height = 220, cut = 30, gap = 3 (overlap = 27).
        // Strip 0: x = 0..200; right cut goes from (200, 0) to (170, 220).
        // Strip 1: x = 173..373; left cut goes from (203, 0) to (173, 220).
        val rects = arrayOf(Rect(0f, 0f, 200f, 220f), Rect(173f, 0f, 373f, 220f))
        // Top-right corner of Strip 0 at (195, 10): inside Strip 1's rect (x >= 173), belongs to Strip 0.
        assertEquals(0, hitTestGroundStrip(195f, 10f, rects, cutPx = 30f, isRow = true))
        // Bottom-left corner of Strip 1 at (178, 210): inside Strip 0's rect (x <= 200), belongs to Strip 1.
        assertEquals(1, hitTestGroundStrip(178f, 210f, rects, cutPx = 30f, isRow = true))
        // Middle of the 3px gap at y = 110 (Strip 0 right edge = 185, Strip 1 left edge = 188):
        assertEquals(-1, hitTestGroundStrip(186.5f, 110f, rects, cutPx = 30f, isRow = true))
        assertTrue(hitTestGroundStrip(100f, 110f, rects, cutPx = 30f, isRow = true) == 0)
    }
}
