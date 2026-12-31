package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.dragAndDrop
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performMouseInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.test.withKeyDown
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlDiffKind.ADDED
import com.dizyx.nockerl.design.components.NockerlDiffKind.REMOVED
import com.dizyx.nockerl.design.components.NockerlDiffKind.SAME
import com.dizyx.nockerl.design.components.NockerlDiffLine
import com.dizyx.nockerl.design.components.NockerlDiffView.SPLIT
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

/** What a diff says, copies and opens. How it compares is in the tests of the components. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class DiffUseTest {
    private val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)

    @Before
    fun host() = declareHostActivity()

    @Test
    @Config(qualifiers = "w800dp-h891dp-mdpi")
    fun `a screen reader hears how much has changed, and which lines are new and old`() {
        turnScreenReaderOn()
        val lines = lines(12)
        val diffs: List<Pair<List<String>, @Composable () -> Unit>> =
            listOf(
                listOf("src/net/wait.ts", "Copy the path", "typescript", "new file", "3 new lines, 1 old line") +
                    listOf("Copy code", "From line 1", "a\nOld: b\nNew: c\nNew: an empty line\nNew: d") to {
                        val (before, after) = "a\nb" to "a\nc\n\nd"
                        NockerlDiff(before, after, path = "src/net/wait.ts", language = "TypeScript", isNew = true)
                    },
                listOf("1 new line, 1 old line", "Copy code", "Old: a\nNew: b") to
                    { NockerlDiff("a", "b", size = SLIM) },
                // An unchanged line stands in both halves, and is said once.
                listOf("1 new line, 1 old line", "Copy code", "Before", "After", "a\nOld: b", "New: c") to
                    { NockerlDiff("a\nb", "a\nc", view = SPLIT) },
                listOf("1 new line, 0 old lines", "Copy code", "From line 1", "Expand 9 unchanged lines") +
                    "line 10\nline 11\nline 12\nNew: 13" to { NockerlDiff(lines, "$lines\n13") },
            )
        for ((words, diff) in diffs) showInChat(content = diff) { assertEquals(words, readingOrder()) }
    }

    @Test
    fun `folded lines open with a tap, each fold by itself, and stay open`() {
        val list = LazyListState()
        showInChat(content = {
            LazyColumn(Modifier.height(891.dp), list) { around { NockerlDiff(lines(30), changed(15)) } }
        }) {
            fun goTo(item: Int) {
                runOnIdle { runBlocking { list.scrollToItem(item) } }
                waitForIdle()
            }
            goTo(20)
            assertEquals(listOf("Expand 11 unchanged lines", "Expand 12 unchanged lines"), folds())
            fold(12).performClick()
            waitForIdle()
            assertEquals(listOf("Expand 11 unchanged lines"), folds())
            onNode(hasText("line 30", substring = true)).assertExists()
            onNode(hasText("line 1\n", substring = true)).assertDoesNotExist()
            goTo(0)
            assertEquals(emptyList<String>(), folds())
            goTo(20)
            assertEquals("it is still open", listOf("Expand 11 unchanged lines"), folds())
        }
    }

    @Test
    fun `when folded lines open, everything above them stays where it is, in every kind of list`() {
        val copy = hasContentDescription("Copy code")
        for ((count, words) in listOf(30 to "Expand 11 unchanged lines", 3_000 to "Expand 1,496 unchanged lines")) {
            staysBelowTheFinger(hasText(words), listOf("opens"), what = copy) {
                NockerlMessage(from = AGENT) {
                    NockerlDiff(lines(count), changed(count / 2, of = count), path = "a.txt", size = SLIM)
                }
            }
        }
    }

    @Test
    fun `with a keyboard, a fold opens, and the next stop is what comes behind it`() {
        lateinit var input: InputModeManager
        showInChat(content = {
            input = LocalInputModeManager.current
            NockerlDiff(lines(30), changed(15), size = SLIM)
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            fold(11).requestFocus()
            fold(11).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals(listOf("Expand 12 unchanged lines"), folds())
            fold(12).assertIsFocused()
        }
    }

    @Test
    fun `it copies the new text, also from lines that somebody else has compared`() {
        val lines = listOf(NockerlDiffLine(SAME, "a"), NockerlDiffLine(REMOVED, "b"), NockerlDiffLine(ADDED, "c"))
        val diffs: Map<String, @Composable () -> Unit> =
            mapOf(
                "a\r\nc\n" to { NockerlDiff("a\nb\n", "a\r\nc\n") },
                "a\nc" to { NockerlDiff(lines) },
                "git apply" to { NockerlDiff("a", "b", copyText = "git apply") },
            )
        for ((text, diff) in diffs) {
            showInChat(content = diff) {
                onNodeWithContentDescription("Copy code").performClick()
                waitForIdle()
                assertEquals(text, "${clipboard.primaryClip?.getItemAt(0)?.text}")
            }
        }
    }

    @Test
    fun `what somebody selects is only the code`() {
        val (before, after) = listOf(1, 2, 3, 4, 5, 6, 7, 8) to listOf("new", 2, 3, 4, 5, 6, 7, "end")
        showInChat(content = {
            SelectionContainer(Modifier.testTag(BOX)) {
                NockerlDiff(before.joinToString("\n"), after.joinToString("\n"), collapseContext = 1)
            }
        }) {
            clipboard.clearPrimaryClip()
            // From the first letter, over a band with its words and over the numbers behind it, to the last line.
            assertEquals(listOf("Expand 4 unchanged lines"), folds())
            onNodeWithTag(BOX).performMouseInput { dragAndDrop(Offset(76f, 70f), Offset(400f, 205f)) }
            waitForIdle()
            onNodeWithTag(BOX).performKeyInput { withKeyDown(Key.CtrlLeft) { pressKey(Key.C) } }
            waitForIdle()
            assertEquals("1\nnew\n2\n7\n8\nend", "${clipboard.primaryClip?.getItemAt(0)?.text}")
        }
    }

    @Test
    fun `a long one shows its first lines, and all of them after a tap`() {
        val changes = mutableListOf<Boolean>()
        var expanded by mutableStateOf<Boolean?>(null)
        showInChat(content = {
            NockerlDiff("", lines(12), maxLines = 5, expanded = expanded, onExpandedChange = { changes += it })
        }) {
            assertEquals(5, newLines())
            button("Show all 12 lines").performClick()
            waitForIdle()
            assertEquals(12, newLines())
            button("Show less").performClick()
            waitForIdle()
            assertEquals(listOf(5, listOf(true, false)), listOf(newLines(), changes))
            expanded = true
            waitForIdle()
            assertEquals("the app has opened it", 12, newLines())
        }
        val word = "word ".repeat(100)
        val others: Map<List<String>, @Composable () -> Unit> =
            mapOf(
                emptyList<String>() to { NockerlDiff("", lines(12), maxLines = 12) },
                // It is only one line, so there is nothing to count.
                listOf("Show all") to { NockerlDiff("", word, maxLines = 3, wrap = true) },
                // Lines that are folded up need no room, and a band below the last line would say nothing.
                listOf("Expand 11 unchanged lines", "Show all 8 lines") to
                    { NockerlDiff(lines(30), changed(15), maxLines = 7) },
                listOf("Expand 11 unchanged lines", "Expand 12 unchanged lines") to
                    { NockerlDiff(lines(30), changed(15), maxLines = 8) },
            )
        for ((buttons, diff) in others) showInChat(content = diff) { assertEquals(buttons, buttons()) }
    }

    @Test
    fun `it says when it did not compare, and when only the ends of the lines are different`() {
        turnScreenReaderOn()
        val diffs: Map<List<String>, @Composable () -> Unit> =
            mapOf(
                listOf("0 new lines, 0 old lines", "Copy code", "Only the line breaks are different.", "a\nb") to
                    { NockerlDiff("a\r\nb\r\n", "a\nb\n", size = SLIM) },
                listOf("0 new lines, 0 old lines", "Copy code", "a\nb") to { NockerlDiff("a\nb", "a\nb", size = SLIM) },
                listOf("Copy code", "More than 5,000 lines are not compared. This is the new text.", "b") +
                    "Show all 5,001 lines" to { NockerlDiff("a", "b\n".repeat(5_001), maxLines = 1) },
            )
        for ((words, diff) in diffs) showInChat(content = diff) { assertEquals(words, readingOrder()) }
    }

    @Test
    fun `when the code scrolls sideways, everything else stays`() {
        val (before, after) = lines(30, more = "x".repeat(90)) to changed(15, more = "x".repeat(90))
        showInChat(content = {
            NockerlDiff(before, after, Modifier.testTag(BOX), path = "a.txt", collapseContext = Int.MAX_VALUE)
        }) {
            fun code(): List<Rect> = codeNodes().map { it.place }
            val (left, picture) = code().map { it.left } to screenshot()
            assertEquals("the lines are in two parts", 2, left.size)
            onNodeWithTag(BOX).performTouchInput { swipeLeft(startX = 380f, endX = 180f) }
            waitForIdle()
            val moved = code().map { it.left }
            assertTrue("$left, then $moved", moved.first() < left.first() - 100)
            assertEquals("all lines together", 1, moved.toSet().size)
            // The numbers, the signs, and the words of the bands. Behind the bands and the changed lines, too.
            val now = screenshot()
            val height = onNodeWithTag(BOX).fetchSemanticsNode().place.height
            for (area in listOf(Rect(1f, 0f, 67f, height), Rect(1f, 34f, 410f, 34f + 25))) {
                assertEquals("$area", picture.colors(area), now.colors(area))
            }
            for (line in listOf(14, 15)) {
                // Behind the thin line between the numbers.
                val top = 34f + 25 + line * 20
                val edge = Rect(36f, top, 410f, top + 1)
                assertEquals("a line of one color, from one edge to the other", 1, now.colors(edge).toSet().size)
            }
        }
    }

    @Test
    fun `in a card nobody has to scroll sideways`() {
        val long = "curl --silent --show-error https://nockerl.ai/docs --output docs.html --retry 3 --max-time 20"
        val scrolls = SemanticsMatcher.keyIsDefined(SemanticsProperties.HorizontalScrollAxisRange)
        for ((wraps, diff) in listOf<Pair<Boolean, @Composable () -> Unit>>(
            true to { NockerlDiff("", long, size = SLIM) },
            true to { NockerlDiff("", long, wrap = true) },
            false to { NockerlDiff("", long) },
            false to { NockerlDiff("", long, size = SLIM, wrap = false) },
        )) {
            showInChat(content = diff) {
                assertEquals(wraps, onAllNodes(scrolls).fetchSemanticsNodes().isEmpty())
            }
        }
    }

    @Test
    @Config(qualifiers = "w800dp-h891dp-mdpi")
    fun `5,000 lines are there at once, and only the ones near the screen exist`() {
        val lines = List(5_000) { if (it % 9 == 0) "" else "const value$it = compute(${it * 7}, ${it * 31 % 4096});" }
        val texts =
            mapOf(
                "every hundredth line" to lines.mapIndexed { i, line -> if (i % 100 == 0) "$line // new" else line },
                "every line" to lines.map { "$it // new" },
            )
        for ((name, after) in texts) {
            val (old, new) = lines.joinToString("\n") to after.joinToString("\n")
            val list = LazyListState()
            showInChat(content = {
                LazyColumn(Modifier.height(891.dp), list) { around { NockerlDiff(old, new, path = "big.ts") } }
            }) {
                runOnIdle { runBlocking { list.scrollToItem(20) } }
                waitForIdle()
                val all = codeNodes()
                assertTrue("$name: ${all.size} parts", all.size in 2..60)
                // Far down it is the same, and there is no hole.
                runOnIdle { runBlocking { list.scrollToItem(20, 3_000) } }
                waitForIdle()
                val parts = codeNodes().map { it.place }.sortedBy { it.top }
                assertTrue("$name: ${parts.size} parts", parts.first().top <= 0 && parts.last().bottom >= 891)
                for ((one, next) in parts.zipWithNext()) {
                    assertTrue("$name: ${one.bottom}, then ${next.top}", next.top - one.bottom in listOf(0f, 30f))
                }
            }
        }
    }

    private fun lines(
        count: Int,
        more: String = "",
    ): String = (1..count).joinToString("\n") { "line $it$more" }

    private fun changed(
        line: Int,
        of: Int = 30,
        more: String = "",
    ): String = (1..of).joinToString("\n") { if (it == line) "line $it$more, new" else "line $it$more" }

    private fun ComposeUiTest.fold(count: Int) = button("Expand $count unchanged lines")

    private fun ComposeUiTest.button(words: String) = onNode(hasText(words) and hasClickAction())

    private fun ComposeUiTest.folds(): List<String> = buttons().filter { it.startsWith("Expand") }

    /** All buttons with words on them. */
    private fun ComposeUiTest.buttons(): List<String> =
        onAllNodes(hasClickAction())
            .fetchSemanticsNodes()
            .sortedBy { it.place.top }
            .mapNotNull { node ->
                val words = node.config.getOrNull(SemanticsProperties.Text)
                words?.firstOrNull()?.text
            }

    private fun ComposeUiTest.newLines(): Int =
        codeNodes().sumOf { node -> "${node.config[SemanticsProperties.Text]}".split("New: ").size - 1 }

    /** The texts with lines in them. */
    private fun ComposeUiTest.codeNodes() =
        onAllNodes(hasText("line ", substring = true) or hasText("const ", substring = true))
            .fetchSemanticsNodes()
            .filter { it.config.getOrNull(SemanticsProperties.Role) == null }

    private companion object {
        const val BOX = "box"
    }
}
