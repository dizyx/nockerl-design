package com.dizyx.nockerl.design.gallery

import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlChatInput
import com.dizyx.nockerl.design.components.NockerlNotice
import com.dizyx.nockerl.design.tokens.NockerlMotionDuration
import com.dizyx.nockerl.design.tokens.NockerlMotionEasing
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What an app hears about how much higher the message box gets, so that its chat can end above that. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class MessageBoxHeightTest {
    private val box = BoxOverChat()
    private val heights get() = box.heights
    private var wide by mutableStateOf(387)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it says nothing when nothing is open, and says it right away when something is open from the start`() {
        showBox { assertEquals(emptyList<Float>(), heights) }
        box.question = box.asks("one")
        showBox { assertEquals(lift(QuestionTag), heights.single(), 1f) }
        heights.clear()
        box.question = null
        box.notice = NockerlNotice("No connection", fullText = LONG, expanded = true)
        showBox { assertEquals(lift(NoticeTag), heights.single(), 1f) }
    }

    @Test
    fun `it says once, at the beginning of a movement, how it ends, and 0 as soon as the box closes`() =
        showBox {
            mainClock.autoAdvance = false
            runningTag().performClick()
            repeat(4) { frame() }
            val opens = heights.single()
            assertTrue("it has only just begun: ${lift()} of $opens", lift() < opens / 2)
            repeat(60) { frame() }
            assertEquals(opens, lift(), 1f)
            runningTag().performClick()
            repeat(4) { frame() }
            assertTrue("it is still open: ${lift()} of $opens", lift() > opens / 2)
            assertEquals(listOf(opens, 0f), heights)
            repeat(60) { frame() }
            assertEquals(0f, lift(), 1f)
            assertEquals(listOf(opens, 0f), heights)
        }

    @Test
    fun `it says it again for one job more or less, and a row that is just going does not count`() =
        showBox {
            runningTag().performClick()
            waitForIdle()
            val three = heights.single()
            mainClock.autoAdvance = false
            box.now(box.tests, box.search)
            repeat(4) { frame() }
            val two = heights.last()
            assertTrue("one still sees the row: ${lift()}, and it ends at $two", lift() > two + 5)
            repeat(60) { frame() }
            assertEquals(two, lift(), 1f)
            box.now(box.tests, box.search, box.timer)
            repeat(60) { frame() }
            assertEquals(three, lift(), 1f)
            assertEquals(listOf(three, two, three), heights)
        }

    @Test
    fun `when something else takes the place, it only says the height of that`() {
        box.question = box.asks("one")
        box.now(box.tests, box.search)
        showBox {
            val one = heights.single()
            runningTag().performClick()
            waitForIdle()
            val list = heights.last()
            assertEquals(list, lift(), 1f)
            mainClock.autoAdvance = false
            // A question was there before, and this one is higher.
            box.question = box.asks("two", content = LONG)
            repeat(60) { frame() }
            val two = heights.last()
            assertTrue("$one, $two", two > one + 20)
            assertEquals(two, lift(QuestionTag), 1f)
            box.question = box.asks("three")
            repeat(60) { frame() }
            box.question = null
            repeat(4) { frame() }
            assertEquals(listOf(one, list, two, one, 0f), heights)
        }
    }

    @Test
    fun `in a narrower window it says it again, and never more than there is room for`() {
        box.question = box.asks("one", riskNote = LONG)
        showBox {
            wide = 300
            waitForIdle()
            assertEquals(2, heights.size)
            assertTrue("it breaks into more lines: $heights", heights.last() > heights.first() + 10)
            assertEquals(lift(QuestionTag), heights.last(), 1f)
            box.question = box.asks("two", content = List(90) { "echo $it" }.joinToString("\n"))
            waitForIdle()
            assertEquals(lift(QuestionTag), heights.last(), 1f)
            assertEquals("with the row two thirds of the window", 594f, heights.last() + 68, 2f)
            box.question = null
            box.now(*Array(9) { box.job("$it", "Job $it") })
            waitForIdle()
            runningTag().performClick()
            waitForIdle()
            assertEquals("five and a half rows", 252f, heights.last(), 1f)
            assertEquals(lift(), heights.last(), 1f)
        }
    }

    @Test
    fun `whoever stands at the end of the chat stays there, and whoever reads further up is not moved`() {
        val list = LazyListState()
        showInChat(content = { MakesRoom(list) }) {
            assertEquals("below the last message", 32f, messageRow() - message(0).bottom, 1f)
            box.question = box.asks("one", content = LONG)
            waitForIdle()
            assertTrue("it is open", heights.last() > 150)
            assertEquals("below it, also now", 32f, messageRow() - heights.last() - message(0).bottom, 1f)
            box.question = null
            waitForIdle()
            assertEquals("and after that", 32f, messageRow() - message(0).bottom, 1f)
            runOnIdle { runBlocking { list.scrollToItem(8, scrollOffset = 11) } }
            val before = message(12)
            box.question = box.asks("two", content = LONG)
            waitForIdle()
            assertTrue("it is open", heights.last() > 150)
            assertEquals(before, message(12))
        }
    }

    /** The chat of the docs. */
    @Composable
    private fun MakesRoom(list: LazyListState) {
        var higher by remember { mutableStateOf(0.dp) }
        val end by animateDpAsState(higher, tween(NockerlMotionDuration.slowMs, easing = NockerlMotionEasing.standard))
        Box {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                state = list,
                contentPadding = PaddingValues(bottom = 68.dp + 16.dp + 32.dp),
                reverseLayout = true,
            ) {
                item { Spacer(Modifier.height(end)) }
                items(40) { Text("Message $it", Modifier.height(48.dp)) }
            }
            NockerlChatInput(
                value = "",
                onValueChange = {},
                onSend = {},
                onMic = {},
                modifier = Modifier.align(Alignment.BottomCenter).padding(16.dp),
                question = box.question,
                onOpenHeight = {
                    heights += it.value
                    higher = it
                },
            )
        }
    }

    private fun ComposeUiTest.message(number: Int): Rect = onNodeWithText("Message $number").fetchSemanticsNode().place

    private fun showBox(then: ComposeUiTest.() -> Unit) = showInChat(content = { box.Chat(wide) }) { then() }

    private companion object {
        val LONG = List(12) { "Two commits get lost, and nobody else has them." }.joinToString(" ")
    }
}
