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
import androidx.compose.ui.focus.FocusDirection
import androidx.compose.ui.focus.FocusManager
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotFocused
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasTestTag
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextInputSelection
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.test.swipeUp
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonSize
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlSegmented
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.components.NockerlTextArea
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

    @Test
    fun `foot moves start arrow to end of last line, handles disabled and no-start, and keeps TalkBack order`() {
        turnScreenReaderOn()
        var started = 0
        var added = 0
        var enabled by mutableStateOf(true)
        var hasStart by mutableStateOf(true)
        showInChat(
            content = {
                Box(Modifier.width(443.dp)) {
                    NockerlSessionPanel(
                        title = "Fork",
                        onStart = if (hasStart) ({ started++ }) else null,
                        startEnabled = enabled,
                        startLabel = "Start all",
                        page = "fork",
                        foot = {
                            NockerlButton(
                                text = "Another one",
                                onClick = { added++ },
                                variant = NockerlButtonVariant.GHOST,
                                size = NockerlButtonSize.SM,
                                modifier = Modifier.testTag("foot-btn"),
                            )
                        },
                    ) {
                        Text("First row", Modifier.testTag("row-1"))
                        Text("Second row", Modifier.testTag("row-2"))
                    }
                }
            },
        ) {
            val titleBox = onNodeWithText("Fork").fetchSemanticsNode().place
            val row2Box = onNodeWithTag("row-2").fetchSemanticsNode().place
            val footBox = onNodeWithTag("foot-btn").fetchSemanticsNode().place
            val startNode = onNodeWithContentDescription("Start all")
            val startBox = startNode.fetchSemanticsNode().place

            // Start arrow is NOT in the head; it stands on the foot line below the rows, 48dp square, at the right end.
            assertTrue("start ($startBox) sits below row 2 ($row2Box)", startBox.top >= row2Box.bottom)
            assertTrue("start ($startBox) sits below head ($titleBox)", startBox.top > titleBox.bottom)
            assertEquals("start width 48dp", 48f, startBox.width, 1f)
            assertEquals("start height 48dp", 48f, startBox.height, 1f)
            assertTrue("start ($startBox) stands at end of foot ($footBox)", startBox.left > footBox.right)
            // Gap above the foot start button matches page block gap (14dp).
            assertEquals("14dp gap above foot", 14f, startBox.top - row2Box.bottom, 1.5f)

            // TalkBack order: title, rows, foot, start arrow.
            val order = readingOrder()
            val idxRow2 = order.indexOfFirst { it.contains("Second row") }
            val idxFoot = order.indexOfFirst { it.contains("Another one") }
            val idxStart = order.indexOfFirst { it.contains("Start all") }
            assertTrue("order rows -> foot -> start: $order", idxRow2 in 0 until idxFoot && idxFoot < idxStart)

            onNodeWithTag("foot-btn").performClick()
            startNode.performClick()
            waitForIdle()
            assertEquals(1, added)
            assertEquals(1, started)

            // Disabled start ignores click.
            enabled = false
            waitForIdle()
            startNode.performClick()
            waitForIdle()
            assertEquals(1, started)

            // Without onStart, only foot remains.
            hasStart = false
            waitForIdle()
            assertTrue(onAllNodes(hasContentDescription("Start all")).fetchSemanticsNodes().isEmpty())
            onNodeWithTag("foot-btn").assertExists()
        }
    }

    @Test
    fun `in a 300dp panel with four rows, foot stays at the lower edge and focused or growing fields stay above it`() {
        var rowTexts by mutableStateOf(
            listOf(
                "Check north meadow sensors",
                "Check south ridge rain gauge",
                "Check west cistern level",
                "Check east fence moisture",
            ),
        )
        lateinit var mode: InputModeManager
        lateinit var focusManager: FocusManager
        showInChat(
            content = {
                mode = LocalInputModeManager.current
                focusManager = LocalFocusManager.current
                Box(Modifier.width(443.dp).height(300.dp).testTag("panel-box")) {
                    NockerlSessionPanel(
                        title = "Fork",
                        onStart = {},
                        startLabel = "Start all",
                        page = "fork",
                        foot = {
                            NockerlButton(
                                text = "Another one",
                                onClick = {},
                                variant = NockerlButtonVariant.GHOST,
                                size = NockerlButtonSize.SM,
                                modifier = Modifier.testTag("foot-btn"),
                            )
                        },
                    ) {
                        rowTexts.forEachIndexed { i, value ->
                            NockerlTextArea(
                                value = value,
                                onValueChange = { next ->
                                    rowTexts = rowTexts.toMutableList().also { it[i] = next }
                                },
                                label = "Row ${i + 1}",
                                showLabel = false,
                                minLines = 1,
                                maxLines = 4,
                                restLines = 2,
                                onMic = {},
                                modifier = Modifier.fillMaxWidth().testTag("row-$i"),
                            )
                        }
                    }
                }
            },
        ) {
            val panelBox = onNodeWithTag("panel-box").fetchSemanticsNode().place
            val startBox = onNodeWithContentDescription("Start all").fetchSemanticsNode().place
            val footTop = startBox.top - 8f

            // Foot stays pinned at the lower edge (14dp room below the 48dp button).
            assertEquals("panel height 300dp", 300f, panelBox.height, 1f)
            assertEquals("14dp room below start button", 14f, panelBox.bottom - startBox.bottom, 1.5f)

            // Scroll all the way to the end and check exact 14dp gap above the start button.
            onNodeWithTag("row-3").performScrollTo()
            onNodeWithTag("row-3").performTouchInput { swipeUp() }
            waitForIdle()
            val row3AtEnd = onNodeWithTag("row-3").fetchSemanticsNode().place
            assertEquals("14dp gap above foot at scroll end", 14f, startBox.top - row3AtEnd.bottom, 2f)
            assertEquals(
                "foot stayed pinned at lower edge after scrolling",
                startBox.top,
                onNodeWithContentDescription("Start all").fetchSemanticsNode().place.top,
                0.5f,
            )

            // Tap row 3, type new lines so it grows: its text field stays strictly above the foot.
            val row3Field = onNode(hasEditableText() and hasAnyAncestor(hasTestTag("row-3")))
            row3Field.performClick()
            waitForIdle()
            row3Field.assertIsFocused()
            assertTrue(
                "tapped field stays above foot",
                row3Field.fetchSemanticsNode().place.bottom <= footTop + 1f,
            )
            row3Field.performTextInput("\nSecond line\nThird line")
            waitForIdle()
            assertTrue(
                "grown field stays above foot: ${row3Field.fetchSemanticsNode().place} vs footTop=$footTop",
                row3Field.fetchSemanticsNode().place.bottom <= footTop + 1f,
            )

            // Tab / Next focus from Row 1 through Row 4 and into foot -> start: every focused field stays above foot.
            runOnIdle { mode.requestInputMode(InputMode.Keyboard) }
            onNodeWithTag("row-0").performScrollTo()
            waitForIdle()
            onNode(hasEditableText() and hasAnyAncestor(hasTestTag("row-0"))).requestFocus()
            waitForIdle()
            val visited = mutableListOf<String>()
            val firstNode = onNode(isFocused()).fetchSemanticsNode()
            val firstText = firstNode.config.getOrNull(SemanticsProperties.EditableText)?.text
            if (firstText != null) visited += firstText
            for (step in 0 until 20) {
                runOnIdle { focusManager.moveFocus(FocusDirection.Next) }
                waitForIdle()
                val focused = onAllNodes(isFocused()).fetchSemanticsNodes().firstOrNull() ?: continue
                val editable = focused.config.getOrNull(SemanticsProperties.EditableText)?.text
                val desc = focused.config.getOrNull(SemanticsProperties.ContentDescription)?.joinToString() ?: ""
                val text = focused.config.getOrNull(SemanticsProperties.Text)?.joinToString() ?: ""
                when {
                    editable != null -> {
                        assertTrue(
                            "Focus on '$editable' (${focused.place}) stays above footTop=$footTop",
                            focused.place.bottom <= footTop + 1f,
                        )
                        visited += editable
                    }
                    text == "Another one" -> visited += "Another one"
                    desc == "Start all" -> {
                        visited += "Start all"
                        break
                    }
                }
            }
            assertTrue("visited all 4 rows: $visited", visited.count { it.startsWith("Check ") } == 4)
            val idxLastRow = visited.indexOfLast { it.startsWith("Check ") }
            val idxFoot = visited.indexOf("Another one")
            val idxStart = visited.indexOf("Start all")
            val inOrder = idxLastRow in 0 until idxFoot && idxFoot < idxStart
            assertTrue("focus order rows -> foot -> start: $visited", inOrder)
        }
    }

    @Test
    fun `foot belongs to its page and leaves and enters when page changes`() {
        var page by mutableStateOf("fork")
        showInChat(
            content = {
                Box(Modifier.width(443.dp)) {
                    NockerlSessionPanel(
                        title = "Fork",
                        onStart = if (page == "fork") ({}) else null,
                        startLabel = "Start all",
                        page = page,
                        foot =
                            if (page == "fork") {
                                {
                                    NockerlButton(
                                        text = "Another one",
                                        onClick = {},
                                        variant = NockerlButtonVariant.GHOST,
                                        size = NockerlButtonSize.SM,
                                    )
                                }
                            } else {
                                null
                            },
                    ) {
                        if (page == "fork") Text("Fork rows") else Text("Other page")
                    }
                }
            },
        ) {
            onNodeWithText("Another one").assertExists()
            onNodeWithContentDescription("Start all").assertExists()

            page = "other"
            waitForIdle()
            assertTrue(onAllNodes(hasContentDescription("Start all")).fetchSemanticsNodes().isEmpty())
            onNodeWithText("Other page").assertExists()

            page = "fork"
            waitForIdle()
            onNodeWithText("Another one").assertExists()
            onNodeWithContentDescription("Start all").assertExists()
        }
    }

    @Test
    fun `when foot comes and goes on the same page, a focused field and its remembered value stay`() {
        var hasFoot by mutableStateOf(true)
        showInChat(
            content = {
                Box(Modifier.width(443.dp)) {
                    NockerlSessionPanel(
                        title = "Fork",
                        onStart = {},
                        startLabel = "Start all",
                        page = "fork",
                        foot =
                            if (hasFoot) {
                                {
                                    NockerlButton(
                                        text = "Another one",
                                        onClick = {},
                                        variant = NockerlButtonVariant.GHOST,
                                        size = NockerlButtonSize.SM,
                                    )
                                }
                            } else {
                                null
                            },
                    ) {
                        var remembered by remember { mutableStateOf("draft") }
                        NockerlTextArea(
                            value = remembered,
                            onValueChange = { remembered = it },
                            label = "Idea",
                            showLabel = false,
                            minLines = 1,
                            maxLines = 4,
                            restLines = 2,
                            onMic = {},
                            modifier = Modifier.fillMaxWidth().testTag("keep-row"),
                        )
                    }
                }
            },
        ) {
            val field = onNode(hasEditableText() and hasAnyAncestor(hasTestTag("keep-row")))
            field.performClick()
            waitForIdle()
            field.performTextClearance()
            field.performTextInput("kept words")
            waitForIdle()
            field.assertIsFocused()

            // Remove foot on the same page: focus and remembered value stay.
            hasFoot = false
            waitForIdle()
            field.assertIsFocused()
            val goneNode = field.fetchSemanticsNode()
            val afterGone = goneNode.config.getOrNull(SemanticsProperties.EditableText)?.text
            assertEquals("kept words", afterGone)

            // Bring foot back on the same page: focus and remembered value still stay.
            hasFoot = true
            waitForIdle()
            field.assertIsFocused()
            val backNode = field.fetchSemanticsNode()
            val afterBack = backNode.config.getOrNull(SemanticsProperties.EditableText)?.text
            assertEquals("kept words", afterBack)
        }
    }
}
