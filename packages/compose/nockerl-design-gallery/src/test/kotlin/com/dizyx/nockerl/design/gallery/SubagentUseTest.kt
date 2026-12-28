package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.requiredWidth
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSubagentCall
import com.dizyx.nockerl.design.components.NockerlSubagentCard
import com.dizyx.nockerl.design.components.NockerlSubagentGroup
import com.dizyx.nockerl.design.components.NockerlSubagentStatus
import com.dizyx.nockerl.design.components.NockerlSubagentStep
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.THOUGHT
import com.dizyx.nockerl.design.components.NockerlSubagentStepKind.TOOL
import com.dizyx.nockerl.design.components.NockerlSubagentTool
import com.dizyx.nockerl.design.components.NockerlToolStatus
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What opens in the cards for subagents, how Stop asks back, and what a screen reader says. A dp is a pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class SubagentUseTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `steps and model calls only exist while their row is open`() {
        val there = mutableSetOf<String>()
        val here: @Composable (String) -> Unit = { name ->
            DisposableEffect(Unit) {
                there += name
                onDispose { there -= name }
            }
        }
        aloneAndInAGroup({
            NockerlSubagentCard(
                title = TITLE,
                stepsLabel = "3 earlier steps",
                stepsFact = "2 tool calls",
                steps = { here("steps") },
                calls = { here("calls") },
            )
        }) {
            val rows = listOf("3 earlier steps" to setOf("steps"), "Model calls" to setOf("steps", "calls"))
            for ((row, open) in rows) {
                assertEquals("Collapsed", button(row).state())
                button(row).performClick()
                waitForIdle()
                assertEquals(listOf<Any?>("Expanded", open), listOf(button(row).state(), there))
            }
            for ((row, _) in rows) button(row).performClick()
            waitForIdle()
            assertEquals(emptySet<String>(), there)
        }
        aloneAndInAGroup({ NockerlSubagentCard(title = TITLE) }) {
            assertEquals("nothing to open", emptyList<String>(), buttons())
        }
    }

    @Test
    @Config(qualifiers = "w800dp-h891dp-mdpi")
    fun `two quick taps on Stop never stop anything, wherever they are`() {
        val hit = mutableSetOf<String>()
        for (width in listOf(360, 700)) {
            for (place in listOf(0.05f, 0.25f, 0.5f, 0.75f, 0.95f)) {
                var stopped = 0
                aloneAndInAGroup({
                    Box(Modifier.width(width.dp)) {
                        NockerlSubagentCard(TITLE, status = NockerlSubagentStatus.RUNNING, onStop = { stopped++ })
                    }
                }) {
                    val stop = button("Stop $TITLE").fetchSemanticsNode().place
                    val finger = Offset(stop.left + stop.width * place, stop.center.y)
                    onRoot().performTouchInput { click(finger) }
                    waitForIdle()
                    val below = onAllNodes(IS_BUTTON).fetchSemanticsNodes().filter { finger in it.place }
                    hit += below.map { it.words() }
                    onRoot().performTouchInput { click(finger) }
                    waitForIdle()
                    mainClock.advanceTimeBy(1_000)
                    assertEquals("$width, at $place", 0, stopped)
                }
            }
        }
        assertEquals("the second tap was on both of them", setOf("Yes", "No"), hit)
    }

    @Test
    fun `a Yes a moment later stops it, and a No does not`() {
        var stopped = 0
        var isStopping by mutableStateOf(false)
        aloneAndInAGroup({ NockerlSubagentCard(TITLE, onStop = { stopped++ }, stopping = isStopping) }) {
            stopped = 0
            for ((answer, count) in listOf("No" to 0, "Yes" to 1)) {
                button("Stop $TITLE").performClick()
                waitForIdle()
                assertEquals(listOf("Yes", "No"), buttons())
                mainClock.advanceTimeBy(500)
                button(answer).performClick()
                waitForIdle()
                assertEquals(listOf(listOf("Stop $TITLE"), count), listOf(buttons(), stopped))
            }
            isStopping = true
            waitForIdle()
            assertEquals(emptyList<String>(), buttons())
            val word = onNodeWithText("Stopping").fetchSemanticsNode()
            assertTrue("it is read out", word.config.getOrNull(SemanticsProperties.LiveRegion) != null)
            isStopping = false
            waitForIdle()
        }
    }

    @Test
    fun `with a keyboard, the question begins on No, and Escape means no`() {
        lateinit var input: InputModeManager
        var stopped = 0
        aloneAndInAGroup({
            input = LocalInputModeManager.current
            NockerlSubagentCard(TITLE, onStop = { stopped++ })
        }) {
            stopped = 0
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            val press = { key: Key ->
                onNode(isFocused()).performKeyInput { pressKey(key) }
                waitForIdle()
                onNode(isFocused()).fetchSemanticsNode().words()
            }
            button("Stop $TITLE").requestFocus()
            assertEquals("No", press(Key.Enter))
            assertEquals("Stop $TITLE", press(Key.Escape))
            assertEquals("No", press(Key.Enter))
            assertEquals("Stop $TITLE", press(Key.Enter))
            assertEquals("No", press(Key.Enter))
            button("Yes").requestFocus()
            mainClock.advanceTimeBy(500)
            assertEquals(listOf("Stop $TITLE", 1), listOf(press(Key.Enter), stopped))
        }
    }

    @Test
    fun `a step that has no room opens in full with a tap, and with room there is nothing to tap`() {
        var wide by mutableStateOf(false)
        showInChat(content = {
            Column(Modifier.requiredWidth(if (wide) 1_600.dp else 387.dp)) {
                NockerlSubagentStep(THOUGHT, text = LONG)
                NockerlSubagentStep(TOOL, name = "bash", line = "bun test")
                NockerlSubagentStep(TOOL, name = "bash", line = LINES)
            }
        }) {
            fun heights(): List<Float> = steps().map { it.place.height }
            val (long, lines) = "Thought: $LONG" to "bash, $LINES, Done"
            assertEquals(listOf(listOf(long, lines), listOf(20f, 20f, 20f)), listOf(buttons(), heights()))
            for (step in listOf(long, lines)) {
                assertEquals("Collapsed", button(step).state())
                button(step).performClick()
                waitForIdle()
                assertEquals("Expanded", button(step).state())
            }
            val (first, _, last) = heights()
            assertTrue("$first", first >= 2 * 16f + 4)
            assertEquals("two lines of 16, and 2 above and below", 2 * 16f + 4, last)
            for (step in listOf(long, lines)) button(step).performClick()
            waitForIdle()
            assertEquals(listOf(20f, 20f, 20f), heights())
            wide = true
            waitForIdle()
            assertEquals("only the one with two lines", listOf(lines), buttons())
        }
    }

    @Test
    fun `a step unrolls from its first line, and rolls up to it again`() {
        showInChat(content = { NockerlSubagentStep(THOUGHT, text = "$LONG ".repeat(9)) }) {
            mainClock.autoAdvance = false
            for (isOpening in listOf(true, false)) {
                button("Thought").performClick()
                val heights =
                    List(30) {
                        mainClock.advanceTimeByFrame()
                        waitForIdle()
                        steps().single().place.height
                    }
                val inOrder = if (isOpening) heights.sorted() else heights.sortedDescending()
                assertEquals("opening: $isOpening", inOrder, heights)
                assertEquals(20f, heights.min())
                assertTrue("$heights", heights.max() > 200 && heights.toSet().size > 4)
            }
        }
    }

    @Test
    fun `in a row that somebody has opened, every step stands in full`() {
        aloneAndInAGroup({
            NockerlSubagentCard(TITLE, steps = {
                NockerlSubagentStep(THOUGHT, text = LONG)
                NockerlSubagentStep(TOOL, name = "bash", line = LINES)
            })
        }) {
            button("Steps").performClick()
            waitForIdle()
            assertEquals(listOf("Steps"), buttons())
            val (first, last) = steps().map { it.place.height }
            assertTrue("$first", first >= 2 * 16f + 4)
            assertEquals(2 * 16f + 4, last)
        }
    }

    @Test
    fun `whatever opens, what was tapped stays below the finger, in every kind of list`() {
        val content: @Composable () -> Unit = { Box(Modifier.height(1_500.dp)) }
        val isStep = hasContentDescription("Thought", substring = true)
        staysBelowTheFinger(isStep) { NockerlSubagentStep(THOUGHT, text = "$LONG ".repeat(30)) }
        staysBelowTheFinger(hasText("Steps")) {
            NockerlSubagentGroup("Spawned 1 subagent") { NockerlSubagentCard(TITLE, steps = { content() }) }
        }
        staysBelowTheFinger(hasContentDescription("coder-small", substring = true)) {
            NockerlSubagentCall("coder-small") { content() }
        }
    }

    @Test
    fun `a long prompt, result or error shows two lines, and all of it after a tap`() {
        val long = "$LONG $LONG"
        val cards =
            mapOf<String, @Composable () -> Unit>(
                "prompt" to { NockerlSubagentCard(TITLE, prompt = long) },
                "result" to { NockerlSubagentCard(TITLE, result = long) },
                "error" to { NockerlSubagentCard(TITLE, error = long) },
            )
        for ((what, card) in cards) {
            aloneAndInAGroup(card, isAlsoInAGroup = what != "prompt") {
                assertEquals(2, onNodeWithText(long).fetchSemanticsNode().lines.lineCount)
                assertEquals(listOf("Show the whole $what: $TITLE"), buttons())
                button("Show the whole $what").performClick()
                waitForIdle()
                val all = onNodeWithText(long).fetchSemanticsNode().lines
                assertTrue("${all.lineCount}", all.lineCount > 2 && !all.hasVisualOverflow)
                assertEquals(listOf("Show less: $TITLE"), buttons())
            }
        }
    }

    @Test
    fun `what an app draws by itself stands there as soon as nothing is cut off`() {
        turnScreenReaderOn()
        val own: @Composable () -> Unit = {
            Text("a list")
            Text("a table")
            Text("and code")
        }
        val drawn = listOf("a list", "a table", "and code")
        val (more, less) = "Show the whole result: $TITLE" to "Show less: $TITLE"
        val sentence = "$TITLE, Unknown"
        val short = listOf(null, "It is short.", "It is a little longer, but there is room for it.")
        for ((text, atFirst) in short.map { it to drawn } + ("$LONG $LONG" to null)) {
            showInChat(content = {
                NockerlSubagentGroup("G") { NockerlSubagentCard(TITLE, result = text, resultContent = own) }
            }) {
                val expected = atFirst ?: listOf("$text", more)
                assertEquals(listOf("G", sentence) + expected, readingOrder())
                if (atFirst != null) return@showInChat
                button(more).performClick()
                waitForIdle()
                assertEquals(listOf("G", sentence) + drawn + less, readingOrder())
            }
        }
    }

    @Test
    fun `a model call opens when there is more about it, and an app can keep track of it`() {
        showInChat(content = { NockerlSubagentCall("coder-small", expanded = true) }) {
            assertEquals("nothing to open", emptyList<String>(), buttons())
        }
        showInChat(content = {
            Column {
                NockerlSubagentCall("one") { Text("inside") }
                NockerlSubagentCall("two", defaultExpanded = true) { Text("from the beginning") }
            }
        }) {
            assertEquals(listOf(0, 1), listOf(count("inside"), count("from the beginning")))
            // The whole upper part is the button, up to the edges of the card.
            val card = button("one").fetchSemanticsNode().place
            assertEquals(listOf(411f, 48f), listOf(card.width, card.height))
            button("one").performTouchInput { click(bottomRight - Offset(14f, 2f)) }
            waitForIdle()
            assertEquals(listOf("Expanded", 1), listOf(button("one").state(), count("inside")))
        }
        var expanded by mutableStateOf(false)
        val changes = mutableListOf<Boolean>()
        showInChat(content = {
            NockerlSubagentCall("one", expanded = expanded, onExpandedChange = { changes += it }) { Text("inside") }
        }) {
            button("one").performClick()
            waitForIdle()
            assertEquals("the app has not changed it yet", listOf(listOf(true), 0), listOf(changes, count("inside")))
            expanded = true
            waitForIdle()
            assertEquals(1, count("inside"))
        }
    }

    @Test
    fun `a screen reader hears one sentence about each, and then everything from the top to the bottom`() {
        turnScreenReaderOn()
        val card: @Composable () -> Unit = {
            NockerlSubagentCard(
                title = TITLE,
                type = "Explore",
                model = "haiku",
                place = "local",
                id = "b41c7d20",
                status = NockerlSubagentStatus.RUNNING,
                time = "1m 12s",
                tokens = "8.4k tok",
                prompt = "Only the unit tests.",
                result = "All pass.",
                error = "No answer",
                trimmed = "Output trimmed",
                stepsFact = "2 tool calls",
                onStop = {},
                latest = { NockerlSubagentStep(TOOL, name = "bash", line = "bun test") },
                steps = {},
                calls = {},
            )
        }
        val ending = "8.4k tok, Running, 1 minute 12 seconds"
        val rows = listOf("Steps, 2 tool calls", "Model calls")
        val alone =
            listOf("$TITLE, Explore, haiku, local, Subagent b41c7d20, $ending", "Stop $TITLE") +
                listOf("Prompt", "Only the unit tests.", "bash, bun test, Done") + rows +
                listOf("Result", "All pass.", "Output trimmed", "Error", "No answer")
        val inGroup =
            listOf("Spawning 1 subagent, interactive, 42 seconds") +
                listOf("$TITLE, Explore, haiku, local, $ending", "Stop $TITLE") +
                listOf("All pass.", "No answer", "Output trimmed", "bash, bun test, Done") + rows
        showInChat(content = card) {
            assertEquals(alone, readingOrder())
            button("Stop $TITLE").performClick()
            waitForIdle()
            assertEquals(alone.flatMapIndexed { at, words -> if (at == 1) QUESTION else listOf(words) }, readingOrder())
        }
        showInChat(content = {
            NockerlSubagentGroup("Spawning 1 subagent", label = "interactive", facts = "42s") { card() }
        }) { assertEquals(inGroup, readingOrder()) }
        showInChat(content = { NockerlSubagentGroup("Spawning 1 subagent") }) {
            assertEquals(listOf("Spawning 1 subagent", "Waiting for the first sign of life"), readingOrder())
        }
        showInChat(content = {
            NockerlSubagentTool("grep", SearchIcon, input = "{}", status = NockerlToolStatus.FAILED)
            NockerlSubagentTool("read", FileIcon, status = NockerlToolStatus.DONE, note = "no result recorded")
        }) {
            val tools = listOf("grep, Failed", "Input", "Copy code", "{}", "read, no result recorded")
            assertEquals(tools, readingOrder())
        }
        showInChat(content = {
            NockerlSubagentCall(
                name = "coder-small",
                line = "local · iteration 2",
                status = NockerlToolStatus.FAILED,
                statusText = "Error",
                at = "2:03:00 PM",
                facts = "12.3s",
                error = "No answer",
            )
        }) {
            val call = "coder-small, local · iteration 2, 2:03:00 PM, Error, 12.3 seconds, No answer"
            assertEquals(listOf(call), readingOrder())
        }
    }

    @Test
    fun `that something went wrong is read out once, and when somebody has stopped it, nothing is`() {
        val broken = setOf("FAILED", "RATE_LIMITED", "TIMED_OUT", "DEPTH_GATE", "INVALID_SPEC")
        var status by mutableStateOf(NockerlSubagentStatus.FAILED)
        var time by mutableStateOf("1s")
        aloneAndInAGroup({ NockerlSubagentCard(TITLE, status = status, time = time) }) {
            fun isReadOut(): Boolean {
                waitForIdle()
                val card = onNode(hasContentDescription(TITLE, substring = true)).fetchSemanticsNode()
                return card.config.getOrNull(SemanticsProperties.LiveRegion) != null
            }
            assertEquals("it was like this before", false, isReadOut())
            for (next in NockerlSubagentStatus.entries) {
                status = NockerlSubagentStatus.RUNNING
                assertEquals(false, isReadOut())
                status = next
                assertEquals("$next", next.name in broken, isReadOut())
                time += "0"
                assertEquals("$next, a second later", false, isReadOut())
            }
            status = NockerlSubagentStatus.FAILED
            waitForIdle()
        }
    }

    /** Shows a card alone and in a group, and does the same with both. */
    private fun aloneAndInAGroup(
        card: @Composable () -> Unit,
        isAlsoInAGroup: Boolean = true,
        then: ComposeUiTest.() -> Unit,
    ) {
        showInChat(content = card) { then() }
        if (isAlsoInAGroup) showInChat(content = { NockerlSubagentGroup("Group") { card() } }) { then() }
    }

    private fun ComposeUiTest.button(words: String): SemanticsNodeInteraction =
        onNode(IS_BUTTON and (hasContentDescription(words, substring = true) or hasText(words, substring = true)))

    private fun ComposeUiTest.buttons(): List<String> =
        onAllNodes(IS_BUTTON).fetchSemanticsNodes().filter { it.layoutInfo.isPlaced }.map { it.words() }

    /** Both are said in one sentence that begins with what kind of step it is, or with the tool. */
    private fun ComposeUiTest.steps(): List<SemanticsNode> {
        val (thought, tool) = listOf("Thought", "bash").map { hasContentDescription(it, substring = true) }
        return onAllNodes(thought or tool).fetchSemanticsNodes().sortedBy { it.place.top }
    }

    private fun SemanticsNode.words(): String =
        config.getOrNull(SemanticsProperties.ContentDescription)?.joinToString()
            ?: config.getOrNull(SemanticsProperties.Text).orEmpty().joinToString()

    private fun SemanticsNodeInteraction.state(): String? =
        fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)

    private fun ComposeUiTest.count(words: String): Int = onAllNodes(hasText(words)).fetchSemanticsNodes().size

    private companion object {
        const val TITLE = "Write the tests"
        const val LINES = "cd site\nbun run build"
        val QUESTION = listOf("Stop $TITLE?", "Yes", "No")
        const val LONG =
            "The theme already has a safe way to write, so I can use the same one here, and nothing else has to " +
                "change for it."
        val IS_BUTTON = SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Button)
    }
}
