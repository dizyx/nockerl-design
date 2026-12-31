package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.BackHandler
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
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
import androidx.compose.ui.test.SemanticsNodeInteraction
import androidx.compose.ui.test.assertIsEnabled
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.longClick
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipe
import com.dizyx.nockerl.design.components.NockerlChatAction
import com.dizyx.nockerl.design.components.NockerlRecordingHud
import com.dizyx.nockerl.design.components.NockerlRecordingHudPhase.RECORDING
import com.dizyx.nockerl.design.components.NockerlRunning
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/**
 * What somebody can do with what stands in the edge of the message box, with a finger, the keyboard and a screen
 * reader. One dp is one pixel.
 */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageBoxUseTest {
    private val box = BoxOverChat()

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a finger has 48 at both tags, and hits neither the chat nor the box beside them`() {
        box.stops = true
        showBox {
            fun tap(
                tag: SemanticsMatcher,
                where: (Rect) -> Offset,
            ) {
                val all = onNode(tag).fetchSemanticsNode().place
                assertEquals("${tag.description}: 22, with 16 above it and 10 below", 48f, all.height, 1f)
                onRoot().performTouchInput { click(where(all)) }
                waitForIdle()
            }
            val corners = listOf<(Rect) -> Offset>({ it.topLeft + Offset(1f, 1f) }, { it.bottomRight - Offset(1f, 1f) })
            val opens = corners.map { corner -> tap(RunningTag, corner).run { isOpen() } }
            assertEquals("the first tap opens it, and the second one closes it", listOf(true, false), opens)
            corners.forEach { corner -> tap(StopTag, corner) }
            assertEquals(listOf("stop the reply", "stop the reply"), box.said)
            val above = runningTag().fetchSemanticsNode().place.topLeft + Offset(5f, -2f)
            onRoot().performTouchInput { click(above) }
            assertEquals("above it is the chat", "chat", box.said.last())
        }
    }

    @Test
    fun `whoever means Cancel of a recording above the box does not stop the reply`() {
        box.stops = true
        box.above = {
            NockerlRecordingHud(
                phase = RECORDING,
                showCancel = true,
                onCancel = { box.said += "cancel" },
                animate = false,
            )
        }
        showBox {
            for (opens in listOf(false, true)) {
                if (opens) runningTag().performClick()
                waitForIdle()
                val cancel = onNode(hasText("Cancel")).fetchSemanticsNode().place
                val stop = pill(StopTag)
                assertTrue(
                    "one stands above the other: $cancel, $stop",
                    stop.left < cancel.right && cancel.left < stop.right,
                )
                box.said.clear()
                for (x in listOf(cancel.left + 15, cancel.center.x, cancel.right - 15)) {
                    onRoot().performTouchInput { click(Offset(x, cancel.bottom - 1)) }
                    onRoot().performTouchInput { click(Offset(x, cancel.top + 1)) }
                }
                assertEquals("the box is open: $opens", List(6) { "cancel" }, box.said)
                onRoot().performTouchInput { click(stop.topCenter + Offset(0f, 1f)) }
                assertEquals("and all of the tag is one", "stop the reply", box.said.last())
            }
        }
    }

    @Test
    fun `nothing behind the open box can be tapped`() =
        showOpen {
            val edge = messageRow() - lift()
            // At its left side, on a line between two rows, beside the words of a row, and right below the edge.
            for (at in listOf(
                Offset(15f, edge + 60),
                Offset(200f, edge + 54),
                Offset(230f, edge + 30),
                Offset(
                    300f,
                    edge + 3,
                ),
            )) {
                onRoot().performTouchInput { click(at) }
            }
            assertEquals(emptyList<String>(), box.said)
            onRoot().performTouchInput { click(Offset(200f, edge - 30)) }
            assertEquals("above it is the chat", listOf("chat"), box.said)
        }

    @Test
    fun `every Stop belongs to its job, and is off until the answer is there`() {
        box.stops = true
        showOpen {
            // The one for the reply stands right above the first of them.
            onNodeWithContentDescription("Stop Run all tests").performTouchInput { click(topLeft + Offset(12f, 1f)) }
            onNodeWithContentDescription("Stop Find all uses").performClick()
            assertEquals(listOf("stop tests", "stop search"), box.said)
            box.now(box.tests, box.search.copy(stopping = true), box.timer)
            waitForIdle()
            onNodeWithContentDescription("Stopping Find all uses").assertIsNotEnabled()
            onNodeWithContentDescription("Stop Run all tests").assertIsEnabled()
            val stops = onAllNodes(hasContentDescription("Stop", substring = true) and !StopTag).fetchSemanticsNodes()
            assertEquals("a timer has none", 2, stops.size)
        }
    }

    @Test
    fun `Stop for the reply works also while the box is off, and is off itself until the answer is there`() {
        box.stops = true
        box.enabled = false
        showBox {
            stopTag().performClick()
            assertEquals(listOf("stop the reply"), box.said)
            box.stopping = true
            waitForIdle()
            onNodeWithContentDescription("Stopping the reply").assertIsNotEnabled()
            mainClock.autoAdvance = false
            box.stops = false
            box.stopping = false
            repeat(4) { frame() }
            // It goes with the word that it had, and nobody can tap on it any more.
            onNodeWithContentDescription("Stopping the reply").assertIsNotEnabled()
            repeat(60) { frame() }
            assertEquals("gone", 0, onAllNodes(StopTag).fetchSemanticsNodes().size)
            box.stops = true
            repeat(60) { frame() }
            stopTag().assertIsEnabled()
            box.stops = false
            repeat(4) { frame() }
            onNodeWithContentDescription("Stop the reply").assertIsNotEnabled()
        }
    }

    @Test
    fun `a tap shows all of the words, and the next one leads to where the job was started`() {
        val long = "Run all tests of the app on the Fold, on the tablet, on the phone and on the large screen"
        val card = { box.said += "card" }
        box.now(
            box.tests.copy(line = long),
            box.search.copy(line = long, onOpen = card),
            box.search.copy(id = "short", onOpen = card),
        )
        showOpen {
            val rows = onAllNodes(job(long) or job("Find all uses"))
            val high = { row: Int -> rows[row].fetchSemanticsNode().place.height }
            val tap = { row: Int ->
                rows[row].performTouchInput { click(Offset(80f, centerY)) }
                waitForIdle()
            }
            for (row in 0..1) {
                tap(row)
                assertTrue("row $row shows more: ${high(row)}", high(row) > 60)
            }
            assertEquals("not yet", emptyList<String>(), box.said)
            tap(1)
            assertEquals("the second tap", listOf("card"), box.said)
            tap(2)
            assertEquals("a short one at once", listOf("card", "card"), box.said)
            tap(0)
            assertEquals("without a card, one line again", 44f, high(0))
        }
    }

    @Test
    fun `an app can keep track of it by itself`() {
        val changes = mutableListOf<Boolean>()
        box.running = box.running!!.copy(expanded = false, onExpandedChange = { changes += it })
        showBox {
            runningTag().performClick()
            waitForIdle()
            assertEquals("the app has not changed it yet", listOf(true, false), changes + isOpen())
            box.running = box.running!!.copy(expanded = true)
            waitForIdle()
            assertEquals(true, isOpen())
        }
    }

    @Test
    fun `Escape closes it, and the keyboard reaches both tags and every Stop`() {
        lateinit var input: InputModeManager
        box.stops = true
        showInChat(content = {
            input = LocalInputModeManager.current
            box.Chat()
        }) {
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            runningTag().requestFocus()
            runningTag().performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            assertEquals("opened", true, isOpen())
            for (name in listOf("Stop Find all uses", "Stop the reply")) {
                onNodeWithContentDescription(name).requestFocus()
                onNodeWithContentDescription(name).performKeyInput { pressKey(Key.Enter) }
            }
            assertEquals(listOf("stop search", "stop the reply"), box.said)
            stopTag().performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals("closed", false, isOpen())
        }
    }

    @Test
    fun `Back closes it, and the next one belongs to the app again`() {
        lateinit var back: OnBackPressedDispatcher
        showInChat(content = {
            back = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
            BackHandler { box.said += "back" }
            box.Chat()
        }) {
            runningTag().performClick()
            waitForIdle()
            val seen =
                List(2) {
                    runOnIdle { back.onBackPressed() }
                    waitForIdle()
                    isOpen() to box.said.toList()
                }
            assertEquals(listOf(false to emptyList(), false to listOf("back")), seen)
        }
    }

    @Test
    fun `with many jobs one sees five and a half, and the list scrolls`() {
        box.now(*Array(20) { box.job("$it", "Job $it") })
        showOpen {
            assertEquals("10, and five and a half rows of 44", 252f, lift(), 1f)
            val last = {
                onAllNodes(job("Job 19"))
                    .fetchSemanticsNodes()
                    .single()
                    .place.bottom
            }
            assertTrue("the last one is further down", last() > messageRow())
            val middle = messageRow() - 100
            repeat(6) { onRoot().performTouchInput { swipe(Offset(200f, middle), Offset(200f, middle - 200)) } }
            waitForIdle()
            assertEquals("now it is the lowest one", messageRow(), last(), 1.5f)
            assertEquals(emptyList<String>(), box.said)
        }
    }

    @Test
    @Config(qualifiers = "w891dp-h411dp-mdpi")
    fun `the box is never higher than half of the window, without the keyboard of the phone`() {
        box.now(*Array(20) { box.job("$it", "Job $it") })
        showOpen {
            val row = field().fetchSemanticsNode().place.bottom + 6 - messageRow()
            assertEquals("half of 411", 411f / 2, lift() + row, 2f)
            keyboard(111)
            assertEquals("half of the 300 that are free", 150f, lift() + row, 2f)
            keyboard(300)
            assertEquals("one row at least", 54f, lift(), 1f)
            keyboard(0)
            assertEquals(411f / 2, lift() + row, 2f)
        }
    }

    @Test
    fun `whoever writes goes on writing when a picture or a job comes`() {
        box.running = null
        showBox {
            field().performClick()
            box.photos = 2
            waitForIdle()
            field().assertIsFocused()
            val low = {
                onAllNodes(
                    hasContentDescription("Remove", substring = true),
                ).fetchSemanticsNodes()[0].place.top
            }
            val before = low()
            box.running = NockerlRunning(listOf(box.tests), "1 running")
            waitForIdle()
            field().assertIsFocused()
            assertEquals("the pictures make room for the tag", 11f, before - low(), 1f)
            box.running = null
            waitForIdle()
            field().assertIsFocused()
            assertEquals("and come back", before, low(), 0.5f)
        }
    }

    @Test
    fun `the round button does what it shows, also after somebody has written`() =
        showBox {
            val button = { name: String -> onNodeWithContentDescription(name) }
            button("Voice input").performTouchInput { click() }
            box.text = "Hello"
            waitForIdle()
            button("Send").performTouchInput { click() }
            assertEquals(listOf("mic", "send"), box.said)
            button("Send").performTouchInput { longClick() }
            waitForIdle()
            button("Voice input").performTouchInput { click() }
            assertEquals("a long press changes over", listOf("mic", "send", "mic"), box.said)
        }

    @Test
    fun `while the words of a recording are on their way, the round button turns, and nobody can press it`() =
        showBox {
            val writes = NockerlChatAction(PencilIcon, "Writing down the words", busy = true) { box.said += "mic" }
            box.action = writes
            waitForIdle()
            val button = onNodeWithContentDescription(writes.contentDescription)
            button.assertIsNotEnabled().performTouchInput { click() }
            button.performTouchInput { longClick() }
            waitForIdle()
            assertEquals(emptyList<String>(), box.said)
            box.action = writes.copy(busy = false)
            waitForIdle()
            button.assertIsEnabled().performTouchInput { click() }
            assertEquals(listOf("mic"), box.said)
        }

    @Test
    fun `whoever is on the round button with the keyboard stays there while it turns`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        showBox {
            val again = NockerlChatAction(RefreshIcon, "Try again") { box.said += "again" }
            box.action = again
            waitForIdle()
            val button = onNodeWithContentDescription(again.contentDescription).requestFocus()
            box.action = again.copy(busy = true)
            waitForIdle()
            button.assertIsFocused().performKeyInput { pressKey(Key.Enter) }
            assertEquals(emptyList<String>(), box.said)
            box.action = again
            waitForIdle()
            button.assertIsFocused().performKeyInput { pressKey(Key.Enter) }
            assertEquals(listOf("again"), box.said)
        }
    }

    @Test
    fun `a picture is enough to send, and a long press brings the microphone for it, until the words have come`() =
        showBox {
            val button = { name: String -> onNodeWithContentDescription(name) }
            box.photos = 1
            waitForIdle()
            button("Send").performTouchInput { click() }
            button("Send").performTouchInput { longClick() }
            waitForIdle()
            button("Voice input").performTouchInput { click() }
            box.text = "The left one"
            waitForIdle()
            button("Send").performTouchInput { click() }
            assertEquals(listOf("send", "mic", "send"), box.said)
            box.text = ""
            box.photos = 0
            waitForIdle()
            button("Voice input").assertExists()
        }

    @Test
    fun `a screen reader hears what runs and when it goes on, and each job in one go`() {
        turnScreenReaderOn()
        box.stops = true
        box.now(box.tests, box.timer.copy(repeats = true))
        showBox {
            assertEquals("2 running, next at 3:30 PM, Collapsed", runningTag().heard())
            assertEquals("Stop the reply", stopTag().heard())
            runningTag().performClick()
            waitForIdle()
            assertEquals("2 running, next at 3:30 PM, Expanded", runningTag().heard())
            val expected =
                listOf(
                    "2 running, next at 3:30 PM",
                    "Stop the reply",
                    "Run all tests, 4 minutes 12 seconds",
                    "Stop Run all tests",
                    "Goes on at 3:30 PM, in 10 min, repeats",
                    "Attach",
                )
            assertEquals("the tags, the jobs, and then the message", expected, readingOrder().take(6))
        }
        // Without the words, the tag says when it goes on. Without both, how many there are.
        for ((time, said) in listOf("3:30 PM" to "Next at 3:30 PM", null to "2 running")) {
            box.running = NockerlRunning(listOf(box.timer, box.tests), time = time)
            showBox { assertEquals("$said, Collapsed", runningTag().heard()) }
        }
    }

    @Test
    fun `for a screen reader a row leads on at once, because it has read all of the words`() {
        val long = "Run all tests of the app on the Fold, on the tablet, on the phone and on the large screen"
        box.now(box.tests.copy(line = long, onOpen = { box.said += "card" }))
        showOpen {
            onNode(job(long)).performSemanticsAction(SemanticsActions.OnClick)
            assertEquals(listOf("card"), box.said)
        }
    }

    @Test
    fun `while the time of a job counts, nothing moves and nobody loses his place`() {
        var time by mutableStateOf("4m 12s")
        showInChat(content = {
            box.running = NockerlRunning(listOf(box.tests.copy(time = time), box.search), "2 running", expanded = true)
            box.Chat()
        }) {
            val before = onNodeWithContentDescription("Stop Run all tests").fetchSemanticsNode()
            time = "4m 13s"
            waitForIdle()
            val after = onNodeWithContentDescription("Stop Run all tests").assertIsEnabled().fetchSemanticsNode()
            assertEquals(before.place to before.id, after.place to after.id)
        }
    }

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat() }) { then() }

    private fun showOpen(then: ComposeUiTest.() -> Unit) =
        showBox {
            runningTag().performClick()
            waitForIdle()
            then()
        }

    private fun SemanticsNodeInteraction.heard(): String {
        val said = fetchSemanticsNode().config
        val name = said.getOrNull(SemanticsProperties.ContentDescription)?.joinToString()
        return listOfNotNull(name, said.getOrNull(SemanticsProperties.StateDescription)).joinToString()
    }
}
