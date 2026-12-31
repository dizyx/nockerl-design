package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.SAID
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TASK
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.THOUGHT
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TOOL
import com.dizyx.nockerl.design.components.NockerlSubagentText
import com.dizyx.nockerl.design.components.NockerlSubagentTool
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What somebody can copy inside of a subagent, what it says, and what its tools show. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h1600dp-mdpi")
class SubagentCopyTest {
    @Before
    fun host() = declareHostActivity()

    private val copied = mutableListOf<Any>()

    @Test
    fun `alone, the prompt, the result and the error can be copied, and nothing else`() {
        showInChat(content = {
            NockerlSubagentCard(
                title = TITLE,
                prompt = "Only the unit tests.",
                result = "All pass.",
                error = "No answer",
                onCopy = { copied += it },
            )
        }) {
            assertEquals(listOf("Copy: Prompt", "Copy: Result", "Copy: Error"), buttons())
            for (what in listOf("Prompt", "Result", "Error")) {
                val word = onNode(hasText(what)).fetchSemanticsNode().place
                val sign = button("Copy: $what").fetchSemanticsNode().place
                assertEquals("$what, in its row", word.center.y, sign.center.y, 1f)
                button("Copy: $what").performClick()
            }
            assertEquals(NockerlSubagentText.entries, copied)
        }
        val others =
            listOf<@Composable () -> Unit>(
                // What is only a note about the result is not the result.
                { NockerlSubagentCard(TITLE, trimmed = "Output trimmed (24k chars).", onCopy = {}) },
                { NockerlSubagentCard(TITLE, prompt = "Only the unit tests.", result = "All pass.") },
            )
        for (card in others) showInChat(content = card) { assertEquals(emptyList<String>(), buttons()) }
    }

    @Test
    fun `in a group, a long text can be copied while it is open`() {
        showInChat(content = {
            NockerlSubagentGroup("Group") {
                NockerlSubagentCard(TITLE, result = LONG, error = "No answer", onCopy = { copied += it })
            }
        }) {
            assertEquals(listOf(LONG), buttons())
            button(LONG).performClick()
            waitForIdle()
            assertEquals(setOf("Copy: Result", "Show less: $TITLE"), buttons().toSet())
            button("Copy: Result").performClick()
            waitForIdle()
            assertEquals(listOf(NockerlSubagentText.RESULT), copied)
            button("Show less: $TITLE").performClick()
            waitForIdle()
            assertEquals(listOf(LONG), buttons())
        }
    }

    @Test
    fun `a text in a group that has room for all of its words is as wide as without anything to copy`() {
        var words by mutableIntStateOf(8)
        showInChat(content = {
            val text = "word ".repeat(words).trim()
            NockerlSubagentGroup("Group") {
                NockerlSubagentCard("With", result = text, onCopy = {})
                NockerlSubagentCard("Without", result = text)
            }
        }) {
            val seen = mutableSetOf<Int>()
            for (many in 8..30) {
                words = many
                waitForIdle()
                val buttons = buttons().size
                assertTrue("$many words: $buttons", buttons == 0 || buttons == 2)
                val (one, other) = onAllNodes(hasText("word", substring = true)).fetchSemanticsNodes().map { it.place }
                // A long one is narrower already, so that no word moves when it opens.
                if (buttons == 0) assertEquals("$many words", one.size, other.size)
                seen += buttons
            }
            assertEquals("some have room and some have none", setOf(0, 2), seen)
        }
    }

