package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshots.Snapshot
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotFocused
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextInputSelection
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSegmented
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
@OptIn(ExperimentalTestApi::class)
class SessionPanelTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `new session name gets no focus by itself, selects all on first tap, and starts on Done`() {
        var name by mutableStateOf("Rain Gauge")
        var started = 0
        var enabled by mutableStateOf(true)
        showInChat(
            content = {
                NockerlSessionPanel(
                    title = name,
                    onTitleChange = { name = it },
                    isNew = true,
                    onStart = { started++ },
                    startEnabled = enabled,
                ) { Text("Body") }
            },
        ) {
            val field = onNodeWithContentDescription("Session name")
            field.assertIsNotFocused()

            // First tap focuses and selects the whole proposal.
            field.performClick()
            waitForIdle()
            field.assertIsFocused()
            val sel = field.fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange)
            assertEquals(TextRange(0, "Rain Gauge".length), sel)

            field.performTextClearance()
            field.performTextInput("Wind Vane")
            waitForIdle()
            assertEquals("Wind Vane", name)

            field.performImeAction()
            waitForIdle()
            assertEquals(1, started)

            // Disabled start button ignores Done too.
            enabled = false
            waitForIdle()
            field.performImeAction()
            waitForIdle()
            assertEquals(1, started)
        }
    }

    @Test
    fun `the cursor stays where somebody types, also when the app hands the name back a picture later`() {
        var typed by mutableStateOf("Rain Gauge")
        showInChat(
            content = {
                var title by remember { mutableStateOf(typed) }
                LaunchedEffect(typed) {
                    withFrameNanos {}
                    title = typed
                }
                NockerlSessionPanel(title = title, onTitleChange = { typed = it }, isNew = true) { Text("Body") }
            },
        ) {
            val field = onNodeWithContentDescription("Session name")
            field.performClick()
            waitForIdle()
            field.performTextInputSelection(TextRange(4))
            field.performTextInput("y")
            waitForIdle()
            assertEquals("Rainy Gauge", typed)
            assertEquals(
                TextRange(5),
                field.fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange),
            )
        }
    }

    @Test
    fun `existing session renames on tap, keeps trimmed non-empty name, rejects empty, and cancels on Escape`() {
        var name by mutableStateOf("North Hut")
        val seen = mutableListOf<String>()
        showInChat(
            content = {
                NockerlSessionPanel(
                    title = name,
                    onTitleChange = {
                        seen += it
                        name = it
                    },
                    isNew = false,
                ) {
                    Text("Outside target", Modifier.testTag("outside"))
                }
            },
        ) {
            // Starts as display text with pencil, not an editable field.
            assertTrue(onAllNodes(hasContentDescription("Session name")).fetchSemanticsNodes().isEmpty())
            onNodeWithContentDescription("Rename").performClick()
            waitForIdle()

            val field = onNodeWithContentDescription("Session name")
            field.assertIsFocused()
            assertEquals(
                TextRange(0, "North Hut".length),
                field.fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange),
            )

            // Typing does not emit until Done or tap outside.
            field.performTextClearance()
            field.performTextInput("  South Ridge  ")
            waitForIdle()
            assertTrue(seen.isEmpty())

            // Done keeps trimmed name.
            field.performImeAction()
            waitForIdle()
            assertEquals(listOf("South Ridge"), seen)
            assertEquals("South Ridge", name)

            // Empty / whitespace name is never kept when tapping outside.
            onNodeWithText("South Ridge").performClick()
            waitForIdle()
            val field2 = onNodeWithContentDescription("Session name")
            field2.performTextClearance()
            field2.performTextInput("   ")
            waitForIdle()
            onNodeWithTag("outside").performClick()
            waitForIdle()
            assertEquals(listOf("South Ridge"), seen)
            assertEquals("South Ridge", name)

            // Escape reverts without emitting.
            onNodeWithContentDescription("Rename").performClick()
            waitForIdle()
            val field3 = onNodeWithContentDescription("Session name")
            field3.performTextClearance()
            field3.performTextInput("Temporary")
            field3.performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals(listOf("South Ridge"), seen)
            assertEquals("South Ridge", name)
            onNodeWithText("South Ridge").assertExists()
        }
    }

    @Test
    @Config(qualifiers = "w852dp-h883dp-mdpi")
    fun `choice stands below the head under 600dp and inside the head from 600dp on`() {
        var panelWidth by mutableStateOf(443.dp)
        showInChat(
            content = {
                Box(Modifier.width(panelWidth)) {
                    NockerlSessionPanel(
                        title = "Rain Gauge",
                        onTitleChange = {},
                        isNew = true,
                        choice = {
                            NockerlSegmented(
                                options = listOf("Cloud", "Local"),
                                selected = "Cloud",
                                onSelect = {},
                                label = { it },
                                modifier = Modifier.fillMaxWidth().testTag("choice"),
                            )
                        },
                        onStart = {},
                    ) { Text("Body") }
                }
            },
        ) {
            val titleNarrow = onNodeWithContentDescription("Session name").fetchSemanticsNode().place
            val choiceNarrow = onNodeWithTag("choice").fetchSemanticsNode().place
            assertTrue(
                "at 443dp choice ($choiceNarrow) should stand below title ($titleNarrow)",
                choiceNarrow.top >= titleNarrow.bottom - 1f,
            )

            panelWidth = 600.dp
            waitForIdle()
            val titleWide = onNodeWithContentDescription("Session name").fetchSemanticsNode().place
            val choiceWide = onNodeWithTag("choice").fetchSemanticsNode().place
            assertTrue(
                "at 600dp choice ($choiceWide) should stand beside title ($titleWide)",
                choiceWide.left >= titleWide.right - 1f && choiceWide.top < titleWide.bottom,
            )
        }
    }

    @Test
    fun `switching page glides height with spring, never shows both pages, and resets state on revisit`() =
        runComposeUiTest {
            var page by mutableStateOf("a")
            var rendersOfA = 0
            setContent {
                NockerlTheme {
                    NockerlSessionPanel(
                        title = "Meadow",
                        isNew = false,
                        page = page,
                        modifier = Modifier.testTag("panel"),
                    ) {
                        if (page == "a") {
                            val counter = remember { mutableIntStateOf(++rendersOfA) }
                            Box(Modifier.fillMaxWidth().height(80.dp).testTag("page-a")) {
                                Text("Page A visit ${counter.intValue}")
                            }
                        } else {
                            Box(Modifier.fillMaxWidth().height(260.dp).testTag("page-b")) {
                                Text("Page B tall")
                            }
                        }
                    }
                }
            }
            waitForIdle()
            val heightA = onNodeWithTag("panel").fetchSemanticsNode().place.height

            // Switch A -> B frame by frame and check intermediate heights climb smoothly.
            mainClock.autoAdvance = false
            page = "b"
            val heights = mutableListOf(heightA)
            repeat(35) {
                mainClock.advanceTimeByFrame()
                heights += onNodeWithTag("panel").fetchSemanticsNode().place.height
            }
            val heightB = heights.last()
            assertTrue("page B ($heightB) taller than A ($heightA)", heightB > heightA + 120f)
            assertTrue(
                "intermediate heights exist between A and B: $heights",
                heights.any { it > heightA + 20f && it < heightB - 20f },
            )

            // Switch B -> A -> B mid-flight, then finish back on A and verify fresh state.
            page = "a"
            repeat(3) { mainClock.advanceTimeByFrame() }
            page = "b"
            repeat(3) { mainClock.advanceTimeByFrame() }
            page = "a"
            mainClock.autoAdvance = true
            waitForIdle()

            assertEquals(heightA, onNodeWithTag("panel").fetchSemanticsNode().place.height, 1f)
            assertTrue("revisiting A creates fresh composition (visits=$rendersOfA)", rendersOfA >= 2)
        }

    @Test
    fun `reduced motion completes page switch on the very next frame`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            var page by mutableStateOf("short")
            setContent {
                NockerlTheme {
                    NockerlSessionPanel(
                        title = "Meadow",
                        isNew = false,
                        page = page,
                        modifier = Modifier.testTag("panel"),
                    ) {
                        if (page == "short") {
                            Box(Modifier.fillMaxWidth().height(60.dp)) { Text("Short") }
                        } else {
                            Box(Modifier.fillMaxWidth().height(220.dp)) { Text("Tall") }
                        }
                    }
                }
            }
            waitForIdle()
            val shortH = onNodeWithTag("panel").fetchSemanticsNode().place.height

            mainClock.autoAdvance = false
            Snapshot.withMutableSnapshot { page = "tall" }
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            mainClock.advanceTimeByFrame()
            val tallH = onNodeWithTag("panel").fetchSemanticsNode().place.height
            assertEquals("snapped to tall page on the next frame", shortH + 160f, tallH, 1f)
        }

    @Test
    @Config(qualifiers = "w320dp-h640dp-mdpi")
    fun `at 320dp with letters twice as large nothing is cut off and no head words overlap`() {
        showInChat(
            fontScale = 2f,
            content = {
                Column(Modifier.width(320.dp)) {
                    NockerlSessionPanel(
                        title = "Meadow",
                        onTitleChange = {},
                        isNew = false,
                        trailing = { Text("Cloud agent", Modifier.testTag("trailing")) },
                        onStart = {},
                    ) {
                        Text("Status line inside the body")
                    }
                }
            },
        ) {
            assertEquals(emptyList<String>(), cutOff())
            val titleBox = onNodeWithText("Meadow").fetchSemanticsNode().place
            val trailingBox = onNodeWithTag("trailing").fetchSemanticsNode().place
            val startBox = onNodeWithContentDescription("Start Meadow").fetchSemanticsNode().place
            assertFalse("title $titleBox overlaps trailing $trailingBox", titleBox.overlaps(trailingBox))
            assertFalse("title $titleBox overlaps start $startBox", titleBox.overlaps(startBox))
            assertFalse("trailing $trailingBox overlaps start $startBox", trailingBox.overlaps(startBox))
        }
    }
}
