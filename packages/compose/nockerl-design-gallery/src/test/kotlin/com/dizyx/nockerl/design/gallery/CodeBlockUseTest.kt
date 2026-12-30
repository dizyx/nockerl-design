package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.Clipboard
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.NativeClipboard
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipe
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlCodeBlockTone.ERROR
import com.dizyx.nockerl.design.components.NockerlCodeKind
import com.dizyx.nockerl.design.components.NockerlCodePiece
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** Copying, opening, scrolling, and what a screen reader says about a code box. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class CodeBlockUseTest {
    private val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
    private var expanded by mutableStateOf<Boolean?>(null)
    private val changes = mutableListOf<Boolean>()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `copy takes all of the code, also what is not shown, and exactly as it was`() {
        val pieces =
            listOf(
                listOf(NockerlCodePiece("val", NockerlCodeKind.KEYWORD), NockerlCodePiece(" a\t= 1")),
                emptyList(),
                listOf(NockerlCodePiece("b")),
            )
        val boxes: Map<String, @Composable () -> Unit> =
            mapOf(
                "a\tb\r\n${file(30)}\n" to { NockerlCodeBlock("a\tb\r\n${file(30)}\n", maxLines = 2, wrap = true) },
                "val a\t= 1\n\nb" to { NockerlCodeBlock(pieces, maxLines = 1) },
                "something else" to { NockerlCodeBlock("shown", copyText = "something else") },
            )
        for ((text, box) in boxes) {
            showInChat(content = box) {
                onNodeWithContentDescription("Copy code").performClick()
                waitForIdle()
                val copied = clipboard.primaryClip?.getItemAt(0)
                assertEquals(text, "${copied?.text}")
            }
        }
    }

    @Test
    fun `it says that it was copied for two seconds, and also when it was not`() {
        for ((words, works) in listOf("Copied" to true, "Not copied" to false)) {
            showInChat(density = 3f, content = {
                val normal = LocalClipboard.current
                CompositionLocalProvider(
                    LocalClipboard provides if (works) normal else FullClipboard(normal.nativeClipboard),
                ) {
                    NockerlCodeBlock("bun install")
                }
            }) { colors ->
                mainClock.autoAdvance = false
                onNodeWithContentDescription("Copy code").performTouchInput { click() }
                mainClock.advanceTimeBy(1_900)
                waitForIdle()
                val said = onNodeWithContentDescription(words, useUnmergedTree = true).fetchSemanticsNode()
                assertEquals(words, LiveRegionMode.Polite, said.config.getOrNull(SemanticsProperties.LiveRegion))
                assertEquals("$words, a cyan check", works, colors.accentPrimary.toArgb() in screenshot().colors())
                mainClock.advanceTimeBy(300)
                waitForIdle()
                onNodeWithContentDescription("Copy code").assertExists()
            }
        }
    }

    @Test
    fun `a long output is cut, and a tap shows all of it and hides it again`() =
        showInChat(content = { NockerlCodeBlock(file(120), maxLines = 12, onExpandedChange = { changes += it }) }) {
            for (round in 1..2) {
                assertEquals("closed", 12, shownLines())
                assertEquals("Collapsed", state("Show all 120 lines"))
                button("Show all 120 lines").performClick()
                waitForIdle()
                assertEquals("open", 120, shownLines())
                assertEquals("Expanded", state("Show less"))
                button("Show less").performClick()
                waitForIdle()
            }
            assertEquals(listOf(true, false, true, false), changes)
        }

    @Test
    fun `a short one is not cut, and one whose lines break is cut after so many rows`() {
        showInChat(content = { NockerlCodeBlock(file(12), maxLines = 12) }) {
            onAllNodes(hasText("Show", substring = true)).fetchSemanticsNodes().let { assertEquals(0, it.size) }
        }
        showInChat(content = { NockerlCodeBlock("word ".repeat(100), maxLines = 3, wrap = true) }) {
            assertEquals(3, shownLines())
            // It is only one line, so there is nothing to count.
            button("Show all").performClick()
            waitForIdle()
            assertTrue("${shownLines()}", shownLines() > 3)
        }
        showInChat(content = { NockerlCodeBlock(file(5_000), maxLines = 12) }) {
            button("Show all 5,000 lines").assertExists()
        }
    }

    @Test
    fun `an app can keep track of it by itself`() {
        expanded = false
        showInChat(content = {
            NockerlCodeBlock(file(30), maxLines = 12, expanded = expanded, onExpandedChange = { changes += it })
        }) {
            button("Show all 30 lines").performClick()
            waitForIdle()
            assertEquals("the app has not changed it yet", 12, shownLines())
            assertEquals(listOf(true), changes)
            expanded = true
            waitForIdle()
            assertEquals(30, shownLines())
        }
    }

    @Test
    fun `when it closes, the button stays below the finger, in every kind of list`() {
        val lists: Map<String, @Composable (LazyListState, ScrollState, @Composable () -> Unit) -> Unit> =
            mapOf(
                "a list" to { list, _, box -> LazyColumn(Modifier.height(891.dp), list) { around(box) } },
                "a chat" to
                    { list, _, box -> LazyColumn(Modifier.height(891.dp), list, reverseLayout = true) { around(box) } },
                "a page" to { _, page, box ->
                    Column(Modifier.height(891.dp).verticalScroll(page)) {
                        repeat(20) { Text("before $it", Modifier.height(100.dp)) }
                        box()
                        repeat(20) { Text("after $it", Modifier.height(100.dp)) }
                    }
                },
            )
        for ((name, show) in lists) {
            for (lines in listOf(60, 5_000)) {
                val (list, page) = LazyListState() to ScrollState(0)
                showInChat(content = {
                    show(list, page) {
                        NockerlMessage(from = AGENT) {
                            NockerlCodeBlock(file(lines), Modifier.testTag(BOX), "Output", maxLines = 12)
                        }
                    }
                }) {
                    fun goTo(end: Int) {
                        // The box is number 20, and in the page there are 2,000 dp above it.
                        runOnIdle {
                            runBlocking {
                                when (name) {
                                    "a list" -> list.scrollToItem(20, end)
                                    // From the bottom up, this is how much is below the box.
                                    "a chat" -> list.scrollToItem(20, -300)
                                    else -> page.scrollTo(2_000 + end)
                                }
                            }
                        }
                        waitForIdle()
                    }
                    goTo(end = -100)
                    button("Show all", substring = true).performClick()
                    waitForIdle()
                    goTo(end = lines * 20 - 500)
                    val before = places("Show less")
                    mainClock.autoAdvance = false
                    button("Show less").performClick()
                    repeat(20) {
                        mainClock.advanceTimeByFrame()
                        waitForIdle()
                        // In the first ones, it still says "Show less".
                        assertEquals("$name, $lines, picture $it", before, places("Show"))
                    }
                    assertEquals("$name, $lines, closed", before, places("Show all"))
                    val box = onNodeWithTag(BOX).fetchSemanticsNode().place
                    assertEquals("$name, $lines, all of it is there", 324f, box.height)
                }
            }
        }
    }

    @Test
    fun `when all of it is on the screen, it closes without moving`() {
        val list = LazyListState()
        showInChat(content = {
            LazyColumn(Modifier.height(891.dp), list) {
                around { NockerlCodeBlock(file(20), Modifier.testTag(BOX), "Output", maxLines = 12) }
            }
        }) {
            runOnIdle { runBlocking { list.scrollToItem(20, -100) } }
            waitForIdle()
            val before = onNodeWithTag(BOX).fetchSemanticsNode().place.top
            repeat(2) {
                button("Show", substring = true).performClick()
                waitForIdle()
                assertEquals(before, onNodeWithTag(BOX).fetchSemanticsNode().place.top)
            }
        }
    }

    @Test
    fun `a screen reader hears the name, then the code without its numbers`() {
        turnScreenReaderOn()
        val code = "a = 1\nb = 2"
        val boxes: List<Pair<List<String>, @Composable () -> Unit>> =
            listOf(
                listOf("backoff.ts", "typescript", "Copy code", code, "Show all 3 lines") to {
                    NockerlCodeBlock(
                        "$code\nc = 3",
                        filename = "backoff.ts",
                        language = "TypeScript",
                        showLineNumbers = true,
                        maxLines = 2,
                    )
                },
                listOf("Copy code", code) to { NockerlCodeBlock(code) },
                listOf("Result, error", "Copy code", code) to
                    { NockerlCodeBlock(code, filename = "Result", size = SLIM, tone = ERROR) },
                listOf("Code, error", "Copy code", code) to { NockerlCodeBlock(code, tone = ERROR) },
            )
        for ((words, box) in boxes) showInChat(content = box) { assertEquals(words, readingOrder()) }
    }

    @Test
    fun `a finger hits copy, and the button that shows all, on 48 dp`() {
        val boxes: List<@Composable () -> Unit> =
            listOf(
                { NockerlCodeBlock(file(3), filename = "Output", maxLines = 1, onExpandedChange = changes::add) },
                {
                    NockerlCodeBlock(
                        file(3),
                        size = SLIM,
                        filename = "Input",
                        maxLines = 1,
                        onExpandedChange = changes::add,
                    )
                },
                { NockerlCodeBlock(file(3), size = SLIM, maxLines = 1, onExpandedChange = changes::add) },
            )
        for ((index, box) in boxes.withIndex()) {
            for (away in listOf(Offset(-23f, 0f), Offset(23f, 0f), Offset(0f, -23f), Offset(0f, 23f))) {
                showInChat(content = {
                    // With something above and below it, as in a message.
                    NockerlMessage(from = AGENT) {
                        Text("Above")
                        box()
                        Text("Below")
                    }
                }) {
                    onNodeWithContentDescription("Copy code").performTouchInput { click(center + away) }
                    waitForIdle()
                    onNodeWithContentDescription("Copied").assertExists()
                    changes.clear()
                    button("Show all 3 lines").performTouchInput { click(center + away) }
                    waitForIdle()
                    assertEquals("box $index, $away", listOf(true), changes)
                }
            }
        }
    }

    @Test
    fun `the keyboard goes from copy to the code and to the button, and the arrow keys move the code`() {
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            NockerlCodeBlock(
                "${"x".repeat(200)}\n${file(3)}",
                Modifier.width(300.dp),
                filename = "Output",
                maxLines = 2,
            )
            NockerlCodeBlock("short", filename = "Command")
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            val copies = onAllNodes(hasContentDescription("Copy code"))
            copies[0].requestFocus()
            copies[0].performKeyInput { pressKey(Key.Tab) }
            val canBeReached = SemanticsMatcher.keyIsDefined(SemanticsProperties.Focused)
            val code = onNode(hasContentDescription("Output") and canBeReached)
            code.assertIsFocused()
            val before = codeText().place.left
            code.performKeyInput { pressKey(Key.DirectionRight) }
            waitForIdle()
            assertTrue("it moved", codeText().place.left < before - 100)
            code.performKeyInput { pressKey(Key.Tab) }
            button("Show all 4 lines").assertIsFocused()
            button("Show all 4 lines").performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            button("Show less").performKeyInput { pressKey(Key.Tab) }
            // The second box has nothing to scroll and nothing to open.
            copies[1].assertIsFocused()
        }
    }

    @Test
    fun `a finger that moves up over the code scrolls the chat, and one that moves sideways the code`() {
        val list = LazyListState()
        showInChat(content = {
            LazyColumn(Modifier.height(891.dp), list) {
                around {
                    NockerlCodeBlock(
                        (1..90).joinToString("\n") { "x".repeat(200) },
                        Modifier.testTag(BOX),
                        "Output",
                    )
                }
            }
        }) {
            runOnIdle { runBlocking { list.scrollToItem(20) } }
            waitForIdle()
            val (left, top) = codeText().place.topLeft
            onNodeWithTag(BOX).performTouchInput { swipe(Offset(300f, 600f), Offset(100f, 600f)) }
            waitForIdle()
            assertTrue("sideways", codeText().place.left < left - 100 && codeText().place.top == top)
            onNodeWithTag(BOX).performTouchInput { swipe(Offset(300f, 600f), Offset(300f, 300f)) }
            waitForIdle()
            assertTrue("up", codeText().place.top < top - 100)
        }
    }

    private fun androidx.compose.foundation.lazy.LazyListScope.around(box: @Composable () -> Unit) {
        items(20) { Text("before $it", Modifier.height(100.dp)) }
        item { box() }
        items(20) { Text("after $it", Modifier.height(100.dp)) }
    }

    private fun ComposeUiTest.button(
        words: String,
        substring: Boolean = false,
    ) = onNode(hasText(words, substring) and hasClickAction())

    private fun ComposeUiTest.places(words: String) =
        onAllNodes(hasText(words, substring = true) and hasClickAction()).fetchSemanticsNodes().map { it.place }

    private fun ComposeUiTest.state(button: String): String? =
        button(button).fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)

    /** The texts with code in them. They never break by themselves. */
    private fun ComposeUiTest.codeTexts() =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult))
            .fetchSemanticsNodes()
            .filter { !it.lines.layoutInput.softWrap }

    private fun ComposeUiTest.codeText() = codeTexts().first()

    private fun ComposeUiTest.shownLines(): Int = codeTexts().sumOf { it.lines.lineCount }

    /** It has no room for anything, like Android's own for a very long text. */
    private class FullClipboard(
        override val nativeClipboard: NativeClipboard,
    ) : Clipboard {
        override suspend fun getClipEntry(): ClipEntry? = null

        override suspend fun setClipEntry(clipEntry: ClipEntry?) = throw RuntimeException("too large")
    }

    private companion object {
        const val BOX = "box"

        fun file(lines: Int) = (1..lines).joinToString("\n") { "line $it of the file" }
    }
}