    @Test
    fun `a step can be copied while it is open, and it stays open`() {
        val steps =
            mapOf<String, @Composable () -> Unit>(
                "bash" to { NockerlSubagentStep(TOOL, name = "bash", line = LINES, onCopy = { copied += "bash" }) },
                "Task" to { NockerlSubagentStep(TASK, text = LONG, onCopy = { copied += "Task" }) },
            )
        for ((name, step) in steps) {
            showInChat(content = step) {
                val closed = buttons().single()
                val head = hasContentDescription(closed)
                assertTrue(closed, closed.startsWith(name))
                onNode(head).performClick()
                waitForIdle()
                assertEquals(setOf(closed, "Copy: $name"), buttons().toSet())
                button("Copy: $name").performClick()
                waitForIdle()
                assertEquals(name, copied.last())
                assertEquals("Expanded", onNode(head).fetchSemanticsNode().config[SemanticsProperties.StateDescription])
                onNode(head).performClick()
                waitForIdle()
                assertEquals(listOf(closed), buttons())
            }
        }
        assertEquals("once for each", listOf<Any>("bash", "Task"), copied)
        // One that has nothing to open is as quiet as before.
        showInChat(content = { NockerlSubagentStep(TOOL, name = "bash", line = "bun test", onCopy = {}) }) {
            assertEquals(emptyList<String>(), buttons())
        }
    }

    @Test
    fun `in the opened list, every step can be copied`() {
        showInChat(content = {
            NockerlSubagentCard(TITLE, steps = {
                NockerlSubagentStep(TOOL, name = "bash", line = LINES, onCopy = {})
                NockerlSubagentStep(THOUGHT, text = "Two files.", onCopy = {})
                NockerlSubagentStep(SAID, text = "Two files.", onCopy = {})
                NockerlSubagentStep(SAID, text = "One of them is new.")
            })
        }) {
            button("Steps").performClick()
            waitForIdle()
            assertEquals(listOf("Steps", "Copy: bash", "Copy: Thought", "Copy: What it says"), buttons())
        }
    }

    @Test
    fun `what it says has the color of a reply, and a thought is gray`() {
        showInChat(density = 3f, content = {
            Column {
                NockerlSubagentStep(SAID, text = "Two files.")
                NockerlSubagentStep(THOUGHT, text = "Two files.")
            }
        }) {
            val picture = screenshot()
            val (says, thinks) =
                listOf("Says: Two files.", "Thought: Two files.").map { said ->
                    val place = onNode(hasContentDescription(said)).fetchSemanticsNode().place
                    // The sign before the words is as gray as the one of a thought.
                    val (sign, words) = place.copy(right = place.left + 48) to place.copy(left = place.left + 48)
                    picture.contrastIn(sign) to picture.contrastIn(words)
                }
            assertEquals("the signs", thinks.first, says.first, 0.5f)
            assertTrue("$says, $thinks", says.second > thinks.second * 1.5f)
        }
    }

    @Test
    fun `what a tool was given and what came back can be anything, and a text has a box of its own`() {
        val change: @Composable () -> Unit = {
            NockerlDiff(before = "Imprint", after = "Legal", path = "src/pages/Footer.tsx", size = SLIM)
        }
        showInChat(content = {
            Column {
                NockerlSubagentTool("Edit", PencilIcon, result = "It has been changed.", inputContent = change)
                NockerlSubagentTool("Read", SearchIcon, input = "{}", result = "none", resultContent = { Text("Mine") })
            }
        }) {
            fun many(words: String): Int = onAllNodes(hasText(words, substring = true)).fetchSemanticsNodes().size
            assertEquals("a change, and the text of a result", listOf(1, 1), listOf("Footer.tsx", "Result").map(::many))
            assertEquals("a text, and what the app shows", listOf(1, 1), listOf("Input", "Mine").map(::many))
            assertEquals("in place of the text", 0, many("none"))
        }
    }

    private fun ComposeUiTest.button(words: String) =
        onNode(hasClickAction() and (hasContentDescription(words) or hasText(words)))

    /** What a screen reader says about each button, from above to below. */
    private fun ComposeUiTest.buttons(): List<String> =
        onAllNodes(hasClickAction())
            .fetchSemanticsNodes()
            .filter { it.layoutInfo.isPlaced }
            .sortedBy { it.place.top }
            .map { it.config.getOrNull(SemanticsProperties.ContentDescription) ?: it.config[SemanticsProperties.Text] }
            .map { it.joinToString() }

    private companion object {
        const val TITLE = "Write the tests"
        const val LINES = "cd site\nbun run build"
        const val LONG =
            "The theme already has a safe way to write, so I can use the same one here, and nothing else has to " +
                "change for it. That is all there is to do."
    }
}
