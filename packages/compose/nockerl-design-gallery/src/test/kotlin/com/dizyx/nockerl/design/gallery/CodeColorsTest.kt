package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasText
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlToolCard
import com.dizyx.nockerl.design.tokens.ThemeMode
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The colors that a code box finds by itself, and when they come. Which word has which color is a test of the reader. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class CodeColorsTest {
    private var code by mutableStateOf("")

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a text gets the colors of the theme, and the reader is there before anybody sees it`() {
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            showInChat(mode, content = { NockerlCodeBlock("val a = 1 // one", language = "Kotlin") }) { colors ->
                val code = colors.code
                assertEquals(listOf("val" to code.keyword, "1" to code.number, "// one" to code.comment), words())
            }
        }
    }

    @Test
    fun `the ending of the file says which language it is, too`() =
        showInChat(content = { NockerlCodeBlock("let a = 1;", filename = "src/a.ts") }) {
            assertEquals(listOf("let", "1"), words().map { it.first })
        }

    @Test
    fun `what somebody does not want, or nobody knows, stays gray`() {
        val gray =
            listOf<@Composable () -> Unit>(
                { NockerlCodeBlock("val a = 1", language = "Kotlin", colors = false) },
                { NockerlCodeBlock("val a = 1", language = "Brainfuck") },
                { NockerlCodeBlock("val a = 1", filename = "Output") },
                { NockerlCodeBlock("val a = 1") },
            )
        for (one in gray) showInChat(content = { one() }) { assertEquals(emptyList<Any>(), words()) }
    }

    @Test
    fun `a command has the same colors in every box, and no box says that it is one`() {
        val command = "cd \"\$APP\"\nrm -r \$OUT"
        val boxes =
            listOf<@Composable () -> Unit>(
                { NockerlCodeBlock(command, filename = "Command") },
                { NockerlCodeBlock(command, language = "command") },
                { NockerlToolCard("Bash", TerminalIcon, line = command, expanded = true) },
            )
        for (box in boxes) {
            showInChat(content = { box() }) { colors ->
                val code = colors.code
                val kinds = listOf(code.keyword, code.function, code.string, code.number, code.type)
                val seen = listOf("cd" to code.function, "\"\$APP\"" to code.string, "rm" to code.function)
                assertEquals(seen, words().filter { it.second in kinds })
                assertEquals(0, onAllNodes(hasText("command"), useUnmergedTree = true).fetchSemanticsNodes().size)
            }
        }
    }

    @Test
    fun `whoever brings colors of his own keeps them`() {
        val own = AnnotatedString("val a = 1", listOf(AnnotatedString.Range(SpanStyle(Color.Magenta), 4, 5)))
        showInChat(content = { NockerlCodeBlock(own, language = "Kotlin") }) {
            assertEquals(listOf("a" to Color.Magenta), words())
        }
    }

    @Test
    fun `a tab does not move the colors behind it`() =
        showInChat(content = { NockerlCodeBlock("\tval a = 1\t// one", language = "Kotlin") }) {
            assertEquals(listOf("val", "1", "// one"), words().map { it.first })
        }

    @Test
    fun `while a code is being written, only finished lines have colors, and they keep them`() {
        code = "val a = 1\nva"
        showInChat(content = { NockerlCodeBlock(code, language = "Kotlin") }) {
            mainClock.autoAdvance = false
            val first = listOf("val", "1")
            assertEquals(first, words().map { it.first })
            for (more in listOf("val b", "val b = 2")) {
                code = "val a = 1\n$more"
                frame()
                assertEquals(more, first, words().map { it.first })
            }
            code = "val a = 1\nval b = 2\nv"
            waitForWords(4)
            assertEquals(first + first.take(1) + "2", words().map { it.first })
            code = "val a = 1\nval b = 2\nval"
            repeat(20) { frame() }
            assertEquals("not yet", 4, words().size)
            mainClock.advanceTimeBy(300)
            waitForWords(5)
        }
    }

    @Test
    fun `another code has the colors of its own at once`() {
        code = "val a = 1"
        showInChat(content = { NockerlCodeBlock(code, language = "Kotlin") }) {
            mainClock.autoAdvance = false
            code = "fun b() = \"text\""
            repeat(2) { frame() }
            assertEquals(listOf("fun", "b", "\"text\""), words().map { it.first })
        }
    }

    @Test
    fun `the end of a long file gets its colors when somebody comes there`() {
        val scroll = ScrollState(0)
        val file = List(5_000) { "val line$it = $it" }.joinToString("\n")
        showInChat(content = {
            Column(Modifier.verticalScroll(scroll)) { NockerlCodeBlock(file, language = "Kotlin") }
        }) {
            assertTrue("the first ones are there", words().any { it.first == "7" })
            runBlocking { scroll.scrollTo(scroll.maxValue) }
            waitUntil(timeoutMillis = 10_000) { words().any { it.first == "4999" } }
        }
    }

    /** The rest is read beside the app, so it takes a moment. */
    private fun ComposeUiTest.waitForWords(count: Int) {
        val end = System.nanoTime() + 5_000_000_000
        while (words().size != count && System.nanoTime() < end) {
            Thread.sleep(10)
            frame()
        }
        assertEquals("${words()}", count, words().size)
    }

    /** Every word that has a color, and which. */
    private fun ComposeUiTest.words(): List<Pair<String, Color>> =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
            .fetchSemanticsNodes()
            .map { it.lines.layoutInput.text }
            .flatMap { text ->
                val colored = text.spanStyles.filter { it.item.color != Color.Unspecified }
                colored.map { text.text.substring(it.start, it.end) to it.item.color }
            }
}
