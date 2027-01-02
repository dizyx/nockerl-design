package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.click
import androidx.compose.ui.test.getBoundsInRoot
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlGroundChoice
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
    fun `at 1_3 font scale stacks at 720dp and gives Folded paper room from the slanted edge at 760dp`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var width by mutableStateOf(720.dp)
            var scale by mutableStateOf(1.3f)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    val base = LocalDensity.current
                    CompositionLocalProvider(LocalDensity provides Density(base.density, scale)) {
                        Box(Modifier.width(width)) {
                            NockerlGroundChoice(
                                value = NockerlGround.PAPER,
                                onChange = {},
                                modifier = Modifier.testTag("choice"),
                            )
                        }
                    }
                }
            }
            waitForIdle()

            // At 720dp (< 560 * 1.3 = 728dp), strips must lie stacked below each other.
            val stacked = onNodeWithTag("choice").fetchSemanticsNode().size
            assertEquals("stacked height at 720dp with 1.3x scale", 617, stacked.height)

            // At 760dp (>= 728dp), strips stand side by side and Folded paper clears the slanted cut.
            width = 760.dp
            waitForIdle()
            val row = onNodeWithTag("choice").fetchSemanticsNode().size
            assertEquals("row height at 760dp with 1.3x scale", 220, row.height)

            val stripBounds = onNodeWithText("Folded paper").getBoundsInRoot()
            val textBounds = onNodeWithText("Folded paper", useUnmergedTree = true).getBoundsInRoot()
            val stripWidthDp = (stripBounds.right - stripBounds.left).value
            val stripHeightDp = (stripBounds.bottom - stripBounds.top).value
            // Slanted right edge at the vertical midpoint of the text.
            val textMidFromTop = ((textBounds.top + textBounds.bottom).value * 0.5f) - stripBounds.top.value
            val slantedRightDp = stripBounds.right.value - 30f * (textMidFromTop / stripHeightDp)
            val rightClearanceDp = slantedRightDp - textBounds.right.value

            val platesWidth13 =
                onNodeWithText("Plates", useUnmergedTree = true)
                    .getBoundsInRoot()
                    .let { (it.right - it.left).value }

            // Verify Compose really applied the 1.3x density: non-linear FontScaleConverter scales
            // 20.sp to 23.6dp (so "Plates" grows visibly) while clamping 28.sp near 28.8dp.
            scale = 1.0f
            waitForIdle()
            val platesWidth10 =
                onNodeWithText("Plates", useUnmergedTree = true)
                    .getBoundsInRoot()
                    .let { (it.right - it.left).value }

            assertTrue("open strip at 760dp/1.3x must be 280dp, got $stripWidthDp", stripWidthDp >= 279f)
            assertTrue(
                "1.3x closed label ($platesWidth13) must exceed 1.0x ($platesWidth10)",
                platesWidth13 > platesWidth10 + 5f,
            )
            assertTrue(
                "Folded paper right end must be >= 10dp from slanted edge (clearance=$rightClearanceDp)",
                rightClearanceDp >= 10f,
            )
        }

    @Test
    @Config(sdk = [35], qualifiers = "w1200dp-h900dp-mdpi")
    fun `at 2_0 font scale where 28sp grows past 215dp, Folded paper still clears the slanted edge`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var width by mutableStateOf(1100.dp)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    val base = LocalDensity.current
                    CompositionLocalProvider(LocalDensity provides Density(base.density, 2.0f)) {
                        Box(Modifier.width(width)) {
                            NockerlGroundChoice(
                                value = NockerlGround.PAPER,
                                onChange = {},
                                modifier = Modifier.testTag("choice"),
                            )
                        }
                    }
                }
            }
            waitForIdle()

            // Below 560 * 2.0 = 1120dp, strips stay stacked.
            assertEquals(617, onNodeWithTag("choice").fetchSemanticsNode().size.height)

            width = 1140.dp
            waitForIdle()
            assertEquals(220, onNodeWithTag("choice").fetchSemanticsNode().size.height)

            val stripBounds = onNodeWithText("Folded paper").getBoundsInRoot()
            val textBounds = onNodeWithText("Folded paper", useUnmergedTree = true).getBoundsInRoot()
            val textWidthDp = (textBounds.right - textBounds.left).value
            val stripHeightDp = (stripBounds.bottom - stripBounds.top).value
            val textMidFromTop = ((textBounds.top + textBounds.bottom).value * 0.5f) - stripBounds.top.value
            val slantedRightDp = stripBounds.right.value - 30f * (textMidFromTop / stripHeightDp)
            val rightClearanceDp = slantedRightDp - textBounds.right.value

            assertTrue("2.0x text must exceed 215dp, got $textWidthDp", textWidthDp >= 215f)
            assertTrue("right clearance must be >= 10dp, got $rightClearanceDp", rightClearanceDp >= 10f)
        }
}
