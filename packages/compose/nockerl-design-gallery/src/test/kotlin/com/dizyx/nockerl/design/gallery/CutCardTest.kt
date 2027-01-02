package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Cloud
import androidx.compose.material.icons.filled.Notifications
import androidx.compose.material.icons.filled.Palette
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.getBoundsInRoot
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.hasText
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
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlCutCard
import com.dizyx.nockerl.design.components.NockerlCutPart
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlListItem
import com.dizyx.nockerl.design.components.NockerlPageHead
import com.dizyx.nockerl.design.components.NockerlPageWord
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlSwitch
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
 * Verifies [NockerlCutCard] and [NockerlListItem]: stacked vs side-by-side layout by own width,
 * controlled and uncontrolled state, lazy mount/unmount of closed content, slanted hit-testing,
 * TalkBack heading/button/state semantics, RTL, 1.3x/2.0x font scales, scroll fill + reveal,
 * and list row controls.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h900dp-mdpi")
class CutCardTest {
    @Before
    fun host() = declareHostActivity()

    private fun testParts(
        mounted: MutableSet<String> = mutableSetOf(),
        longNames: Boolean = false,
    ): List<NockerlCutPart> =
        listOf(
            NockerlCutPart(
                id = "look",
                name = if (longNames) "Appearance and background" else "Appearance",
                sign = { Icon(Icons.Filled.Palette, contentDescription = null) },
            ) {
                TrackPartMount("look", mounted) {
                    Text("Theme picker")
                }
            },
            NockerlCutPart(
                id = "sounds",
                name = "Sounds",
                sign = { Icon(Icons.Filled.Notifications, contentDescription = null) },
            ) {
                TrackPartMount("sounds", mounted) {
                    Text("Chime list")
                }
            },
            NockerlCutPart(
                id = "voice",
                name = "Voice",
                sign = { Icon(Icons.Filled.Cloud, contentDescription = null) },
            ) {
                TrackPartMount("voice", mounted) {
                    Text("Voice backup")
                }
            },
        )

    @Composable
    private fun TrackPartMount(
        id: String,
        mounted: MutableSet<String>,
        content: @Composable () -> Unit,
    ) {
        DisposableEffect(id) {
            mounted += id
            onDispose { mounted -= id }
        }
        content()
    }

