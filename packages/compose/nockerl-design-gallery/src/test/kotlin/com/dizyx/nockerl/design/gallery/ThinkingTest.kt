package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlThinking
import com.dizyx.nockerl.design.tokens.NockerlDarkColors
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What an agent thinks: opening it, a text that is still growing, and how it looks. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class ThinkingTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it is closed at first, and a tap opens and closes it`() =
        showInChat(content = { NockerlThinking(detail = "3 words", text = "\n one\n\n two three \n") }) {
            assertEquals(listOf("Thinking, 3 words", "Collapsed", null), listOf(said(), state(), text()))
            row().performClick()
            waitForIdle()
            // The empty lines around it are gone, and the one inside of it is still there.
            assertEquals(listOf("Expanded", "one\n\n two three"), listOf(state(), text()))
            row().performClick()
            waitForIdle()
            assertEquals(listOf("Collapsed", null), listOf(state(), text()))
        }

    @Test
    fun `without a text there is no arrow, and nothing to open`() {
        for (nothing in listOf(null, "", " \n\t")) {
            showInChat(content = { NockerlThinking(text = nothing, defaultExpanded = true) }) {
                assertEquals(listOf("Thinking", null, null), listOf(said(), state(), text()))
                val arrow = Rect(383f, 16f, 399f, 32f)
                assertEquals("nothing where it would be", 1, screenshot().colors(arrow).toSet().size)
            }
        }
    }

    @Test
    fun `an open card grows with its text, and a closed one stays closed`() {
        val long = List(100) { "This is sentence $it of a hundred." }.joinToString("\n\n")
        for (isOpen in listOf(true, false)) {
            var now by mutableStateOf("Hm")
            showInChat(content = {
                // It is higher than the screen.
                Box(Modifier.wrapContentHeight(Alignment.Top, unbounded = true)) {
                    NockerlThinking(modifier = Modifier.testTag(CARD), text = now, defaultExpanded = isOpen)
                }
            }) {
                now = long
                waitForIdle()
                assertEquals(if (isOpen) long else null, text())
                // 48 for its row, and the edge around all of it. Inside, 1 for the line, 10 above the text and 12 below
                // it. A hundred sentences and the empty lines between them have 18 each.
                assertEquals(if (isOpen) 50f + 1 + 10 + 199 * 18 + 12 else 50f, card().height)
            }
        }
    }

    @Test
    fun `an app can keep track of it by itself`() {
        var expanded by mutableStateOf(false)
        val changes = mutableListOf<Boolean>()
        showInChat(content = {
            NockerlThinking(text = "Hm", expanded = expanded, onExpandedChange = { changes += it })
        }) {
            row().performClick()
            waitForIdle()
            assertEquals("the app has not changed it yet", listOf(listOf(true), null), listOf(changes, text()))
            expanded = true
            waitForIdle()
            assertEquals("Hm", text())
        }
    }

    @Test
    @Suppress("DEPRECATION")
    fun `the calls of 2_5 do the same as before`() {
        var open by mutableStateOf(false)
        val toggle = { open = !open }
        val withText: @Composable () -> Unit = {
            NockerlThinking(reasoning = "Hm", expanded = open, onToggle = toggle, modifier = Modifier)
        }
        showInChat(content = withText) {
            assertEquals(listOf("Thinking", "Collapsed", null), listOf(said(), state(), text()))
            row().performClick()
            waitForIdle()
            assertEquals(listOf(true, "Expanded", "Hm"), listOf(open, state(), text()))
        }
        showInChat(content = { NockerlThinking(label = "Reasoning", expanded = open, onToggle = toggle) }) {
            assertEquals("the app has the text", listOf("Reasoning", "Expanded", null), listOf(said(), state(), text()))
            row().performClick()
            waitForIdle()
            assertEquals(listOf(false, "Collapsed"), listOf(open, state()))
        }
        showInChat(content = { NockerlThinking(reasoning = "Hm", expanded = true) }) {
            assertEquals("open for ever", listOf("Thinking", null, "Hm"), listOf(said(), state(), text()))
        }
    }

    @Test
    @Config(qualifiers = "w1280dp-h800dp-mdpi")
    fun `it is as wide as its message, and alone not wider than 560`() {
        val alone: @Composable () -> Unit = { NockerlThinking(modifier = Modifier.testTag(CARD), text = "Hm") }
        val inMessage: @Composable () -> Unit = { NockerlMessage(from = AGENT) { alone() } }
        for ((room, content, wide) in listOf(Triple(1280, inMessage, 736f), Triple(1280, alone, 560f))) {
            showInChat(content = { Column(Modifier.width(room.dp)) { content() } }) {
                assertEquals(listOf(wide, 50f), card().run { listOf(width, height) })
            }
        }
    }

    @Test
    @Config(qualifiers = "w411dp-h891dp-xxxhdpi")
    fun `it is purple, and its words can be read`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, density = 4f, content = {
                NockerlThinking(detail = "42 words", text = "Hm, hm", defaultExpanded = true)
            }) { colors ->
                val picture = screenshot()

                fun area(
                    left: Int,
                    top: Int,
                    right: Int,
                    bottom: Int,
                ) = Rect(left * 4f, top * 4f, right * 4f, bottom * 4f)
                // The sign is in the middle of the tile, and that is round and 24 dp wide.
                val (tile, sign) = picture.groundAndInk(area(17, 17, 31, 31))
                assertEquals("$mode", listOf(colors.thinking, NockerlDarkColors.canvas), listOf(tile, sign))
                val (ground, ink) = picture.groundAndInk(area(46, 14, 98, 34))
                val wash = colors.thinking.copy(alpha = 0.08f).compositeOver(colors.cardAlt)
                assertEquals("$mode", wash, ground)
                assertTrue("$mode, title: ${contrast(ground, ink)}", contrast(ground, ink) > 7f)
                // The gray of the dark theme has 4.4 here.
                val detail = picture.contrastIn(area(104, 14, 150, 34))
                assertTrue("$mode, detail: $detail", detail > 4.35f)
                val text = picture.contrastIn(area(12, 59, 60, 77))
                assertTrue("$mode, text: $text", text > 7f)
            }
        }
    }

    private fun ComposeUiTest.row() =
        onNode(hasContentDescription("Thinking", substring = true) or hasContentDescription("Reasoning"))

    private fun ComposeUiTest.said(): String =
        row().fetchSemanticsNode().config[SemanticsProperties.ContentDescription].single()

    private fun ComposeUiTest.state(): String? =
        row().fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)

    /** What stands inside, or nothing. */
    private fun ComposeUiTest.text(): String? {
        val texts = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Text)).fetchSemanticsNodes()
        val parts = texts.sortedBy { it.place.top }.map { it.config[SemanticsProperties.Text].single().text }
        return if (parts.isEmpty()) null else parts.joinToString("\n")
    }

    private fun ComposeUiTest.card(): Rect = onNodeWithTag(CARD).fetchSemanticsNode().place

    private companion object {
        const val CARD = "card"
    }
}
