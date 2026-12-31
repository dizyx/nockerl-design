package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.LocalSaveableStateRegistry
import androidx.compose.runtime.saveable.SaveableStateRegistry
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlSessionState
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The page of a project on a phone: the pill makes room while somebody reads on. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class ProjectPagePhoneTest {
    private val app = GreenhousePage()
    private val list = LazyListState()
    private var many by mutableIntStateOf(100)

    @Before
    fun host() = declareHostActivity()

    /** As most chats: the last message stands at the lower end, and the first one is the end of the list. */
    @Composable
    private fun Chat(top: Dp) =
        LazyColumn(
            modifier = Modifier.fillMaxSize().testTag("list"),
            state = list,
            contentPadding = PaddingValues(top = top),
            reverseLayout = true,
        ) {
            items(many) {
                if (it == 3) CodeInMessage() else Text("Message $it", Modifier.fillMaxWidth().height(40.dp))
            }
        }

    /** A box in a message that scrolls itself. */
    @Composable
    private fun CodeInMessage() =
        Column(
            Modifier
                .height(160.dp)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .testTag("code"),
        ) {
            Spacer(Modifier.height(2000.dp))
        }

    private fun show(then: ComposeUiTest.() -> Unit) {
        app.messages = list
        showInChat(content = { Garden(443, 970).App { app.Page { _, top -> Chat(top) } } }) { then() }
    }

    private fun ComposeUiTest.pillAt(): Float =
        onNode(hasContentDescription("Main", substring = true)).fetchSemanticsNode().positionInRoot.y

    /** All of it is above the page then, which begins below the line. */
    private fun ComposeUiTest.isAway() = pillAt() + 40 < 54

    /** The finger goes so far, and stays there for a moment, so that nothing goes on by itself. */
    private fun ComposeUiTest.drags(
        by: Int,
        what: String = "list",
    ) {
        onNodeWithTag(what).performTouchInput {
            // So far a finger may tremble before anything goes along with it.
            val slop = viewConfiguration.touchSlop * if (by > 0) 1 else -1
            down(center)
            moveBy(Offset(0f, slop))
            repeat(5) { moveBy(Offset(0f, by / 5f)) }
            advanceEventTime(300)
            up()
        }
        rests()
    }

    @Test
    fun `it goes when somebody reads on, and comes back on his way up`() =
        show {
            // The peak of the line leads to it, and the first message begins below it.
            assertEquals((38 + 65 + 16).dp, app.top)
            val rest = pillAt()
            assertEquals(54f + 38 + 14 + 1.5f, rest, 1f)
            runBlocking { list.scrollToItem(40) }
            waitForIdle()
            assertEquals("the app has scrolled, and not he", rest, pillAt(), 0f)
            drags(-10)
            assertEquals("too little", rest, pillAt(), 0f)
            drags(-20)
            assertTrue("behind the line: ${pillAt()}", isAway())
            drags(10)
            assertTrue("too little to come back", isAway())
            drags(20)
            assertEquals("he goes up", rest, pillAt(), 0f)
        }

    @Test
    fun `it comes back for another session, when somebody begins to ask, and when nothing is left to scroll`() =
        show {
            val rest = pillAt()
            val away = {
                runBlocking { list.scrollToItem(40) }
                waitForIdle()
                drags(-60)
                assertTrue(isAway())
            }
            away()
            app.sessions =
                app.sessions.map { if (it.id == "review") it.copy(state = NockerlSessionState.ASKS) else it }
            rests()
            assertEquals("one more asks", rest, pillAt(), 0f)
            away()
            app.sessions = app.sessions.map { it.copy(state = NockerlSessionState.RESTS) }
            rests()
            assertTrue("nobody asks any more", isAway())
            many = 3
            rests()
            assertEquals("there is nothing left to scroll", rest, pillAt(), 0f)
        }

    @Test
    fun `at the very beginning it is there, however little he has moved`() =
        show {
            runBlocking { list.scrollToItem(98) }
            waitForIdle()
            drags(-20)
            assertTrue(isAway())
            // There are only a few pixels left. The rest of the way, nothing comes any more.
            runBlocking { list.scrollToItem(99, 900) }
            waitForIdle()
            drags(12)
            assertFalse("${pillAt()}", isAway())
        }

    @Test
    fun `a box in a message that scrolls is not the chat`() =
        show {
            val rest = pillAt()
            drags(-100, what = "code")
            assertEquals(rest, pillAt(), 0f)
        }

    @Test
    fun `without a list from the app, whatever scrolls makes it go`() {
        app.messages = null
        showInChat(content = { Garden(443, 970).App { app.Page { _, top -> Chat(top) } } }) {
            drags(-100, what = "code")
            assertTrue(isAway())
        }
    }

    @Test
    @Config(qualifiers = "w852dp-h883dp-mdpi")
    fun `with room for more it always stays`() {
        app.messages = list
        showInChat(content = { Garden(852, 883).App { app.Page { _, top -> Chat(top) } } }) {
            val rest = pillAt()
            runBlocking { list.scrollToItem(40) }
            waitForIdle()
            drags(-100)
            assertEquals(rest, pillAt(), 0f)
        }
    }

    @Test
    fun `a keyboard that comes to it brings it back`() =
        show {
            val rest = pillAt()
            runBlocking { list.scrollToItem(40) }
            waitForIdle()
            drags(-60)
            assertTrue(isAway())
            enterByKeys(app, toolButton("Files"))
            rests()
            assertEquals(rest, pillAt(), 0f)
        }

    @Test
    fun `without a line around it, the pill stands below the clock`() {
        app.insets = WindowInsets(top = 24.dp)
        showInChat(content = { Box(Modifier.fillMaxSize()) { app.Page() } }) {
            assertEquals((24 + 38 + 65 + 16).dp, app.top)
        }
    }

    private fun ComposeUiTest.saidAt(tag: String = "main 0"): Float = onNodeWithTag(tag).fetchSemanticsNode().place.top

    /** What the app says below the pill: each of them is so high. */
    private fun says(vararg heights: Int) {
        app.below = { session ->
            heights.forEachIndexed { i, high -> Spacer(Modifier.size(200.dp, high.dp).testTag("$session $i")) }
        }
    }

    @Test
    fun `what the app says below it goes up into its place, and no message jumps`() =
        show {
            says(30)
            waitForIdle()
            // The pill begins 27 below the line, with the name in its edge, and is 76 high.
            val top = (27 + 76 + 6 + 30 + 16).dp
            assertEquals(top, app.top)
            val (pill, said) = pillAt() to saidAt()
            assertEquals(54f + 27 + 76 + 6, said, 0f)
            runBlocking { list.scrollToItem(40) }
            waitForIdle()
            mainClock.autoAdvance = false
            onNodeWithTag("list").performTouchInput {
                down(center)
                moveBy(Offset(0f, -viewConfiguration.touchSlop))
                repeat(5) { moveBy(Offset(0f, -12f)) }
            }
            val between =
                List(24) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    (pill - pillAt()) / (76 + 27) to (said - saidAt()) / (76 + 6)
                }
            for ((its, what) in between) assertEquals("one movement: $between", its, what, 0.02f)
            assertTrue("$between", between.any { it.first in 0.2f..0.8f })
            onNodeWithTag("list").performTouchInput { up() }
            mainClock.autoAdvance = true
            rests()
            assertTrue(isAway())
            assertEquals("where the pill was", 54f + 27, saidAt(), 0f)
            assertEquals(top, app.top)
            drags(60)
            assertEquals(pill to said, pillAt() to saidAt())
        }

    @Test
    fun `two things stand below each other, and one that has nothing to say takes no room`() =
        show {
            val without = app.top
            says(0)
            waitForIdle()
            assertEquals(without, app.top)
            says(20, 0, 30)
            waitForIdle()
            assertEquals(without + (6 + 20 + 6 + 30).dp, app.top)
            assertEquals(20f + 6, saidAt("main 2") - saidAt("main 0"), 0f)
            val place = onNodeWithTag("main 2").fetchSemanticsNode().place
            assertEquals("in the middle", 443f / 2, (place.left + place.right) / 2, 1f)
        }

    @Test
    fun `another session brings what is said about that one`() =
        show {
            says(30)
            waitForIdle()
            app.open = "pm"
            rests()
            onNodeWithTag("main 0").assertDoesNotExist()
            assertEquals(54f + 27 + 76 + 6, saidAt("pm 0"), 0f)
        }

    @Test
    fun `a list below the pill that scrolls does not send it away`() {
        app.messages = null
        app.below = {
            Column(Modifier.size(200.dp, 90.dp).verticalScroll(rememberScrollState()).testTag("left to do")) {
                Spacer(Modifier.height(900.dp))
            }
        }
        showInChat(content = { Garden(443, 970).App { app.Page { _, top -> Chat(top) } } }) {
            val rest = pillAt()
            drags(-60, what = "left to do")
            assertEquals(rest, pillAt(), 0f)
        }
    }

    @Test
    fun `when the system makes the app anew, the room for it is there at once`() {
        says(30)
        var saved = SaveableStateRegistry(restoredValues = null) { true }
        var isThere by mutableStateOf(true)
        val tops = mutableListOf<Dp>()
        showInChat(content = {
            if (isThere) {
                CompositionLocalProvider(LocalSaveableStateRegistry provides saved) {
                    app.Page { _, top -> tops += top }
                }
            }
        }) {
            runOnIdle {
                saved = SaveableStateRegistry(saved.performSave()) { true }
                isThere = false
            }
            waitForIdle()
            tops.clear()
            isThere = true
            waitForIdle()
            assertEquals(listOf((27 + 76 + 6 + 30 + 16).dp), tops.distinct())
        }
    }

    @Test
    fun `a screen reader comes to it after the pill, and before the messages`() {
        turnScreenReaderOn()
        app.below = { Text("Reads the log") }
        show {
            val all = readingOrder()
            val (pill, said) = all.indexOfFirst { "Builder 1" in it } to all.indexOf("Reads the log")
            val message = all.indexOfFirst { it.startsWith("Message ") }
            assertTrue("$all", pill in 0..<said && said < message)
        }
    }
}
