package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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
}
