package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.components.NockerlToolSecondLine
import com.dizyx.nockerl.design.components.NockerlToolStatus
import com.dizyx.nockerl.design.components.NockerlToolStatus.DONE
import com.dizyx.nockerl.design.components.NockerlToolStatus.RUNNING
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** Opening and closing the card for a tool, and what a screen reader says about it. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class ToolCardUseTest {
    @Before
    fun host() = declareHostActivity()

    @Test
    fun `whatever has no room opens in full, in every status, and with more room there is nothing to open`() {
        val command = "rm -r build/output"
        for (status in NockerlToolStatus.entries) {
            var wide by mutableStateOf(false)
            showInChat(content = {
                Box(Modifier.width(if (wide) 411.dp else 200.dp)) {
                    NockerlToolCard("Bash", TerminalIcon, line = command, status = status)
                }
            }) {
                assertEquals("$status", listOf(true, 0), listOf(row().hasButton(), count(command)))
                row().performClick()
                waitForIdle()
                assertEquals("$status, open", listOf("Expanded", 1), listOf(row().state(), count(command)))
                wide = true
                waitForIdle()
                assertEquals("$status, with more room", listOf(false, 0), listOf(row().hasButton(), count(command)))
                wide = false
                waitForIdle()
                assertEquals("$status, with less room again", "Expanded", row().state())
            }
        }
    }

    @Test
    fun `when it opens and closes, its row stays below the finger, in every kind of list`() {
        val screen = Modifier.height(891.dp)
        val lists: Map<String, @Composable (LazyListState, ScrollState, @Composable () -> Unit) -> Unit> =
            mapOf(
                "a list" to { list, _, card -> LazyColumn(screen, list) { around(card) } },
                "a chat" to { list, _, card -> LazyColumn(screen, list, reverseLayout = true) { around(card) } },
                "a page" to { _, page, card ->
                    Column(screen.verticalScroll(page)) {
                        repeat(20) { Text("before $it", Modifier.height(100.dp)) }
                        card()
                        repeat(20) { Text("after $it", Modifier.height(100.dp)) }
                    }
                },
            )
        for ((name, show) in lists) {
            for (high in listOf(300, 3_000)) {
                val (list, page) = LazyListState() to ScrollState(0)
                showInChat(content = {
                    show(list, page) {
                        NockerlMessage(from = AGENT) {
                            NockerlToolCard("Bash", TerminalIcon, status = DONE) { Box(Modifier.height(high.dp)) }
                        }
                    }
                }) {
                    runOnIdle {
                        runBlocking { if (name == "a page") page.scrollTo(1_700) else list.scrollToItem(20, -300) }
                    }
                    mainClock.autoAdvance = false
                    for (round in listOf("opens", "closes", "opens again", "closes again")) {
                        val before = row().fetchSemanticsNode().place.top
                        row().performTouchInput {
                            down(center)
                            up()
                        }
                        val places = mutableListOf<Float>()
                        repeat(30) {
                            mainClock.advanceTimeByFrame()
                            waitForIdle()
                            val now = onAllNodes(hasContentDescription("Bash", substring = true)).fetchSemanticsNodes()
                            places += now.firstOrNull()?.place?.top ?: -9999f
                        }
                        val farthest = places.maxOf { abs(it - before) }
                        assertTrue("$name, $high, $round: $before, then $places", farthest <= 1f)
                    }
                }
            }
        }
    }

    @Test
    fun `without anything to open, there is no arrow and a tap does nothing`() {
        val cards: List<@Composable (NockerlToolStatus) -> Unit> =
            listOf(
                { NockerlToolCard("Bash", TerminalIcon, line = "bun test", status = it) },
                { NockerlToolCard("Bash", TerminalIcon, line = "bun test", fullText = "bun test", status = it) },
                { NockerlToolCard("Bash", TerminalIcon, line = "bun test\n", fullText = " ", status = it) },
                { NockerlToolCard("Bash", TerminalIcon, line = "\n bun test", expanded = true, status = it) },
            )
        for (card in cards) {
            for (status in NockerlToolStatus.entries) {
                showInChat(content = { card(status) }) {
                    assertEquals(listOf(false, null), listOf(row().hasButton(), row().state()))
                    assertEquals("only the row", 48f, row().fetchSemanticsNode().place.height)
                    val arrow = Rect(383f, 16f, 399f, 32f)
                    assertEquals("nothing where the arrow would be", 1, screenshot().colors(arrow).toSet().size)
                }
            }
        }
    }

    @Test
    fun `what is inside only exists while the card is open`() {
        var isThere = 0
        showInChat(content = {
            NockerlToolCard("Bash", TerminalIcon, status = DONE) {
                DisposableEffect(Unit) {
                    isThere++
                    onDispose { isThere-- }
                }
                Text("the output")
            }
        }) {
            assertEquals(listOf(0, "Collapsed"), listOf(isThere, row().state()))
            row().performClick()
            waitForIdle()
            assertEquals(listOf(1, "Expanded"), listOf(isThere, row().state()))
            row().performClick()
            waitForIdle()
            assertEquals(listOf(0, "Collapsed"), listOf(isThere, row().state()))
        }
    }

    @Test
    fun `an app can keep track of it by itself`() {
        var expanded by mutableStateOf(false)
        val changes = mutableListOf<Boolean>()
        showInChat(content = {
            Card(expanded = expanded, onExpandedChange = { changes += it }) { Text("output") }
        }) {
            row().performClick()
            waitForIdle()
            assertEquals("the app has not changed it yet", listOf(true, 0), changes + count("output"))
            expanded = true
            waitForIdle()
            assertEquals(1, count("output"))
            row().performClick()
            waitForIdle()
            assertEquals(listOf(true, false), changes)
        }
        showInChat(content = {
            NockerlToolCard("Bash", TerminalIcon, defaultExpanded = true) { Text("output") }
        }) {
            assertEquals("open from the beginning", 1, count("output"))
        }
    }

    @Test
    fun `everything that the row does not show stands inside, in this order`() {
        val command = "cd site\nbun run build"
        val cards: List<Pair<List<String>, @Composable () -> Unit>> =
            listOf(
                listOf("Bash", command) to { Card(line = command) },
                listOf("Command", command) to { Card(line = "cd site && bun run build", fullText = command) },
                listOf("File", command) to { Card(line = "a", fullText = command, fullTextLabel = "File") },
                listOf("mcp__$LONG", "rm") to { Card(name = "mcp__$LONG", line = "rm") },
                listOf("mcp__$LONG", "Command", command) to
                    { Card(name = "mcp__$LONG", line = "a", fullText = command) },
                listOf(LONG) to { Card(labels = listOf("one", LONG)) },
                listOf(LONG) to { Card(second = NockerlToolSecondLine(LONG)) },
                listOf(command) to { Card(second = NockerlToolSecondLine(command, mono = true)) },
                listOf(LONG, LONG, "content") to {
                    Card(labels = listOf(LONG), second = NockerlToolSecondLine(LONG)) { Text("content") }
                },
            )
        for ((inside, card) in cards) {
            showInChat(content = card) {
                val open = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Text)).fetchSemanticsNodes()
                val shown = open.sortedBy { it.place.top }.map { it.config[SemanticsProperties.Text].joinToString() }
                assertEquals(inside, shown)
            }
        }
    }

    @Test
    fun `a link in the row opens, and the rest of the row opens the card`() {
        val opened = mutableListOf<String>()
        val urls =
            object : UriHandler {
                override fun openUri(uri: String) {
                    opened += uri
                }
            }
        val link = NockerlToolSecondLine("nockerl.ai/docs", url = "https://nockerl.ai/docs")
        showInChat(content = {
            CompositionLocalProvider(LocalUriHandler provides urls) {
                NockerlToolCard("Fetch", GlobeIcon, secondLine = link, status = DONE) { Text("the page") }
            }
        }) {
            onNode(hasText("nockerl.ai/docs")).performTouchInput { click() }
            waitForIdle()
            assertEquals(listOf(listOf("https://nockerl.ai/docs"), 0), listOf(opened, count("the page")))
            onNode(hasContentDescription("Fetch, Done")).performTouchInput { click(Offset(250f, 24f)) }
            waitForIdle()
            assertEquals(listOf(1, 1), listOf(opened.size, count("the page")))
        }
    }

    @Test
    fun `a screen reader hears the row as one sentence, then the link, then what is inside`() {
        turnScreenReaderOn()
        val link = NockerlToolSecondLine("nockerl.ai/docs", url = "https://nockerl.ai/docs")
        val cards: List<Pair<List<String>, @Composable () -> Unit>> =
            listOf(
                listOf("Bash, ./gradlew test, Running, 6 seconds") to
                    { Card(line = "./gradlew test", status = RUNNING, time = "6s", expanded = false) { Text("a") } },
                listOf("Bash, in 10 min, once, to look again, Done, 1 minute 5 seconds", "Text", "output") to {
                    Card(
                        labels = listOf("in 10 min", "once"),
                        second = NockerlToolSecondLine("to look again"),
                        status = DONE,
                        time = "1m 5s",
                    ) { Column { listOf("Text", "output").forEach { Text(it) } } }
                },
                listOf("Bash, cd site …, Result not known", "Bash", "Copy code", "cd site\nls") to
                    { Card(line = "cd site\nls") },
                listOf("Bash, Stopped by the server", "nockerl.ai/docs") to
                    { Card(second = link, status = NockerlToolStatus.STOPPED, statusText = "Stopped by the server") },
            )
        for ((words, card) in cards) showInChat(content = card) { assertEquals(words, readingOrder()) }
    }

    @Test
    fun `a change to something that needs attention is read out once`() {
        var status by mutableStateOf(NockerlToolStatus.NEEDS_ANSWER)
        var time by mutableStateOf("1s")
        showInChat(content = { NockerlToolCard("Bash", TerminalIcon, status = status, time = time) }) {
            fun isReadOut(): Boolean {
                waitForIdle()
                return row().fetchSemanticsNode().config.getOrNull(SemanticsProperties.LiveRegion) != null
            }
            assertEquals("it was like this before", false, isReadOut())
            for (next in NockerlToolStatus.entries) {
                status = RUNNING
                assertEquals(false, isReadOut())
                status = next
                val isWorthIt = next == NockerlToolStatus.FAILED || next == NockerlToolStatus.NEEDS_ANSWER
                assertEquals("$next", isWorthIt, isReadOut())
                time += "0"
                assertEquals("$next, a second later", false, isReadOut())
            }
        }
    }

    @Test
    fun `the keyboard opens the card, and reaches the link by itself`() {
        lateinit var input: InputModeManager
        val opened = mutableListOf<String>()
        val urls =
            object : UriHandler {
                override fun openUri(uri: String) {
                    opened += uri
                }
            }
        showInChat(content = {
            input = LocalInputModeManager.current
            CompositionLocalProvider(LocalUriHandler provides urls) {
                NockerlToolCard("Bash", TerminalIcon, secondLine = NockerlToolSecondLine("docs", url = "https://a")) {
                    Text("output")
                }
            }
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            row().requestFocus()
            row().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(1, count("output"))
            row().performKeyInput {
                pressKey(Key.Tab)
                pressKey(Key.Enter)
            }
            waitForIdle()
            assertEquals(listOf(listOf("https://a"), 1), listOf(opened, count("output")))
        }
    }

    @Test
    fun `an open card has the same height again when it comes back onto the screen`() {
        val list = LazyListState()
        val heights = mutableListOf<Int>()
        showInChat(content = {
            LazyColumn(Modifier.height(891.dp), list) {
                // It is one line, so only the row itself can find out that it has no room.
                around { Card(Modifier.onSizeChanged { heights += it.height }, line = LONG, expanded = null) }
            }
        }) {
            fun goTo(item: Int) {
                runOnIdle { runBlocking { list.scrollToItem(item) } }
                waitForIdle()
            }
            goTo(20)
            row().performClick()
            waitForIdle()
            val high = heights.last()
            assertTrue("$high", high > 100)
            goTo(0)
            row().assertDoesNotExist()
            heights.clear()
            goTo(20)
            assertEquals("from its first picture on", listOf(high), heights)
        }
    }

    /** It is open, unless the test says something else. */
    @Composable
    private fun Card(
        modifier: Modifier = Modifier,
        name: String = "Bash",
        line: String? = null,
        labels: List<String> = emptyList(),
        second: NockerlToolSecondLine? = null,
        status: NockerlToolStatus = NockerlToolStatus.UNKNOWN,
        statusText: String? = null,
        time: String? = null,
        fullText: String? = null,
        fullTextLabel: String? = null,
        expanded: Boolean? = true,
        onExpandedChange: ((Boolean) -> Unit)? = null,
        content: (@Composable ColumnScope.() -> Unit)? = null,
    ) = NockerlToolCard(
        name = name,
        icon = TerminalIcon,
        modifier = modifier,
        line = line,
        labels = labels,
        secondLine = second,
        status = status,
        statusText = statusText,
        time = time,
        fullText = fullText,
        fullTextLabel = fullTextLabel,
        expanded = expanded,
        onExpandedChange = onExpandedChange,
        content = content,
    )

    private fun LazyListScope.around(card: @Composable () -> Unit) {
        items(20) { Text("before $it", Modifier.height(100.dp)) }
        item { card() }
        items(20) { Text("after $it", Modifier.height(100.dp)) }
    }

    private fun ComposeUiTest.row() = onNode(hasContentDescription("Bash", substring = true))

    private fun SemanticsNodeInteraction.hasButton(): Boolean =
        fetchSemanticsNode().config.getOrNull(SemanticsProperties.Role) != null

    private fun SemanticsNodeInteraction.state(): String? =
        fetchSemanticsNode().config.getOrNull(SemanticsProperties.StateDescription)

    private fun ComposeUiTest.count(words: String): Int = onAllNodes(hasText(words)).fetchSemanticsNodes().size

    private companion object {
        const val LONG = "a very long name for a file that no phone in the world has enough room for in one line"
    }
}
