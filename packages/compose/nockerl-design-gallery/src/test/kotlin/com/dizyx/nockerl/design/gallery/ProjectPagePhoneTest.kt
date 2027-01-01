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
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.ui.test.swipe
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
import kotlin.math.roundToInt

/** The page of a project on a phone: the pill makes room while somebody reads what came before. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class ProjectPagePhoneTest {
    private val app = GreenhousePage()
    private val list = LazyListState()
    private var many by mutableIntStateOf(100)

    /** The app brings the chat to this message, and one sees it move. */
    private var goesTo by mutableStateOf<Int?>(null)

    @Before
    fun host() = declareHostActivity()

    /** As most chats: the last message stands at the lower end, and the first one is the end of the list. */
    @Composable
    private fun Chat(top: Dp) {
        LaunchedEffect(goesTo) { goesTo?.let { list.animateScrollToItem(it) } }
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
    fun `it is there at the newest message, and away while somebody reads what came before`() =
        show {
            // The peak of the line is 27 deep and points at its name, 6 are free, and the first message begins below it.
            assertEquals((27 + 6 + 11 + 65 + 16).dp, app.top)
            val rest = pillAt()
            assertEquals(54f + 44 + 14 + 1.5f, rest, 1f)
            drags(10)
            assertEquals("too little", rest, pillAt(), 0f)
            drags(20)
            assertTrue("behind the line: ${pillAt()}", isAway())
            // He goes on up, and then he reads, piece by piece. None of them is as long as half of the chat.
            repeat(10) { drags(250) }
            repeat(4) {
                drags(-300)
                assertTrue("he reads on", isAway())
            }
            repeat(7) { drags(-300) }
            assertFalse("the newest message", list.canScrollBackward)
            assertEquals(rest, pillAt(), 0f)
        }

    @Test
    fun `whoever goes down a long way in one go wants to get to the newest message, and it is there before he is`() =
        show {
            val rest = pillAt()
            drags(300)
            runBlocking { list.scrollToItem(60) }
            waitForIdle()
            assertTrue(isAway())
            drags(-440)
            assertTrue("not half of the chat, which is 916 high", isAway())
            drags(-480)
            assertTrue("far from the newest one", list.canScrollBackward)
            assertEquals(rest, pillAt(), 0f)
            drags(20)
            assertTrue("up again", isAway())
            // The list goes on by itself when his finger has pushed it. That is the same go.
            onNodeWithTag("list").performTouchInput {
                swipe(center, center - Offset(0f, 300f), durationMillis = 200)
            }
            rests()
            assertTrue("still far from it", list.canScrollBackward)
            assertEquals(rest, pillAt(), 0f)
        }

    @Test
    fun `a finger that comes down again while the list still goes on begins anew`() =
        show {
            drags(300)
            runBlocking { list.scrollToItem(60) }
            waitForIdle()
            mainClock.autoAdvance = false
            onNodeWithTag("list").performTouchInput { swipe(center, center - Offset(0f, 200f), durationMillis = 200) }
            repeat(4) { mainClock.advanceTimeByFrame() }
            assertTrue("it goes on by itself", list.isScrollInProgress)
            onNodeWithTag("list").performTouchInput {
                down(center)
                repeat(5) { moveBy(Offset(0f, -60f)) }
                advanceEventTime(300)
                up()
            }
            mainClock.autoAdvance = true
            rests()
            assertTrue("together more than half of the chat, and none of the two alone", isAway())
        }

    @Test
    fun `only what he does himself sends it away, and the app can bring the chat to the newest message`() =
        show {
            val rest = pillAt()
            goesTo = 40
            rests()
            assertTrue("far up", list.firstVisibleItemIndex == 40)
            assertEquals("the app has scrolled, and not he", rest, pillAt(), 0f)
            drags(20)
            assertTrue(isAway())
            goesTo = 0
            rests()
            assertEquals("a button of the app has brought him there", rest, pillAt(), 0f)
        }

    @Test
    fun `one sees it go as one sees it come, and nothing of it fades`() =
        show {
            // All of it is above the page then, its shadow too.
            val (rest, way) = pillAt() to 76 + 33 + 12

            // Above the sessions, beside the name of the project, where only the ground of the pill is.
            fun colors() =
                screenshot().let { all ->
                    List(3) { all.getPixel(300 + it * 40, (pillAt() - 8).roundToInt()) }
                }
            val ground = colors()
            for ((by, goal) in listOf(30 to rest - way, -60 to rest)) {
                mainClock.autoAdvance = false
                onNodeWithTag("list").performTouchInput {
                    down(center)
                    moveBy(Offset(0f, viewConfiguration.touchSlop * if (by > 0) 1 else -1))
                    repeat(3) { moveBy(Offset(0f, by / 3f)) }
                }
                val places =
                    List(26) {
                        mainClock.advanceTimeByFrame()
                        waitForIdle()
                        // Below the line, one sees it. Above that, the page is cut off.
                        if (pillAt() - 8 > 56) assertEquals("at ${pillAt()}", ground, colors())
                        pillAt()
                    }
                onNodeWithTag("list").performTouchInput { up() }
                mainClock.autoAdvance = true
                rests()
                assertTrue("many places on its way: $places", places.distinct().size > 8)
                assertEquals(goal, pillAt(), 1f)
            }
        }

    @Test
    fun `it comes back for another session, when somebody begins to ask, and when nothing is left to scroll`() =
        show {
            val rest = pillAt()
            val away = {
                runBlocking { list.scrollToItem(40) }
                waitForIdle()
                drags(60)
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
    fun `at the very beginning it stays away, because he still reads there`() =
        show {
            runBlocking { list.scrollToItem(60) }
            waitForIdle()
            repeat(4) { drags(300) }
            assertFalse("nothing came before it", list.canScrollForward)
            assertTrue(isAway())
        }

    @Test
    fun `a box in a message that scrolls is not the chat`() =
        show {
            val rest = pillAt()
            drags(-100, what = "code")
            drags(60, what = "code")
            assertEquals(rest, pillAt(), 0f)
        }

    @Test
    fun `without a list from the app, whatever scrolls makes it go and come`() {
        app.messages = null
        showInChat(content = { Garden(443, 970).App { app.Page { _, top -> Chat(top) } } }) {
            val rest = pillAt()
            drags(-100, what = "code")
            drags(60, what = "code")
            assertTrue(isAway())
            drags(40, what = "code")
            drags(-90)
            assertEquals("he has pulled at the newest message", rest, pillAt(), 0f)
        }
    }

    @Test
    @Config(qualifiers = "w852dp-h883dp-mdpi")
    fun `with room for more it always stays`() {
        app.messages = list
        showInChat(content = { Garden(852, 883).App { app.Page { _, top -> Chat(top) } } }) {
            val rest = pillAt()
            drags(100)
            assertEquals(rest, pillAt(), 0f)
        }
    }

    @Test
    fun `a keyboard that comes to it brings it back`() =
        show {
            val rest = pillAt()
            drags(60)
            assertTrue(isAway())
            enterByKeys(app, toolButton("Files"))
            rests()
            assertEquals(rest, pillAt(), 0f)
        }

    @Test
    fun `without a line around it, the pill stands below the clock`() {
        app.insets = WindowInsets(top = 24.dp)
        showInChat(content = { Box(Modifier.fillMaxSize()) { app.Page() } }) {
            assertEquals((24 + 44 + 65 + 16).dp, app.top)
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
            // The pill begins 33 below the line, with the name in its edge, and is 76 high.
            val top = (33 + 76 + 6 + 30 + 16).dp
            assertEquals(top, app.top)
            val (pill, said) = pillAt() to saidAt()
            assertEquals(54f + 33 + 76 + 6, said, 0f)
            mainClock.autoAdvance = false
            onNodeWithTag("list").performTouchInput {
                down(center)
                moveBy(Offset(0f, viewConfiguration.touchSlop))
                repeat(5) { moveBy(Offset(0f, 12f)) }
            }
            val between =
                List(24) {
                    mainClock.advanceTimeByFrame()
                    waitForIdle()
                    (pill - pillAt()) / (76 + 33 + 12) to (said - saidAt()) / (76 + 6)
                }
            for ((its, what) in between) assertEquals("one movement: $between", its, what, 0.02f)
            assertTrue("$between", between.any { it.first in 0.2f..0.8f })
            onNodeWithTag("list").performTouchInput { up() }
            mainClock.autoAdvance = true
            rests()
            assertTrue(isAway())
            assertEquals("where the pill was", 54f + 33, saidAt(), 0f)
            assertEquals(top, app.top)
            drags(-90)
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
            assertEquals(54f + 33 + 76 + 6, saidAt("pm 0"), 0f)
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
            drags(40, what = "left to do")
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
            assertEquals(listOf((33 + 76 + 6 + 30 + 16).dp), tops.distinct())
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
