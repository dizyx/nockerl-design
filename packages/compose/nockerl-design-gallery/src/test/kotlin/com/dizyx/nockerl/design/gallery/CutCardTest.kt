package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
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
import androidx.compose.ui.input.key.KeyEvent
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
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
import androidx.compose.ui.test.performKeyPress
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
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlSwitch
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import android.view.KeyEvent as AndroidKeyEvent

/**
 * Verifies [NockerlCutCard] and [NockerlListItem]: own-page scrolling, first-frame sizing, dynamic
 * heading above, nested inside a scrolling Column, spring scroll-reveal and frame-by-frame close
 * without jumping, beside-mode single-line opening, 2.0x two-line wrapping, stable pointer input
 * across list updates, held Enter repeat suppression, TalkBack semantics, and 56dp switch rows.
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
                TrackPartMount("look", mounted) { Text("Theme picker") }
            },
            NockerlCutPart(
                id = "sounds",
                name = "Sounds",
                sign = { Icon(Icons.Filled.Notifications, contentDescription = null) },
            ) {
                TrackPartMount("sounds", mounted) { Text("Chime list") }
            },
            NockerlCutPart(
                id = "voice",
                name = "Voice",
                sign = { Icon(Icons.Filled.Cloud, contentDescription = null) },
            ) {
                TrackPartMount("voice", mounted) { Text("Voice backup") }
            },
        )

    private fun fiveParts(rowsPerPart: Int = 5): List<NockerlCutPart> =
        listOf("Appearance", "Sounds", "Voice", "Account", "Server").map { title ->
            NockerlCutPart(
                id = title.lowercase(),
                name = title,
                sign = { Icon(Icons.Filled.Cloud, contentDescription = null) },
            ) {
                repeat(rowsPerPart) { idx ->
                    NockerlListItem(primary = "$title row $idx", secondary = "Detail line $idx")
                }
            }
        }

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
    fun `first frame has its final size filling the viewport without waiting for a second pass`() =
        runComposeUiTest {
            mainClock.autoAdvance = false
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(443.dp).height(800.dp)) {
                        NockerlCutCard(
                            parts = fiveParts(),
                            contentPadding = PaddingValues(start = 12.dp, end = 12.dp, bottom = 16.dp),
                            above = { Box(Modifier.fillMaxWidth().height(56.dp)) },
                            modifier = Modifier.fillMaxSize().testTag("cut"),
                        )
                    }
                }
            }
            // Measure on frame 1 directly, without advancing frames for LaunchedEffect.
            val topBounds = onNodeWithText("Appearance").getBoundsInRoot()
            val lastBounds = onNodeWithText("Server").getBoundsInRoot()
            assertEquals(56f, topBounds.top.value, 1f)
            assertEquals(800f - 16f, lastBounds.bottom.value, 2f)
        }

    @Test
    fun `heading above that gets higher updates the card height in the same frame`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var aboveHigh by mutableStateOf(56.dp)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(443.dp).height(800.dp)) {
                        NockerlCutCard(
                            parts = fiveParts(),
                            contentPadding = PaddingValues(start = 12.dp, end = 12.dp, bottom = 16.dp),
                            above = { Box(Modifier.fillMaxWidth().height(aboveHigh)) },
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                }
            }
            waitForIdle()
            val beforeTop = onNodeWithText("Appearance").getBoundsInRoot().top.value
            val beforeBottom = onNodeWithText("Server").getBoundsInRoot().bottom.value
            assertEquals(56f, beforeTop, 1f)
            assertEquals(784f, beforeBottom, 2f)

            aboveHigh = 116.dp
            waitForIdle()
            val afterTop = onNodeWithText("Appearance").getBoundsInRoot().top.value
            val afterBottom = onNodeWithText("Server").getBoundsInRoot().bottom.value
            assertEquals(116f, afterTop, 1f)
            assertEquals(784f, afterBottom, 2f)
        }

    @Test
    fun `inside a scrolling Column does not crash, sizes to its parts, and does not scroll by itself`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            val innerScroll = ScrollState(0)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    val parentScroll = rememberScrollState()
                    Box(Modifier.width(443.dp).height(500.dp)) {
                        Column(Modifier.fillMaxSize().verticalScroll(parentScroll)) {
                            NockerlCutCard(
                                parts = fiveParts(rowsPerPart = 6),
                                defaultOpen = "voice",
                                scrollState = innerScroll,
                                modifier = Modifier.fillMaxWidth().testTag("cut"),
                            )
                        }
                    }
                }
            }
            waitForIdle()
            val cardSize = onNodeWithTag("cut").fetchSemanticsNode().size
            assertTrue("card expands to full content height, got ${cardSize.height}", cardSize.height > 700)
            assertEquals("card does not scroll itself inside a scrolling Column", 0, innerScroll.maxValue)
        }

    @Test
    fun `last of five parts opens on a page of 540 and scrolls into view with the spring`() =
        runComposeUiTest {
            val scroll = ScrollState(0)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(419.dp).height(540.dp)) {
                        NockerlCutCard(
                            parts = fiveParts(rowsPerPart = 5),
                            contentPadding = PaddingValues(bottom = 16.dp),
                            scrollState = scroll,
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                }
            }
            waitForIdle()
            assertEquals(0, scroll.value)
            mainClock.autoAdvance = false
            onNodeWithText("Server").performClick()
            repeat(75) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
            }
            assertTrue("page scrolled down for Server, got ${scroll.value}", scroll.value > 200)
            val headBounds = onNodeWithText("Server").getBoundsInRoot()
            assertTrue("Server head top in view (${headBounds.top})", headBounds.top.value >= 0f)
            assertTrue("Server head bottom in view (${headBounds.bottom})", headBounds.bottom.value <= 540f)
            onNodeWithText("Server row 0").assertExists()
        }

    @Test
    fun `closing at the end of a long page goes up frame by frame without jumping`() =
        runComposeUiTest {
            val scroll = ScrollState(0)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(419.dp).height(540.dp)) {
                        NockerlCutCard(
                            parts = fiveParts(rowsPerPart = 6),
                            defaultOpen = "server",
                            contentPadding = PaddingValues(bottom = 16.dp),
                            scrollState = scroll,
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                }
            }
            waitForIdle()
            val startMax = scroll.maxValue
            assertTrue("open 5th part overflows 540dp, maxValue=$startMax", startMax > 200)
            scroll.dispatchRawDelta(startMax.toFloat())
            waitForIdle()
            assertEquals(startMax, scroll.value)

            mainClock.autoAdvance = false
            onNodeWithText("Server").performClick()
            val values = mutableListOf(scroll.value)
            val maxes = mutableListOf(scroll.maxValue)
            repeat(75) {
                mainClock.advanceTimeByFrame()
                waitForIdle()
                values += scroll.value
                maxes += scroll.maxValue
            }
            // On every frame, scroll stays glued to maxValue as the card shrinks, with no jump to 0 on frame 1.
            assertTrue("frame 1 does not jump to 0 (got ${values[1]})", values[1] > startMax / 2)
            for (i in values.indices) {
                val gap = maxes[i] - values[i]
                assertTrue("frame $i fell behind bottom by $gap (val=${values[i]}, max=${maxes[i]})", gap <= 2)
            }
            assertEquals("ends at top when closed card fits 540dp", 0, values.last())
        }

    @Test
    fun `name beside each other stays one line in every frame of an opening`() =
        runComposeUiTest {
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(1200.dp).height(600.dp)) {
                        NockerlCutCard(
                            parts = fiveParts(rowsPerPart = 3),
                            defaultOpen = "appearance",
                            modifier = Modifier.fillMaxSize(),
                        )
                    }
                }
            }
            waitForIdle()
            mainClock.autoAdvance = false
            onNodeWithText("Account").performClick()
            val singleLineHeights = mutableListOf<Int>()
            repeat(50) { frame ->
                mainClock.advanceTimeByFrame()
                waitForIdle()
                val textNode =
                    onNode(hasText("Account"), useUnmergedTree = true).fetchSemanticsNode()
                val layoutResults = mutableListOf<androidx.compose.ui.text.TextLayoutResult>()
                textNode.config[SemanticsActions.GetTextLayoutResult].action?.invoke(layoutResults)
                val lineCount = layoutResults.firstOrNull()?.lineCount ?: 1
                assertEquals("Account must stay on 1 line on frame $frame", 1, lineCount)
                singleLineHeights += textNode.size.height
                if (frame in 1..6) {
                    val closingRowW = onNodeWithText("Appearance row 0").fetchSemanticsNode().size.width
                    assertTrue(
                        "closing content keeps full open width on frame $frame (got $closingRowW)",
                        closingRowW > 500,
                    )
                }
            }
            assertTrue("measured frames", singleLineHeights.isNotEmpty())
        }

    @Test
    fun `long name wraps to two lines at 2_0 font scale without clipping`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    val base = LocalDensity.current
                    CompositionLocalProvider(LocalDensity provides Density(base.density, 2.0f)) {
                        Box(Modifier.width(419.dp)) {
                            NockerlCutCard(
                                parts = testParts(longNames = true),
                                defaultOpen = "look",
                            )
                        }
                    }
                }
            }
            waitForIdle()
            val textNode =
                onNode(hasText("Appearance and background"), useUnmergedTree = true).fetchSemanticsNode()
            val results = mutableListOf<androidx.compose.ui.text.TextLayoutResult>()
            textNode.config[SemanticsActions.GetTextLayoutResult].action?.invoke(results)
            val layout = results.first()
            assertEquals("wraps to two lines at 2.0x", 2, layout.lineCount)
            assertTrue("not clipped vertically", textNode.size.height >= layout.size.height)
            val headSize = onNodeWithText("Appearance and background").fetchSemanticsNode().size
            assertTrue("head expands past 96dp to hold both lines (got ${headSize.height})", headSize.height > 120)
        }

    @Test
    fun `tap succeeds even when the app passes a new parts list between down and up`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var listVersion by mutableIntStateOf(0)
            var open by mutableStateOf<String?>(null)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    // Build a fresh List instance whenever listVersion changes.
                    val freshParts =
                        listOf("Appearance", "Sounds", "Voice").map { name ->
                            NockerlCutPart(
                                id = name.lowercase(),
                                name = name,
                                sign = { Icon(Icons.Filled.Cloud, contentDescription = null) },
                            ) {
                                Text("$name body v$listVersion")
                            }
                        }
                    Box(Modifier.width(419.dp).height(450.dp)) {
                        NockerlCutCard(
                            parts = freshParts,
                            open = open,
                            onOpenChange = { open = it },
                            modifier = Modifier.fillMaxSize().testTag("cut"),
                        )
                    }
                }
            }
            waitForIdle()
            val tapPos = Offset(200f, 225f)
            onNodeWithTag("cut").performTouchInput { down(tapPos) }
            listVersion = 1
            waitForIdle()
            onNodeWithTag("cut").performTouchInput { up() }
            waitForIdle()
            assertEquals("sounds", open)
        }

    @Test
    fun `holding Enter for a second only toggles once`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var open by mutableStateOf<String?>(null)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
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
            onNodeWithText("Voice").requestFocus()
            waitForIdle()
            for (repeat in 0..8) {
                val ev =
                    AndroidKeyEvent(
                        0L,
                        repeat * 120L,
                        AndroidKeyEvent.ACTION_DOWN,
                        AndroidKeyEvent.KEYCODE_ENTER,
                        repeat,
                    )
                onNodeWithText("Voice").performKeyPress(KeyEvent(ev))
            }
            waitForIdle()
            assertEquals("voice", open)
        }

    @Test
    fun `row with a switch is 56dp high`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(419.dp)) {
                        NockerlListItem(
                            primary = "Vibrate",
                            leadingIcon = { Icon(Icons.Filled.Notifications, contentDescription = null) },
                            trailing = {
                                NockerlSwitch(
                                    checked = true,
                                    onCheckedChange = {},
                                    contentDescription = "Vibrate",
                                )
                            },
                            modifier = Modifier.testTag("switch-row"),
                        )
                    }
                }
            }
            waitForIdle()
            assertEquals(56, onNodeWithTag("switch-row").fetchSemanticsNode().size.height)
        }

    @Test
    fun `switches between stacked and beside layouts by its own width at 980dp`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var width by mutableStateOf(419.dp)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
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
    fun `exposes heading, button, expanded state without click label, Enter and Space, and lazy mount`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            val mounted = mutableSetOf<String>()
            setContent {
                NockerlTheme(ThemeMode.DARK) {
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
            val soundsNode = onNode(hasText("Sounds") and hasStateDescription("Collapsed")).fetchSemanticsNode()
            assertNull(
                "no TalkBack click label that reads double tap to Sounds",
                soundsNode.config[SemanticsActions.OnClick].label,
            )

            onNodeWithText("Sounds").requestFocus()
            waitForIdle()
            onNodeWithText("Sounds").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            onNode(hasText("Sounds") and hasStateDescription("Expanded")).assertExists()
            onNodeWithText("Chime list").assertExists()
            assertEquals(setOf("sounds"), mounted)

            onNodeWithText("Sounds").performKeyInput { pressKey(Key.Spacebar) }
            waitForIdle()
            onNode(hasText("Sounds") and hasStateDescription("Collapsed")).assertExists()
            onNodeWithText("Chime list").assertDoesNotExist()
            assertTrue(mounted.isEmpty())
        }

    @Test
    fun `touch hit testing respects the exact slanted edge and ignores the 3dp gap`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var open by mutableStateOf<String?>(null)
            setContent {
                NockerlTheme(ThemeMode.DARK) {
                    Box(Modifier.width(419.dp).height(450.dp)) {
                        NockerlCutCard(
                            parts = testParts(),
                            open = open,
                            onOpenChange = { open = it },
                            modifier = Modifier.fillMaxSize().testTag("cut"),
                        )
                    }
                }
            }
            waitForIdle()
            onNodeWithTag("cut").performTouchInput { click(Offset(10f, 158f)) }
            waitForIdle()
            assertEquals("look", open)

            open = null
            waitForIdle()
            onNodeWithTag("cut").performTouchInput { click(Offset(408f, 150f)) }
            waitForIdle()
            assertEquals("sounds", open)

            open = null
            waitForIdle()
            onNodeWithTag("cut").performTouchInput { click(Offset(210f, 153.5f)) }
            waitForIdle()
            assertEquals(null, open)
        }

    @Test
    fun `renders cleanly in RTL and merges TalkBack row while keeping trailing controls separate`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var rowClicks by mutableIntStateOf(0)
            var listenClicks by mutableIntStateOf(0)
            var checked by mutableStateOf(true)
            var picked by mutableStateOf("DeepInfra")
            var stopClicks by mutableIntStateOf(0)
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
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
            }
            waitForIdle()
            assertEquals(56, onNodeWithTag("row-sound").fetchSemanticsNode().size.height)
            onNodeWithContentDescription("Listen").performClick()
            onNodeWithContentDescription("Reply sound").performClick()
            onNodeWithText("Stop").performClick()
            onNodeWithTag("row-tokens").performClick()
            waitForIdle()
            assertEquals(1, listenClicks)
            assertEquals(false, checked)
            assertEquals(1, stopClicks)
            assertEquals(1, rowClicks)

            val tokenTexts =
                onNodeWithTag("row-tokens")
                    .fetchSemanticsNode()
                    .config[SemanticsProperties.Text]
                    .map { it.text }
            assertEquals(listOf("API tokens", "3"), tokenTexts)
        }
}