    @Test
    fun `switches between stacked and beside layouts by its own width at 980dp`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var width by mutableStateOf(419.dp)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(width)) {
                        NockerlCutCard(parts = testParts(), modifier = Modifier.testTag("cut"))
                    }
                }
            }
            waitForIdle()
            val lookNarrow = onNodeWithText("Appearance").getBoundsInRoot()
            val soundsNarrow = onNodeWithText("Sounds").getBoundsInRoot()
            assertTrue("stacked: Sounds lies below Appearance", soundsNarrow.top > lookNarrow.top)

            width = 1000.dp
            waitForIdle()
            val cardWide = onNodeWithTag("cut").fetchSemanticsNode().size
            assertEquals(1000, cardWide.width)
            assertEquals(500, cardWide.height)
            val lookWide = onNodeWithText("Appearance").getBoundsInRoot()
            val soundsWide = onNodeWithText("Sounds").getBoundsInRoot()
            assertTrue("beside: Sounds lies right of Appearance", soundsWide.left > lookWide.left)
        }

    @Test
    fun `exposes heading, button, expanded state, Enter and Space, and mounts only open content`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            val mounted = mutableSetOf<String>()
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(419.dp)) {
                        NockerlCutCard(parts = testParts(mounted))
                    }
                }
            }
            waitForIdle()
            assertTrue("no closed content composed", mounted.isEmpty())
            onNodeWithText("Theme picker").assertDoesNotExist()

            val headings = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Heading))
            assertEquals(3, headings.fetchSemanticsNodes().size)
            val buttons = onAllNodes(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button))
            assertEquals(3, buttons.fetchSemanticsNodes().size)
            onNode(hasText("Sounds") and hasStateDescription("Collapsed")).assertExists()

            // Enter opens Sounds.
            onNodeWithText("Sounds").requestFocus()
            waitForIdle()
            onNodeWithText("Sounds").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            onNode(hasText("Sounds") and hasStateDescription("Expanded")).assertExists()
            onNodeWithText("Chime list").assertExists()
            assertEquals(setOf("sounds"), mounted)

            // Space closes the open part and unmounts its content.
            onNodeWithText("Sounds").performKeyInput { pressKey(Key.Spacebar) }
            waitForIdle()
            onNode(hasText("Sounds") and hasStateDescription("Collapsed")).assertExists()
            onNodeWithText("Chime list").assertDoesNotExist()
            assertTrue(mounted.isEmpty())
        }

    @Test
    fun `supports controlled open and onOpenChange with only one part open at a time`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var open by mutableStateOf<String?>("look")
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(419.dp)) {
                        NockerlCutCard(
                            parts = testParts(),
                            open = open,
                            onOpenChange = { open = it },
                        )
                    }
                }
            }
            waitForIdle()
            onNodeWithText("Theme picker").assertExists()
            onNodeWithText("Voice backup").assertDoesNotExist()

            onNodeWithText("Voice").performClick()
            waitForIdle()
            assertEquals("voice", open)
            onNodeWithText("Voice backup").assertExists()
            onNodeWithText("Theme picker").assertDoesNotExist()

            onNodeWithText("Voice").performClick()
            waitForIdle()
            assertEquals(null, open)
        }

    @Test
    fun `touch hit testing respects the exact slanted edge and ignores the 3dp gap`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var open by mutableStateOf<String?>(null)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(419.dp).height(450.dp)) {
                        NockerlCutCard(
                            parts = testParts(),
                            open = open,
                            onOpenChange = { open = it },
                            modifier = Modifier.testTag("cut"),
                        )
                    }
                }
            }
            waitForIdle()
            // 3 equal strips filling 450dp with cut = 22dp, overlap = 19dp:
            // Strip 0 height = (450 + 38)/3 = 162.67 -> y = 0..163, bottom cut (0, 163) -> (419, 141).
            // Strip 1 y = 144..307, top cut (0, 166) -> (419, 144).
            // Bottom-left corner of strip 0 (x=10, y=158): inside strip 1 rect, above strip 0 cut -> look!
            onNodeWithTag("cut").performTouchInput { click(Offset(10f, 158f)) }
            waitForIdle()
            assertEquals("look", open)

            // Reset to all closed and tap top-right of strip 1 (x=408, y=150): below strip 1 cut -> sounds!
            open = null
            waitForIdle()
            onNodeWithTag("cut").performTouchInput { click(Offset(408f, 150f)) }
            waitForIdle()
            assertEquals("sounds", open)

            // Reset to all closed and tap midpoint in the 3dp gap (x=210, y=153.5): hits nothing!
            open = null
            waitForIdle()
            onNodeWithTag("cut").performTouchInput { click(Offset(210f, 153.5f)) }
            waitForIdle()
            assertEquals(null, open)
        }

    @Test
    fun `fills remaining page height inside verticalScroll when passed scrollState`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    val scroll = rememberScrollState()
                    Box(Modifier.width(443.dp).height(800.dp)) {
                        Column(Modifier.fillMaxSize().verticalScroll(scroll).padding(bottom = 20.dp)) {
                            NockerlPageHead(
                                pages = listOf(NockerlPageWord("settings", "Settings")),
                                open = "settings",
                            )
                            NockerlCutCard(
                                parts = testParts(),
                                scrollState = scroll,
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp).testTag("cut"),
                            )
                        }
                    }
                }
            }
            waitForIdle()
            val cardHeight = onNodeWithTag("cut").fetchSemanticsNode().size.height
            // 800 - ~56 PageHead - 20 bottom padding = ~724 (well above 3 * 74 + 22 = 244 minimum).
            assertTrue("card fills remaining page height, got $cardHeight", cardHeight > 650)
        }

    @Test
    fun `renders cleanly in RTL and at 1_3x and 2_0x font scales without clipping`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var scale by mutableStateOf(1.3f)
            var dir by mutableStateOf(LayoutDirection.Rtl)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    val base = LocalDensity.current
                    CompositionLocalProvider(
                        LocalDensity provides Density(base.density, scale),
                        LocalLayoutDirection provides dir,
                    ) {
                        Box(Modifier.width(419.dp)) {
                            NockerlCutCard(
                                parts = testParts(longNames = true),
                                defaultOpen = "look",
                                modifier = Modifier.testTag("cut"),
                            )
                        }
                    }
                }
            }
            waitForIdle()
            val card13 = onNodeWithTag("cut").fetchSemanticsNode().size
            assertTrue("1.3x RTL card has positive size", card13.width == 419 && card13.height > 200)

            scale = 2.0f
            dir = LayoutDirection.Ltr
            waitForIdle()
            val card20 = onNodeWithTag("cut").fetchSemanticsNode().size
            assertTrue("2.0x card grows to avoid clipping", card20.height >= card13.height)
        }

    @Test
    fun `NockerlListItem meets 56dp floor, merges row for TalkBack, and keeps trailing controls separate`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var rowClicks by mutableIntStateOf(0)
            var listenClicks by mutableIntStateOf(0)
            var checked by mutableStateOf(true)
            var picked by mutableStateOf("DeepInfra")
            var stopClicks by mutableIntStateOf(0)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Column(Modifier.width(419.dp)) {
                        NockerlListItem(
                            primary = "A reply is done",
                            leadingIcon = { Icon(Icons.Filled.Notifications, contentDescription = null) },
                            trailing = {
                                NockerlIconButton(
                                    icon = Icons.Filled.PlayArrow,
                                    contentDescription = "Listen",
                                    onClick = { listenClicks++ },
                                    size = 40.dp,
                                )
                                NockerlSwitch(
                                    checked = checked,
                                    onCheckedChange = { checked = it },
                                    contentDescription = "Reply sound",
                                )
                            },
                            modifier = Modifier.testTag("row-sound"),
                        )
                        NockerlListItem(
                            primary = "Backup",
                            secondary = "When the cluster is off",
                            leadingIcon = { Icon(Icons.Filled.Cloud, contentDescription = null) },
                            divider = true,
                            trailing = {
                                NockerlSelect(
                                    label = "Backup",
                                    options = listOf("DeepInfra", "Venice"),
                                    selected = picked,
                                    onSelect = { picked = it },
                                    optionLabel = { it },
                                    quiet = true,
                                )
                            },
                            modifier = Modifier.testTag("row-backup"),
                        )
                        NockerlListItem(
                            primary = "API tokens",
                            divider = true,
                            trailing = { Text("3") },
                            chevron = true,
                            onClick = { rowClicks++ },
                            modifier = Modifier.testTag("row-tokens"),
                        )
                        NockerlListItem(
                            primary = "Stop all sessions",
                            secondary = "Timers and waiting messages, too",
                            divider = true,
                            danger = true,
                            trailing = {
                                NockerlButton(
                                    text = "Stop",
                                    onClick = { stopClicks++ },
                                    size = NockerlButtonSize.SM,
                                    variant = NockerlButtonVariant.SECONDARY,
                                )
                            },
                        )
                    }
                }
            }
            waitForIdle()
            assertTrue(onNodeWithTag("row-sound").fetchSemanticsNode().size.height >= 56)
            assertTrue(onNodeWithTag("row-tokens").fetchSemanticsNode().size.height >= 56)

            // Trailing controls act independently; tapping API tokens triggers the row click.
            onNodeWithContentDescription("Listen").performClick()
            onNodeWithContentDescription("Reply sound").performClick()
            onNodeWithText("Stop").performClick()
            onNodeWithTag("row-tokens").performClick()
            waitForIdle()
            assertEquals(1, listenClicks)
            assertEquals(false, checked)
            assertEquals(1, stopClicks)
            assertEquals(1, rowClicks)

            // Non-interactive count "3" merges into the row's single TalkBack node.
            val tokenTexts =
                onNodeWithTag("row-tokens")
                    .fetchSemanticsNode()
                    .config[SemanticsProperties.Text]
                    .map { it.text }
            assertEquals(listOf("API tokens", "3"), tokenTexts)
        }

    @Test
    fun `animates with springs on open and keeps closing content mounted until fade finishes`() =
        runComposeUiTest {
            val mounted = mutableSetOf<String>()
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    Box(Modifier.width(419.dp).height(700.dp)) {
                        NockerlCutCard(
                            parts = testParts(mounted),
                            defaultOpen = "look",
                            modifier = Modifier.testTag("cut"),
                        )
                    }
                }
            }
            waitForIdle()
            assertEquals(setOf("look"), mounted)
            mainClock.autoAdvance = false
            onNodeWithText("Sounds").performClick()
            repeat(6) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            // Mid-flight: both closing ("look") and opening ("sounds") content stay mounted.
            assertTrue("closing content stays mounted during fade", "look" in mounted)
            assertTrue("opening content is mounted", "sounds" in mounted)

            repeat(70) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            // At rest: closing content has unmounted, only the open part remains.
            assertEquals(setOf("sounds"), mounted)
        }
}
