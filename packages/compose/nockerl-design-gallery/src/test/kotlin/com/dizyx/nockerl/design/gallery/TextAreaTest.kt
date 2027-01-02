package com.dizyx.nockerl.design.gallery

import android.view.View
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsNotFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextInputSelection
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipe
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase.ERROR
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase.PAUSED
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase.RECORDING
import com.dizyx.nockerl.design.components.NockerlFieldRecordingPhase.TRANSCRIBING
import com.dizyx.nockerl.design.components.NockerlTextArea
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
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
import org.robolectric.shadows.ShadowInstrumentation
import kotlin.math.abs

/**
 * Behavioral tests for [NockerlTextArea]: plain mode, prompt mode with microphone, accessory, corner,
 * recording phases, tap beside words, phone keyboard, real-keyboard focus, app-owned text sync, and TalkBack.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class TextAreaTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `plain text area shows label, helper, error, disabled edge, and no microphone`() {
        val host =
            AreaHost().apply {
                hasMic = false
                showLabel = true
                label = "Station notes"
                helperText = "Saved with the station."
                minLines = 3
                maxLines = 5
            }
        showInChat(content = { host.Content() }) {
            assertEquals(
                0,
                onAllNodes(hasContentDescription("Voice input", substring = true)).fetchSemanticsNodes().size,
            )
            onNodeWithText("Station notes", useUnmergedTree = true).assertExists()
            onNodeWithText("Saved with the station.").assertExists()
            val minH = areaRect().height

            host.value = manyLines(5)
            waitForIdle()
            val maxH = areaRect().height
            assertTrue("grows from 3 to 5 lines: $minH -> $maxH", maxH > minH + 30f)

            host.value = manyLines(10)
            waitForIdle()
            assertEquals("caps at maxLines = 5", maxH, areaRect().height, 1f)

            host.errorText = "Too short"
            waitForIdle()
            onNodeWithText("Too short").assertExists()
            assertEquals(0, onAllNodes(hasText("Saved with the station.")).fetchSemanticsNodes().size)

            val withLabelH = areaRect().height
            host.showLabel = false
            waitForIdle()
            val withoutLabelH = areaRect().height
            assertTrue(
                "hiding label removes 24dp above field: $withLabelH -> $withoutLabelH",
                withLabelH - withoutLabelH > 20f,
            )
            onNodeWithText("Station notes", useUnmergedTree = true).assertExists()
        }

        // Disabled edge is weaker than enabled edge in both themes.
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode = mode, density = 3f, content = {
                Column(Modifier.background(LocalNockerlColors.current.cardSurface1).padding(12.dp)) {
                    for (isOn in listOf(true, false)) {
                        Box(Modifier.testTag("$isOn").padding(8.dp)) {
                            NockerlTextArea(
                                value = "",
                                onValueChange = {},
                                label = "Notes",
                                showLabel = false,
                                enabled = isOn,
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                }
            }) {
                val on = edgeContrast("true")
                val off = edgeContrast("false")
                assertTrue("$mode: on=$on off=$off", on > 1.02f && off < on)
            }
        }
    }

    @Test
    fun `microphone has 48dp touch target, turns cyan on focus, and respects micEnabled and disabled`() {
        val host =
            AreaHost().apply {
                hasAccessory = true
            }
        showInChat(density = 2f, content = { host.Content() }) { colors ->
            val mic = onNodeWithContentDescription("Voice input, What should it do?")
            val micBox = mic.fetchSemanticsNode().place
            // 48dp touch target at density 2 = 96px.
            assertEquals(96f, micBox.width, 1f)
            assertEquals(96f, micBox.height, 1f)

            // Tapping near the outer edge of the 48dp target hits the microphone.
            onRoot().performTouchInput { click(Offset(micBox.center.x - 44f, micBox.center.y)) }
            waitForIdle()
            assertEquals(listOf("mic"), host.heard)

            // Resting mic ink vs focused cyan mic ink.
            val beforeCyan = cyanPixels(screenshot(), micBox, colors.accentPrimary)
            fieldNode().requestFocus()
            waitForIdle()
            val focusedCyan = cyanPixels(screenshot(), micBox, colors.accentPrimary)
            assertTrue(
                "mic turns cyan on focus: before=$beforeCyan focused=$focusedCyan",
                focusedCyan > beforeCyan + 10,
            )

            // Accessory button shares the microphone's line and keeps an 88dp field at 48dp height.
            val accBox = onNodeWithTag("accessory").fetchSemanticsNode().place
            assertEquals("field stays 88dp (176px at 2x) with 48dp accessory", 176f, areaRect().height, 1.5f)
            assertTrue(
                "accessory and mic share vertical center: acc=${accBox.center.y} mic=${micBox.center.y}",
                abs(accBox.center.y - micBox.center.y) <= 1f,
            )
            onNodeWithText("Studio").performClick()
            waitForIdle()
            assertEquals(listOf("mic", "accessory"), host.heard)

            // An accessory taller than 48dp makes the field taller while staying aligned with the microphone.
            host.accessoryHeight = 64.dp
            waitForIdle()
            val tallAcc = onNodeWithTag("accessory").fetchSemanticsNode().place
            val tallMic = mic.fetchSemanticsNode().place
            assertTrue("taller accessory grows field: ${areaRect().height}", areaRect().height > 190f)
            assertTrue(
                "tall accessory and mic still share vertical center: ${tallAcc.center.y} vs ${tallMic.center.y}",
                abs(tallAcc.center.y - tallMic.center.y) <= 1f,
            )
            host.accessoryHeight = null
            waitForIdle()

            // micEnabled = false, enabled = false, readOnly = true all disable mic.
            host.micEnabled = false
            waitForIdle()
            mic.assertIsNotEnabled()

            host.micEnabled = true
            host.readOnly = true
            waitForIdle()
            mic.assertIsNotEnabled()

            host.readOnly = false
            host.enabled = false
            waitForIdle()
            mic.assertIsNotEnabled()
        }
    }

    @Test
    fun `corner keeps 40x44 room at end of first line, fades on recording, and words never rewrap`() {
        val host =
            AreaHost().apply {
                value = "Check the weather station on the ridge and log the wind speed before sunset"
                hasCorner = true
            }
        val withoutCorner =
            AreaHost().apply {
                value = host.value
                hasCorner = false
            }
        var widthWithout = 0f
        showInChat(content = { withoutCorner.Content() }) {
            widthWithout = fieldNode().fetchSemanticsNode().place.width
        }

        showInChat(content = { host.Content() }) {
            val fieldBefore = fieldNode().fetchSemanticsNode().place
            val linesBefore = fieldNode().fetchSemanticsNode().lines.lineCount
            val cornerRect = onNodeWithTag("corner").fetchSemanticsNode().place
            val well = areaRect()

            // Words end where the 40dp corner box begins (28dp narrower than the 12dp side padding).
            assertEquals(widthWithout - 28f, fieldBefore.width, 1.5f)
            assertTrue(
                "corner at top-end inside well",
                cornerRect.right <= well.right + 5f && cornerRect.top <= well.top + 8f,
            )

            // 48dp finger target reaches past the 40dp corner box edge.
            onRoot().performTouchInput { click(Offset(well.right + 1f, cornerRect.center.y)) }
            waitForIdle()
            assertEquals(listOf("corner"), host.heard)

            // While recording: corner cannot be tapped, and words keep exact same width and line count (no rewrap).
            host.recording = host.says(RECORDING)
            waitForIdle()
            val fieldDuring = fieldNode().fetchSemanticsNode().place
            assertEquals("words width unchanged while recording", fieldBefore.width, fieldDuring.width, 0.5f)
            assertEquals(
                "line count unchanged while recording",
                linesBefore,
                fieldNode().fetchSemanticsNode().lines.lineCount,
            )
            assertEquals(0, onAllNodes(hasContentDescription("Remove row")).fetchSemanticsNodes().size)
        }
    }

    @Test
    fun `recording phases show pill, cancel, done or retry, gray border, and block other taps`() {
        val host =
            AreaHost().apply {
                value = "Water it"
                hasAccessory = true
            }
        showInChat(density = 2f, content = { host.Content() }) { colors ->
            fieldNode().requestFocus()
            waitForIdle()
            val well = areaRect()
            val focusedEdgeCyan =
                cyanPixels(screenshot(), Rect(well.left, well.top, well.left + 8f, well.bottom), colors.accentPrimary)
            assertTrue("focused border is cyan", focusedEdgeCyan > 20)

            // RECORDING: Cancel + pill + Done, gray border, accessory disabled.
            host.recording = host.says(RECORDING)
            waitForIdle()
            val recEdgeCyan =
                cyanPixels(screenshot(), Rect(well.left, well.top, well.left + 8f, well.bottom), colors.accentPrimary)
            assertEquals("border turns gray while recording", 0, recEdgeCyan)
            onNodeWithContentDescription("Recording, 0:48").assertExists()
            onNodeWithText("Cancel").performClick()
            onNodeWithContentDescription("Done").performClick()
            waitForIdle()
            assertEquals(listOf("cancel", "done"), host.heard)
            assertEquals(0, onAllNodes(hasText("Studio")).fetchSemanticsNodes().size)

            // PAUSED: Cancel + Done.
            host.recording = host.says(PAUSED)
            waitForIdle()
            onNodeWithContentDescription("Paused, 0:48").assertExists()
            onNodeWithContentDescription("Done").assertExists()

            // TRANSCRIBING: Cancel only, no Done.
            host.recording = host.says(TRANSCRIBING)
            waitForIdle()
            pillNode("Transcribing…").assertExists()
            onNodeWithText("Cancel").assertExists()
            assertEquals(0, onAllNodes(hasContentDescription("Done")).fetchSemanticsNodes().size)

            // ERROR with retry: Cancel + Try again.
            host.recording = host.says(ERROR, error = "No sound", withRetry = true)
            waitForIdle()
            pillNode("No sound").assertExists()
            onNodeWithText("Try again").performClick()
            waitForIdle()
            assertEquals(listOf("cancel", "done", "retry"), host.heard)

            // ERROR without retry: Cancel only.
            host.recording = host.says(ERROR, error = "No sound", withRetry = false)
            waitForIdle()
            assertEquals(0, onAllNodes(hasText("Try again")).fetchSemanticsNodes().size)
        }
    }

    @Test
    fun `tap beside words focuses field with cursor at end, and does nothing while recording or disabled`() {
        val host =
            AreaHost().apply {
                value = "Water it"
                hasAccessory = true
                showOther = true
            }
        showInChat(content = { host.Content() }) {
            // Focus other field first so tapping beside words must move focus into the area.
            onNodeWithTag("other").requestFocus()
            waitForIdle()

            val well = areaRect()
            val acc = onNodeWithTag("accessory").fetchSemanticsNode().place
            val mic = onNodeWithContentDescription("Voice input, What should it do?").fetchSemanticsNode().place
            val emptyLower = Offset((acc.right + mic.left) / 2f, (acc.center.y + mic.center.y) / 2f)

            onRoot().performTouchInput { click(emptyLower) }
            waitForIdle()
            val field = onAllNodes(hasEditableText())[0]
            field.assertIsFocused()
            val sel = field.fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange)
            assertEquals(TextRange(8, 8), sel)

            // Tapping while recording does not bring keyboard or focus field from other.
            host.recording = host.says(RECORDING)
            waitForIdle()
            onNodeWithTag("other").requestFocus()
            waitForIdle()
            val beforeShow = host.keyboard.shown
            onRoot().performTouchInput { click(Offset(well.center.x, well.top + 4f)) }
            waitForIdle()
            assertEquals(beforeShow, host.keyboard.shown)
        }
    }

    @Test
    fun `phone keyboard hides on recording, stays hidden after, and returns on tap`() {
        val host = AreaHost().apply { value = "Water it" }
        var pageScroll: androidx.compose.foundation.ScrollState? = null
        showInChat(content = {
            val scroll = rememberScrollState().also { pageScroll = it }
            Column(Modifier.verticalScroll(scroll)) {
                Spacer(Modifier.height(700.dp))
                host.Content()
                Spacer(Modifier.height(900.dp))
            }
        }) {
            fieldNode().requestFocus()
            waitForIdle()
            val hiddenBefore = host.keyboard.hidden

            host.recording = host.says(RECORDING)
            waitForIdle()
            assertTrue("keyboard hidden when recording starts", host.keyboard.hidden > hiddenBefore)

            val shownBeforeEnd = host.keyboard.shown
            host.recording = null
            host.value = "Water it every day"
            waitForIdle()
            fieldNode().assertIsFocused()
            assertEquals("keyboard does not come back by itself", shownBeforeEnd, host.keyboard.shown)

            // Dragging 200 dp starting inside the field (scrolling the page) must not bring the keyboard.
            val fieldBefore = fieldNode().fetchSemanticsNode().place
            onRoot().performTouchInput {
                swipe(start = fieldBefore.center, end = fieldBefore.center + Offset(0f, -200f), durationMillis = 300L)
            }
            waitForIdle()
            assertTrue("page actually scrolled: ${pageScroll?.value}", (pageScroll?.value ?: 0) > 100)
            val fieldAfter = fieldNode().fetchSemanticsNode().place
            assertTrue("field still visible after scroll: $fieldAfter", fieldAfter.top > 0f && fieldAfter.bottom < 900f)
            assertEquals("drag does not bring keyboard", shownBeforeEnd, host.keyboard.shown)

            // A tap into the field brings the keyboard.
            onRoot().performTouchInput { click(fieldAfter.center) }
            waitForIdle()
            assertTrue("tap brings keyboard", host.keyboard.shown > shownBeforeEnd)
        }
    }

    @Test
    fun `real keyboard focus goes to check, then field, never cancel, and respects moving to another field`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        val host =
            AreaHost().apply {
                value = "Water it"
                showOther = true
            }
        showInChat(content = { host.Content() }) {
            val field = onAllNodes(hasEditableText())[0]
            field.requestFocus()
            waitForIdle()
            field.assertIsFocused()

            // Field -> RECORDING: focus moves to Done check.
            host.recording = host.says(RECORDING)
            waitForIdle()
            onNodeWithContentDescription("Done").assertIsFocused()
            onNodeWithText("Cancel").assertIsNotFocused()

            // RECORDING -> TRANSCRIBING: focus moves to field, NEVER Cancel.
            host.recording = host.says(TRANSCRIBING)
            waitForIdle()
            field.assertIsFocused()
            onNodeWithText("Cancel").assertIsNotFocused()

            // TRANSCRIBING -> done with new words: focus stays on field with cursor at end.
            host.recording = null
            host.value = "Water it every day"
            waitForIdle()
            field.assertIsFocused()
            assertEquals(
                TextRange(18, 18),
                field.fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange),
            )

            // Going to another field meanwhile: stays on that other field through transcribing and completion.
            host.recording = host.says(RECORDING)
            waitForIdle()
            onNodeWithContentDescription("Done").assertIsFocused()

            val other = onAllNodes(hasEditableText())[1]
            other.requestFocus()
            waitForIdle()
            other.assertIsFocused()

            host.recording = host.says(TRANSCRIBING)
            waitForIdle()
            other.assertIsFocused()

            host.recording = null
            host.value = "Water it every day at six"
            waitForIdle()
            other.assertIsFocused()
        }
    }

    @Test
    fun `app owns the text so transforms win, refusals revert after 300ms, and fast typing keeps cursor`() {
        val host = AreaHost().apply { value = "hello" }
        // Case 1: app transforms text.
        host.onValueChangeOverride = { next -> host.value = next.uppercase() }
        showInChat(content = { host.Content() }) {
            fieldNode().performTextInput("!")
            waitForIdle()
            assertEquals("HELLO!", fieldNode().fetchSemanticsNode().config[SemanticsProperties.EditableText].text)

            // Case 2: app refuses edit -> reverts after 300 ms.
            host.onValueChangeOverride = { /* refuse */ }
            fieldNode().performTextInput("nope")
            waitForIdle()
            mainClock.advanceTimeBy(350L)
            waitForIdle()
            assertEquals("HELLO!", fieldNode().fetchSemanticsNode().config[SemanticsProperties.EditableText].text)

            // Case 3: delayed echoes while user types rapidly in the middle -> cursor never jumps to end.
            val queue = ArrayDeque<String>()
            host.onValueChangeOverride = { next -> queue.addLast(next) }
            host.value = "ab"
            waitForIdle()
            fieldNode().performTextInputSelection(TextRange(1))
            waitForIdle()
            fieldNode().performTextInput("1")
            waitForIdle()
            fieldNode().performTextInput("2")
            waitForIdle()
            assertEquals("a12b", fieldNode().fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
            assertEquals(
                TextRange(3, 3),
                fieldNode().fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange),
            )
            // First echo arrives late while user already typed "a12b": field must keep "a12b" and cursor at 3.
            host.value = queue.removeFirst()
            waitForIdle()
            assertEquals("a12b", fieldNode().fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
            assertEquals(
                TextRange(3, 3),
                fieldNode().fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange),
            )
            // Second echo arrives: cursor still at 3, never jumped to 4.
            host.value = queue.removeFirst()
            waitForIdle()
            assertEquals("a12b", fieldNode().fetchSemanticsNode().config[SemanticsProperties.EditableText].text)
            assertEquals(
                TextRange(3, 3),
                fieldNode().fetchSemanticsNode().config.getOrNull(SemanticsProperties.TextSelectionRange),
            )
        }
    }

    @Test
    fun `talkback binds label without replacing words, describes pill, and announces via persistent 1dp live region`() {
        turnScreenReaderOn()
        val host =
            AreaHost().apply {
                label = "What should it do?"
                showLabel = true
                value = "Water it"
            }
        showInChat(content = { host.Content() }) {
            val node = fieldNode().fetchSemanticsNode()
            val provider = (node.root as ViewRootForTest).view.accessibilityNodeProvider
            val info = provider.createAccessibilityNodeInfo(node.id)!!
            assertEquals("Water it", info.text.toString())
            assertNull("contentDescription must be null so TalkBack reads editable text", info.contentDescription)
            val mergedTexts =
                node.config
                    .getOrNull(SemanticsProperties.Text)
                    ?.map { it.text }
                    .orEmpty()
            assertTrue("label belongs to field: $mergedTexts", "What should it do?" in mergedTexts)

            // The live region already exists BEFORE recording starts, with non-zero screen bounds so TalkBack finds it.
            val liveId = onNode(hasLiveRegion()).fetchSemanticsNode().id
            val beforeInfo = provider.createAccessibilityNodeInfo(liveId)!!
            val bounds = android.graphics.Rect()
            beforeInfo.getBoundsInScreen(bounds)
            assertEquals(View.ACCESSIBILITY_LIVE_REGION_POLITE, beforeInfo.liveRegion)
            assertTrue("live region has non-zero bounds: $bounds", bounds.width() > 0 && bounds.height() > 0)
            assertNull("silent before recording", beforeInfo.contentDescription)

            // Starting recording updates the EXACT SAME live region node so TalkBack announces it.
            host.recording = host.says(RECORDING)
            waitForIdle()
            pillNode("Recording, 0:48").assertExists()
            val recInfo = provider.createAccessibilityNodeInfo(liveId)!!
            assertEquals("Recording started", recInfo.contentDescription?.toString())
            assertEquals(View.ACCESSIBILITY_LIVE_REGION_POLITE, recInfo.liveRegion)

            // Transcribing updates the same live region node.
            host.recording = host.says(TRANSCRIBING)
            waitForIdle()
            val transInfo = provider.createAccessibilityNodeInfo(liveId)!!
            assertEquals("Transcribing…", transInfo.contentDescription?.toString())

            // Finishing recording with new words updates the same live region node with the added words.
            host.recording = null
            host.value = "Water it every morning"
            waitForIdle()
            val wordsInfo = provider.createAccessibilityNodeInfo(liveId)!!
            assertEquals("every morning", wordsInfo.contentDescription?.toString())
            assertEquals(View.ACCESSIBILITY_LIVE_REGION_POLITE, wordsInfo.liveRegion)

            // At rest with restLines = 2, TalkBack still hears ALL of the words.
            host.restLines = 2
            host.value = manyLines(6)
            waitForIdle()
            val restedField = fieldNode().fetchSemanticsNode()
            val restedInfo = provider.createAccessibilityNodeInfo(restedField.id)!!
            assertEquals(manyLines(6), restedInfo.text.toString())
        }
    }

    @Test
    fun `field keeps its label in Android accessibility when showLabel is false and placeholder matches`() {
        turnScreenReaderOn()
        val host =
            AreaHost().apply {
                label = "What should it do?"
                placeholder = "What should it do?"
                showLabel = false
                value = ""
            }
        showInChat(content = { host.Content() }) {
            val node = fieldNode().fetchSemanticsNode()
            val provider = (node.root as ViewRootForTest).view.accessibilityNodeProvider
            val emptyInfo = provider.createAccessibilityNodeInfo(node.id)!!
            assertEquals("", emptyInfo.text.toString())
            assertNull(emptyInfo.contentDescription)
            assertEquals(listOf("What should it do?"), fieldAccessibilityLabels())

            host.placeholder = "Describe the step"
            waitForIdle()
            val withOtherPlaceholder = fieldAccessibilityLabels()
            assertTrue("keeps label: $withOtherPlaceholder", "What should it do?" in withOtherPlaceholder)
            assertTrue("keeps placeholder: $withOtherPlaceholder", "Describe the step" in withOtherPlaceholder)

            host.placeholder = "What should it do?"
            host.value = "Water it"
            waitForIdle()
            val filledInfo = provider.createAccessibilityNodeInfo(fieldNode().fetchSemanticsNode().id)!!
            assertEquals("Water it", filledInfo.text.toString())
            assertNull(filledInfo.contentDescription)
            assertEquals(listOf("What should it do?"), fieldAccessibilityLabels())

            host.value = ""
            host.showLabel = true
            waitForIdle()
            assertEquals(listOf("What should it do?"), fieldAccessibilityLabels())
        }
    }

    private fun androidx.compose.ui.test.ComposeUiTest.edgeContrast(tag: String): Float {
        val place = onNodeWithTag(tag).fetchSemanticsNode().place
        val left = place.left + 8 * 3
        return screenshot().contrastIn(Rect(left, place.center.y - 6, left + 12, place.center.y + 6))
    }

    private fun cyanPixels(
        bmp: android.graphics.Bitmap,
        rect: Rect,
        cyan: androidx.compose.ui.graphics.Color,
    ): Int {
        val clamped =
            Rect(
                rect.left.coerceIn(0f, bmp.width.toFloat()),
                rect.top.coerceIn(0f, bmp.height.toFloat()),
                rect.right.coerceIn(0f, bmp.width.toFloat()),
                rect.bottom.coerceIn(0f, bmp.height.toFloat()),
            )
        if (clamped.width < 1f || clamped.height < 1f) return 0
        val targetR = (cyan.red * 255).toInt()
        val targetG = (cyan.green * 255).toInt()
        val targetB = (cyan.blue * 255).toInt()
        return bmp.colors(clamped).count { argb ->
            val r = (argb shr 16) and 0xFF
            val g = (argb shr 8) and 0xFF
            val b = argb and 0xFF
            kotlin.math.abs(r - targetR) < 40 && kotlin.math.abs(g - targetG) < 40 && kotlin.math.abs(b - targetB) < 40
        }
    }
}
