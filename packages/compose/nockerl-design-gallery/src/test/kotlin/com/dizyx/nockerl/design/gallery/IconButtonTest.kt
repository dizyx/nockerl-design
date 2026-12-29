package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.click
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlAgentTranscriptPanel
import com.dizyx.nockerl.design.components.NockerlBanner
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlCopyButton
import com.dizyx.nockerl.design.components.NockerlFormSection
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlInfoTip
import com.dizyx.nockerl.design.components.NockerlSearchField
import com.dizyx.nockerl.design.components.NockerlSheetHeader
import com.dizyx.nockerl.design.components.NockerlToast
import com.dizyx.nockerl.design.components.NockerlTranscriptItem
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** What a finger does to an icon button: where it hits, and what a long press shows. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class IconButtonTest {
    private var taps = 0

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a long press shows the name and does not count as a tap`() =
        show({ AddButton() }) {
            onNodeWithContentDescription("Add session").performTouchInput { longClick() }
            assertTrue("no name", shown("Add session"))
            assertEquals("taps", 0, taps)
        }

    @Test
    fun `a tap does not show the name`() =
        show({ AddButton() }) {
            onNodeWithContentDescription("Add session").performTouchInput { click() }
            assertFalse("a name", shown("Add session"))
            assertEquals("taps", 1, taps)
        }

    @Test
    fun `a button that is turned off shows its name, too`() =
        show({ AddButton(enabled = false) }) {
            onNodeWithContentDescription("Add session").performTouchInput { longClick() }
            assertTrue("no name", shown("Add session"))
            assertEquals("taps", 0, taps)
        }

    @Test
    fun `a mouse and a keyboard show the name without a press`() {
        show({ AddButton() }) {
            onNodeWithContentDescription("Add session").performMouseInput { enter(center) }
            assertTrue("no name for the mouse", shown("Add session"))
        }
        show({
            LocalInputModeManager.current.requestInputMode(InputMode.Keyboard)
            AddButton()
        }) {
            onNodeWithContentDescription("Add session").requestFocus()
            assertTrue("no name for the keyboard", shown("Add session"))
        }
    }

    @Test
    fun `without a name, a long press shows nothing`() =
        show({ AddButton(name = null, modifier = Modifier.testTag("button")) }) {
            onNodeWithTag("button").performTouchInput { longClick() }
            assertEquals("windows on the screen", 1, onAllNodes(isRoot()).fetchSemanticsNodes().size)
        }

    @Test
    fun `a finger hits it up to 24 dp from its center`() {
        everywhere("alone", "Add session") { AddButton() }
        everywhere("between two others", "Add session") {
            Row {
                NockerlIconButton(Icons.Filled.Add, contentDescription = "Left", onClick = {})
                AddButton()
                NockerlIconButton(Icons.Filled.Add, contentDescription = "Right", onClick = {})
            }
        }
        everywhere("over something else that can be tapped", "Add session") {
            Box(contentAlignment = Alignment.Center) {
                Box(modifier = Modifier.size(200.dp).clickable {})
                AddButton()
            }
        }
    }

    @Test
    @Suppress("DEPRECATION") // the panel for a whole chat stays until 3.0, and its button works until then
    fun `that is so in our own components, too`() {
        everywhere("banner", "Dismiss") {
            NockerlBanner(message = "Saved", actionLabel = "Undo", onAction = {}, onDismiss = { taps++ })
        }
        everywhere("toast", "Dismiss") {
            NockerlToast(message = "Saved", actionLabel = "Undo", onAction = {}, onDismiss = { taps++ })
        }
        everywhere("search field", "Clear search") { NockerlSearchField(value = "Hello", onValueChange = { taps++ }) }
        everywhere("message box", "Attach") {
            NockerlChatInput(value = "", onValueChange = {}, onSend = {}, onMic = {}, onAttach = { taps++ })
        }
        everywhere("sheet header", "Back") { NockerlSheetHeader(title = "Settings", onBack = { taps++ }) }
        everywhere("info tip", "More information", hit = { shown("Runs on your own hardware.") }) {
            NockerlFormSection(
                title = "Model",
                modifier = Modifier.width(300.dp),
                headerAccessory = { NockerlInfoTip(text = "Runs on your own hardware.") },
            ) {}
        }
        everywhere("transcript", "Jump to latest", hit = { shown("Message 20") }) {
            val row = Modifier.fillMaxWidth().height(80.dp).clickable {}
            val messages = List(20) { NockerlTranscriptItem(key = "$it") { Text("Message ${it + 1}", row) } }
            NockerlAgentTranscriptPanel(items = messages, autoFollow = false)
        }
    }

    @Test
    fun `a copy button says for two seconds that it has copied`() =
        show({ NockerlCopyButton(onCopy = { taps++ }) }) {
            val spoken = SemanticsMatcher.expectValue(SemanticsProperties.LiveRegion, LiveRegionMode.Polite)
            mainClock.autoAdvance = false
            onNodeWithContentDescription("Copy").assert(!spoken).performTouchInput { click() }
            waitForIdle()
            mainClock.advanceTimeBy(1_900)
            onNodeWithContentDescription("Copied").assert(spoken)
            mainClock.advanceTimeBy(300)
            onNodeWithContentDescription("Copy").assert(!spoken)
            assertEquals("taps", 1, taps)
        }

    @Test
    fun `the modifier reaches the outside`() =
        show({
            Row(modifier = Modifier.width(200.dp)) {
                AddButton(modifier = Modifier.testTag("wide").weight(1f))
                AddButton(modifier = Modifier.testTag("fixed").size(40.dp))
                AddButton(modifier = Modifier.testTag("plain"))
            }
        }) {
            assertEquals("the rest of the row", 200 - 40 - 48, width("wide"))
            assertEquals("the size it was given", 40, width("fixed"))
            assertEquals("room for a finger", 48, width("plain"))
        }

    @Composable
    private fun AddButton(
        modifier: Modifier = Modifier,
        name: String? = "Add session",
        enabled: Boolean = true,
    ) = NockerlIconButton(
        icon = Icons.Filled.Add,
        contentDescription = name,
        onClick = { taps++ },
        modifier = modifier,
        enabled = enabled,
    )

    /** Taps the button that is called [name] 23 dp away from its center, once in each direction. */
    private fun everywhere(
        place: String,
        name: String,
        hit: ComposeUiTest.() -> Boolean = { taps == 1 },
        content: @Composable () -> Unit,
    ) {
        val around =
            mapOf(
                "left" to Offset(-23f, 0f),
                "right" to Offset(23f, 0f),
                "above" to Offset(0f, -23f),
                "below" to Offset(0f, 23f),
            )
        val missed =
            around.filterValues { away ->
                var wasHit = false
                show(content) {
                    onNodeWithContentDescription(name).performTouchInput { click(center + away) }
                    waitForIdle()
                    wasHit = hit()
                }
                !wasHit
            }
        assertEquals(place, emptySet<String>(), missed.keys)
    }

    private fun show(
        content: @Composable () -> Unit,
        then: ComposeUiTest.() -> Unit,
    ) = runComposeUiTest {
        taps = 0
        setContent {
            NockerlTheme { Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) { content() } }
        }
        waitForIdle()
        then()
    }

    private fun ComposeUiTest.shown(text: String) = onAllNodesWithText(text).fetchSemanticsNodes().isNotEmpty()

    /** At this density a pixel is a dp. */
    private fun ComposeUiTest.width(tag: String) = onNodeWithTag(tag).fetchSemanticsNode().size.width
}
