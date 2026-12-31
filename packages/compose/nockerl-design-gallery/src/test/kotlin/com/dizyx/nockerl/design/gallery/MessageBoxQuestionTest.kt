package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityManager
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipe
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlApprovalActions
import com.dizyx.nockerl.design.components.NockerlApprovalAnswer
import com.dizyx.nockerl.design.components.NockerlChatAction
import com.dizyx.nockerl.design.components.NockerlCodeBlock
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize.SLIM
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlKeyValue
import com.dizyx.nockerl.design.components.NockerlKeyValueItem
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.tokens.ThemeMode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/**
 * A question that opens the message box by itself, a notice on its line, and a round button that does something else.
 * One dp is one pixel.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageBoxQuestionTest {
    private val box = BoxOverChat()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it opens by itself when a question comes, and whoever writes goes on writing`() {
        box.text = "Then update"
        showBox {
            field().performClick()
            box.question = box.asks("one")
            waitForIdle()
            assertEquals("the app hears about it", listOf("opens"), box.said)
            assertEquals(true, isOpen(QuestionTag))
            assertEquals(false, isOpen())
            onNodeWithText("bun run test").assertExists()
            field().assertIsFocused()
            val text =
                field()
                    .fetchSemanticsNode()
                    .config
                    .getOrNull(SemanticsProperties.EditableText)
                    ?.text
            assertEquals("Then update", text)
        }
    }

    @Test
    fun `what it asks hangs at the line and comes up with it`() =
        showBox {
            mainClock.autoAdvance = false
            box.question = box.asks("one")
            val title = hasText("Run this command?")
            val tops =
                List(40) {
                    frame()
                    onAllNodes(title)
                        .fetchSemanticsNodes()
                        .firstOrNull()
                        ?.place
                        ?.top
                }.filterNotNull()
            // At the end it swings, by less than anybody can see.
            assertTrue("always further up: $tops", tops.zipWithNext { one, next -> next - one }.all { it < 0.5f })
            assertTrue("it begins at the message row: $tops", tops.first() > messageRow())
            assertEquals("22 below the line, which goes 142 up", messageRow() - 142 + 22, tops.last(), 1f)
        }

    @Test
    fun `an answer counts after 0,7 seconds, for the next question and for one that is brought back, too`() =
        showBox {
            mainClock.autoAdvance = false
            val brought =
                listOf(
                    "one" to { box.question = box.asks("one", of = 2) },
                    "two" to { box.question = box.asks("two", of = 2) },
                    "two" to {
                        onNode(QuestionTag).performClick()
                        repeat(60) { frame() }
                        onNode(QuestionTag).performClick()
                    },
                )
            for ((id, bring) in brought) {
                bring()
                box.said.clear()
                repeat(30) { frame() }
                onNodeWithText("Allow").performTouchInput { click() }
                onNodeWithText("Deny").performTouchInput { click() }
                repeat(5) { frame() }
                assertEquals("$id, after half a second", emptyList<String>(), box.said - "opens")
                repeat(15) { frame() }
                onNodeWithText("Allow").performTouchInput { click() }
                frame()
                assertEquals("$id, after 0.8 seconds", listOf("allow $id"), box.said - "opens")
            }
        }

    @Test
    fun `whoever is in the box with the keyboard is at its tag when it closes, and in the field after the answer`() {
        lateinit var input: InputModeManager
        box.question = box.asks("one")
        showInChat(content = {
            input = LocalInputModeManager.current
            box.Chat()
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            mainClock.autoAdvance = false
            box.question = box.asks("another one")
            repeat(5) { frame() }
            onNodeWithText("Allow").requestFocus()
            for (key in listOf(Key.Enter, Key.Spacebar)) onNodeWithText("Allow").performKeyInput { pressKey(key) }
            assertEquals("a key does nothing at first either", listOf("opens"), box.said)
            mainClock.autoAdvance = true
            onNodeWithText("Allow").performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            onNode(QuestionTag).assertIsFocused()
            onNode(QuestionTag).performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            onNodeWithText("Allow").requestFocus()
            box.question = null
            waitForIdle()
            field().assertIsFocused()

            // The same in the list, also when only one of the jobs ends.
            runningTag().requestFocus()
            runningTag().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            for (goes in listOf({ box.now(box.tests, box.timer) }, { runningTag().performClick() })) {
                val stops = onAllNodes(hasContentDescription("Stop", substring = true) and !StopTag)
                stops[stops.fetchSemanticsNodes().lastIndex].requestFocus()
                goes()
                waitForIdle()
                runningTag().assertIsFocused()
            }
            box.running = null
            waitForIdle()
            field().assertIsFocused()
        }
    }

    @Test
    fun `whoever puts it away has not answered it, and a tap brings it back`() {
        lateinit var input: InputModeManager
        box.question = box.asks("one")
        showInChat(content = {
            input = LocalInputModeManager.current
            box.Chat()
        }) {
            assertEquals("a question that waits already opens it, too", true, isOpen(QuestionTag))
            onNode(QuestionTag).performClick()
            waitForIdle()
            assertEquals(false, isOpen(QuestionTag))
            assertEquals(0, onAllNodes(hasText("Allow")).fetchSemanticsNodes().size)
            onNode(QuestionTag).performClick()
            waitForIdle()
            assertEquals(true, isOpen(QuestionTag))
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            onNode(QuestionTag).requestFocus()
            onNode(QuestionTag).performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals("Escape puts it away, too", false, isOpen(QuestionTag))
            assertEquals(listOf("opens", "closes", "opens", "closes"), box.said)
        }
    }

    @Test
    fun `it opens again when one more comes, and the others stay put away when one is answered somewhere else`() {
        box.question = box.asks("one", of = 3)
        showBox {
            fun next(
                id: String,
                of: Int,
            ): Boolean {
                if (isOpen(QuestionTag)) onNode(QuestionTag).performClick()
                waitForIdle()
                box.question = box.asks(id, of)
                waitForIdle()
                return isOpen(QuestionTag)
            }
            assertEquals("one of three was answered on another screen", false, next("two", of = 2))
            assertEquals("the same question with other words", false, next("two", of = 2))
            assertEquals("one more", true, next("two", of = 3))
            assertEquals("one was answered, and one more came in the same moment", true, next("three", of = 3))
            box.question = null
            waitForIdle()
            box.question = box.asks("four", of = 1)
            waitForIdle()
            assertEquals("the first one after all were answered", true, isOpen(QuestionTag))
        }
    }

    @Test
    fun `a question takes the place of the list, and a tap changes over, without a jump`() {
        val list = mutableListOf<Boolean>()
        box.running = box.running!!.copy(onExpandedChange = { list += it })
        showBox {
            runningTag().performClick()
            waitForIdle()
            val before = heightOf()
            box.question = box.asks("one")
            mainClock.autoAdvance = false
            val title = hasText("Run this command?")
            val below = mutableListOf<Float>()
            val heights =
                List(50) {
                    val height = frame().heightOf()
                    val seen = onAllNodes(title).fetchSemanticsNodes().firstOrNull()
                    if (seen != null) below += seen.place.top - (messageRow() - height)
                    height
                }
            assertTrue("the title keeps its distance from the edge: $below", below.max() - below.min() < 2)
            assertEquals("the app hears that the list has closed", listOf(true, false), list)
            assertEquals(listOf(false, true), listOf(isOpen(), isOpen(QuestionTag)))
            val steps = (listOf(before) + heights).zipWithNext { one, other -> other - one }
            assertTrue("no step is larger than 8: $steps", steps.all { it in -8f..8f })
            assertEquals("the rows are gone", emptyList<String>(), jobs().filter { "tests" in it })
            mainClock.autoAdvance = true
            runningTag().performClick()
            waitForIdle()
            assertEquals("back to the list", listOf(true, false), listOf(isOpen(), isOpen(QuestionTag)))
            assertEquals(before, heightOf(), 1f)
            assertEquals(listOf("opens", "closes"), box.said)
        }
    }

    @Test
    fun `the peak goes over from one tag to the other, also while the box still opens`() {
        box.question = box.asks("one").copy(expanded = false, onExpandedChange = null)
        showBox {
            fun heights() = listOf(QuestionTag, RunningTag).map { pill(it).center.y }
            mainClock.autoAdvance = false
            runningTag().performClick()
            val seen = mutableListOf(heights())
            repeat(6) { seen += frame().run { heights() } }
            box.question = box.question!!.copy(expanded = true)
            repeat(60) { seen += frame().run { heights() } }
            assertEquals("it is open for the question", listOf(false, true), listOf(isOpen(), isOpen(QuestionTag)))
            // The line rises by 18 at most from one picture to the next. With a jump it is more than 30.
            val steps = seen.zipWithNext { one, other -> one.zip(other) { a, b -> abs(b - a) } }
            assertTrue("$steps", steps.flatten().all { it < 24 })
        }
    }

    @Test
    fun `a tag that grows makes the next one go aside, and lies neither over it nor below it`() {
        /** Shows how the question comes, and asks something about each picture of it. */
        fun <T> comes(ask: ComposeUiTest.() -> T): List<T> {
            val seen = mutableListOf<T>()
            box.question = null
            showInChat(content = { box.Chat() }) {
                mainClock.autoAdvance = false
                box.question = box.asks("one").copy(expanded = false)
                repeat(30) { seen += frame().run { ask() } }
            }
            return seen
        }
        val next = comes { pill(RunningTag) }
        val line = next.first().center.y
        // Alone on the line, all of it is seen. The last thing in yellow is its edge. It is pale at first, and so is half
        // a pixel of it.
        box.running = null
        val ends =
            comes {
                val row = screenshot().colors(Rect(0f, line, 411f, line + 1))
                row.indexOfLast { Color(it).run { red - blue > 0.2f } }
            }
        assertTrue("one sees it grow: $ends", ends.count { it > 0 } > 10)
        val between = next.zip(ends).filter { (_, end) -> end > 0 }.map { (one, end) -> one.left - end }
        // In its first three pictures it is as thin as the line, and lies on it.
        assertTrue("free between them: $between", between.drop(3).all { it > 5 })
    }

    /** How high the open box is above the message row, by the place of the tag for the question, or for the list. */
    private fun ComposeUiTest.heightOf(): Float {
        val open =
            listOf(QuestionTag, RunningTag).firstOrNull {
                onAllNodes(it).fetchSemanticsNodes().isNotEmpty() &&
                    isOpen(it)
            }
        return messageRow() - pill(open ?: RunningTag).center.y
    }

    @Test
    fun `after the answer the box closes first, then its tag goes, and what runs moves to the start`() {
        box.question = box.asks("one")
        showBox {
            val (before, high) = pill(RunningTag).left to heightOf()
            mainClock.autoAdvance = false
            box.question = null
            val goes = mutableListOf<Float>()
            val seen =
                List(70) {
                    frame()
                    // The arrow of the tag has gone already, and that is 23 wide.
                    if (pill(RunningTag).left < before - 30) goes += heightOf()
                    onAllNodes(hasText("Allow", substring = true)).fetchSemanticsNodes().isNotEmpty() to
                        onAllNodes(QuestionTag).fetchSemanticsNodes().isNotEmpty()
                }
            assertTrue("the box is closed when the tag goes: $high, $goes", goes.first() < high * 0.15f)
            // From the second picture on nobody finds the answers any more, also while one still sees them.
            assertEquals(listOf(false to true, false to false), seen.drop(1).distinct())
            assertEquals("where the first tag stands", 12f + 34, pill(RunningTag).left, 1f)
            assertTrue("$before", before > 12 + 34 + 60)
            assertEquals(0f, lift(), 1f)
        }
    }

    @Test
    fun `the risk and the answers are always in view, and what is long scrolls`() {
        box.question =
            box.asks("one", content = List(60) { "line $it" }.joinToString("\n"), riskNote = "2 commits get lost")
        showBox {
            val whole = field().fetchSemanticsNode().place.bottom + 6 - (messageRow() - heightOf())
            assertEquals("two thirds of 891", 594f, whole, 1f)
            val places =
                listOf("Run this command?", "2 commits get lost", "Allow").map {
                    onNodeWithText(it).fetchSemanticsNode().place
                }
            assertEquals("one below the other", places.map { it.top }.sorted(), places.map { it.top })
            assertTrue("$places", places.all { it.top > messageRow() - heightOf() && it.bottom < messageRow() })
            val long = { onNodeWithText("line 0", substring = true).fetchSemanticsNode().place.top }
            val before = long()
            onRoot().performTouchInput { swipe(Offset(200f, 500f), Offset(200f, 300f)) }
            waitForIdle()
            assertTrue("it has moved: $before, ${long()}", long() < before - 100)
            assertEquals("no answer, and nothing in the chat", listOf("opens"), box.said)
        }
    }

    @Test
    fun `what is long ends in the middle of a line, whatever it is, and nothing short is cut`() {
        val script = List(60) { "echo line $it" }.joinToString("\n")
        val words = AnnotatedString("It reads every file and changes a few of them. ".repeat(4))
        val slim = @Composable { NockerlCodeBlock(script, size = SLIM) }
        val contents =
            mapOf<String, @Composable () -> Unit>(
                "a slim box" to slim,
                "a regular one" to { NockerlCodeBlock(script, filename = "Command") },
                "a text above a slim box" to {
                    Column {
                        NockerlProseText(words)
                        slim()
                    }
                },
                "a text" to { NockerlProseText(words + words + words + words + words + words) },
                "facts" to { NockerlKeyValue(List(30) { NockerlKeyValueItem("Name $it", "Value") }) },
                "a diff" to { NockerlDiff("", script, path = "a.sh") },
                "something short" to { NockerlCodeBlock("bun test", size = SLIM) },
            )
        val scrolls = SemanticsMatcher.keyIsDefined(SemanticsProperties.VerticalScrollAxisRange)
        val texts = SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult) and hasAnyAncestor(scrolls)
        for ((what, content) in contents) {
            box.question = box.asks(what).copy(content = content)
            showBox {
                val edge = onNode(scrolls).fetchSemanticsNode().place.bottom
                val middles =
                    onAllNodes(texts, useUnmergedTree = true).fetchSemanticsNodes().flatMap { node ->
                        val text = node.lines
                        val inIt = (0..<text.lineCount).map { (text.getLineTop(it) + text.getLineBottom(it)) / 2 }
                        inIt.map { it + node.place.top }
                    }
                // The lines of a diff say nothing about themselves. But its last row of pixels is full of letters.
                val colors = screenshot().colors(Rect(60f, edge - 1, 350f, edge)).distinct().size
                val isCut = if (what == "a diff") colors > 8 else middles.any { abs(it - edge) <= 1 }
                val seen = "$what ends at $edge with $colors colors, and its lines are at $middles"
                assertEquals(seen, what != "something short", isCut)
            }
        }
    }

    @Test
    fun `with several, two arrows lead to the others`() {
        box.question = box.asks("one", of = 3)
        showBox {
            onNodeWithText("1 of 3").assertExists()
            onNodeWithContentDescription("The question before").assertIsNotEnabled()
            onNodeWithContentDescription("The next question").performClick()
            assertEquals(listOf("opens", "to 2"), box.said)
            box.question = box.asks("two", of = 3).copy(at = 2)
            waitForIdle()
            onNodeWithContentDescription("The question before").performClick()
            assertEquals("to 1", box.said.last())
        }
    }

    @Test
    fun `a screen reader hears each question once, and the tags first`() {
        turnScreenReaderOn()
        box.stops = true
        showBox {
            box.question = box.asks("one", of = 2)
            waitForIdle()
            // The same one, and one more behind it.
            box.question = box.asks("one", of = 3)
            waitForIdle()
            box.question = box.asks("two", of = 1)
            waitForIdle()
            assertEquals(List(2) { "Question: Run this command?" }, announced())
            val first =
                listOf(
                    "1 question: Run this command?",
                    "2 running, next at 3:30 PM",
                    "Stop the reply",
                    "Run this command?",
                )
            assertEquals(first, readingOrder().take(4))
        }
    }

    private fun announced(): List<String> {
        val manager = RuntimeEnvironment.getApplication().getSystemService(AccessibilityManager::class.java)
        val events = shadowOf(manager).sentAccessibilityEvents
        return events.filter { it.eventType == AccessibilityEvent.TYPE_ANNOUNCEMENT }.map { it.text.joinToString() }
    }

    @Test
    fun `only the tag is yellow, and the edge of the box stays cyan`() {
        box.running = null
        for (mode in listOf(ThemeMode.DARK, ThemeMode.LIGHT)) {
            box.question = box.asks("one")
            showInChat(mode, content = { box.Chat() }) { colors ->
                val picture = screenshot()
                val tag = pill(QuestionTag)
                val cyan = colors.accentPrimary
                assertEquals("$mode", colors.statusWarning, picture.colorAt(tag.center.x, tag.top + 0.5f))
                assertEquals(
                    "$mode, its other end",
                    colors.statusWarning,
                    picture.colorAt(tag.center.x, tag.bottom - 1f),
                )
                assertEquals("$mode, beside it", cyan, picture.colorAt(tag.right + 30, tag.center.y))
                assertEquals("$mode, the side", cyan, picture.colorAt(12.5f, messageRow() - 40))
            }
        }
    }

    private fun Bitmap.colorAt(
        x: Float,
        y: Float,
    ) = androidx.compose.ui.graphics
        .Color(colors(Rect(x, y, x + 1, y + 1)).single())

    @Test
    fun `a notice takes the place of what runs, until somebody dismisses it`() {
        box.stops = true
        showBox {
            box.notice = NockerlNotice("The recording gave no text", isError = true, onDismiss = { box.notice = null })
            waitForIdle()
            assertEquals("what runs has made room", 0, onAllNodes(RunningTag).fetchSemanticsNodes().size)
            val words = onNodeWithContentDescription("The recording gave no text").fetchSemanticsNode()
            assertEquals("it stands at the start of the line", 12f + 34 - 4, words.place.left, 1f)
            val cross = onNodeWithContentDescription("Dismiss: The recording gave no text")
            assertEquals(
                "a finger has 48 for the cross",
                listOf(48f, 48f),
                cross.fetchSemanticsNode().place.run {
                    listOf(width, height)
                },
            )
            onRoot().performTouchInput { click(Offset(words.place.left + 40, words.place.center.y)) }
            waitForIdle()
            cross.assertExists()
            cross.performClick()
            waitForIdle()
            assertEquals("what runs is back", 1, onAllNodes(RunningTag).fetchSemanticsNodes().size)
            assertEquals(emptyList<String>(), box.said)
        }
    }

    @Test
    fun `a notice closes the list, because the tag of that is gone`() =
        showBox {
            runningTag().performClick()
            waitForIdle()
            box.notice = NockerlNotice("No connection")
            waitForIdle()
            assertEquals(emptyList<String>(), jobs().filter { "tests" in it })
            box.notice = null
            waitForIdle()
            assertEquals(false, isOpen())
        }

    @Test
    fun `the round button does what the app says, with a finger and with the keyboard`() {
        lateinit var input: InputModeManager
        box.action = NockerlChatAction(TerminalIcon, "Try again") { box.said += "again" }
        showInChat(content = {
            input = LocalInputModeManager.current
            box.Chat()
        }) {
            val button = { name: String -> onNodeWithContentDescription(name) }
            button("Try again").performTouchInput { click() }
            button("Try again").performTouchInput { longClick() }
            waitForIdle()
            assertEquals("a long press is a tap", listOf("again", "again"), box.said)
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            button("Try again").requestFocus()
            button("Try again").performKeyInput { pressKey(Key.Enter) }
            assertEquals(3, box.said.size)
            box.action = null
            waitForIdle()
            button("Voice input").performKeyInput { pressKey(Key.Enter) }
            assertEquals(listOf("again", "again", "again", "mic"), box.said)
        }
    }

    @Test
    @Config(qualifiers = "w900dp-h891dp-mdpi")
    fun `without room, words end with dots, and at last only the sign and the cross of a notice are left`() {
        val said = "The recording gave no text"
        var wide by mutableStateOf(800)
        box.stops = true
        box.stopping = true
        box.running = null
        for ((letters, narrow) in listOf(1f to listOf(387, 260), 2f to listOf(500, 340))) {
            box.question = null
            box.notice = NockerlNotice(said, isError = true, onDismiss = {})
            showInChat(fontScale = letters, content = { box.Chat(wide) }) {
                fun widthOf(
                    tag: SemanticsMatcher,
                    box: Int,
                ): Float {
                    wide = box
                    waitForIdle()
                    val (place, stop) = pill(tag) to pill(StopTag)
                    assertTrue("$letters, $box: $place and $stop", place.right + 7.5f <= stop.left)
                    return place.width
                }
                val notice = hasContentDescription(said)
                val seen = (listOf(800) + narrow).map { widthOf(notice, it) }
                assertEquals("$letters: $seen", seen.sortedDescending(), seen.distinct())
                // 11 on both sides, the sign, and 19 for the cross.
                assertEquals("$letters", 22 + 14 * letters + 19, seen.last(), 1f)
                box.notice = null
                box.question = box.asks("one").copy(expanded = false)
                val asks = listOf(800, if (letters == 1f) 300 else 387).map { widthOf(QuestionTag, it) }
                assertTrue("$letters: $asks", asks[1] < asks[0] - 5 && asks[1] > 22 + 12 * letters + 30)
            }
        }
    }

    @Test
    fun `three answers stand at the end, and with large letters the last one goes into the next row`() {
        for ((letters, rows) in listOf(1f to 1, 2f to 2)) {
            showInChat(fontScale = letters, content = {
                Box(Modifier.width(351.dp)) {
                    val others = listOf(NockerlApprovalAnswer("Always allow") {})
                    NockerlApprovalActions("Allow", {}, {}, cancelLabel = "Deny", others = others)
                }
            }) {
                val places =
                    listOf("Deny", "Always allow", "Allow").map { onNodeWithText(it).fetchSemanticsNode().place }
                assertEquals("$letters: $places", rows, places.map { it.top }.distinct().size)
                assertEquals("$letters: nothing is cut off", emptyList<String>(), cutOff())
                val ends = places.groupBy { it.top }.values.map { row -> row.maxOf { it.right } }
                assertEquals("$letters: both rows end at the same place", 1, ends.distinct().size)
                assertTrue("$letters: $places", places.all { it.left >= 0 && it.right <= 351 })
            }
        }
    }

    @Test
    @Config(qualifiers = "w800dp-h600dp-mdpi")
    fun `two neutral answers look the same, and are equally wide`() {
        for ((wide, each) in listOf(387 to 171.5f, 740 to 192f)) {
            showInChat(content = {
                Box(Modifier.width((wide - 36).dp)) {
                    NockerlApprovalActions("Allow once", {}, {}, cancelLabel = "Deny", neutral = true)
                }
            }) { colors ->
                val places = listOf("Deny", "Allow once").map { onNodeWithText(it).fetchSemanticsNode().place }
                for (place in places) assertEquals("$wide", each, place.width, 1f)
                assertEquals("at the end", wide - 36f, places.last().right, 0.5f)
                val gray = colors.divider.compositeOver(colors.chatBg)
                for (place in places) {
                    val seen = screenshot().colorAt(place.center.x, place.center.y - 19.5f)
                    // Colors are rounded, so one step is no difference.
                    val steps = listOf(gray.red - seen.red, gray.green - seen.green, gray.blue - seen.blue)
                    assertTrue("$place: $gray, but $seen", steps.all { abs(it) < 1.5f / 255 })
                }
            }
        }
    }

    @Test
    fun `three tags have room beside each other`() {
        box.stops = true
        box.question = box.asks("one").copy(expanded = false)
        showBox {
            val pills = listOf(QuestionTag, RunningTag, StopTag).map { pill(it) }
            pills.zipWithNext { one, other -> assertTrue("$pills", one.right + 7.5f <= other.left) }
            assertEquals("between two of them", 8f, pills[1].left - pills[0].right, 1f)
        }
    }

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat() }) { then() }
}
