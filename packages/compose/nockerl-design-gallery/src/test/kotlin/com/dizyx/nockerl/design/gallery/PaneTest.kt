package com.dizyx.nockerl.design.gallery

import androidx.activity.OnBackPressedDispatcher
import androidx.activity.compose.LocalOnBackPressedDispatcherOwner
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasScrollToIndexAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollToIndex
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlPane
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The card beside a page: how high it is, where a tap in its head leads, and what it remembers. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w500dp-h1000dp-mdpi")
class PaneTest {
    private var open by mutableStateOf("tasks")
    private var back by mutableStateOf<String?>(null)
    private var tasks by mutableIntStateOf(300)
    private var long by mutableStateOf(false)
    private val heard = mutableListOf<String>()
    private val drawn = mutableSetOf<Int>()
    private lateinit var system: OnBackPressedDispatcher

    @Before
    fun host() = declareHostActivity()

    @Composable
    private fun Pane(modifier: Modifier = Modifier) {
        system = LocalOnBackPressedDispatcherOwner.current!!.onBackPressedDispatcher
        NockerlPane(
            pages = GreenhouseTools,
            open = open,
            modifier = modifier,
            onOpen = {
                heard += it
                open = it
            },
            onDismiss = { heard += "close" },
            back = back,
            onBack = {
                heard += "back"
                back = null
            },
            actions = { NockerlIconButton(FileIcon, "New", onClick = { heard += "new" }) },
        ) { id, end ->
            when {
                back != null -> Spacer(Modifier.height(100.dp))
                id == "files" -> Spacer(Modifier.fillMaxWidth().height(120.dp + end).testTag("files"))
                long -> Rows(PaddingValues(bottom = end))
                else -> Spacer(Modifier.height(tasks.dp + end))
            }
        }
    }

    @Composable
    private fun Rows(room: PaddingValues) =
        LazyColumn(contentPadding = room) {
            items(400) {
                Text("Row $it", Modifier.fillMaxWidth().height(40.dp))
                SideEffect { drawn += it }
            }
        }

    private fun show(
        high: Int = 800,
        fontScale: Float = 1f,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(fontScale = fontScale, content = { Box(Modifier.size(400.dp, high.dp)) { Pane() } }) { then() }

    private fun ComposeUiTest.goes(frames: Int) =
        repeat(frames) {
            waitForIdle()
            mainClock.advanceTimeByFrame()
            waitForIdle()
        }

    private fun ComposeUiTest.word(name: String) =
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Tab) and hasText(name))

    @Test
    fun `it is as high as what is in it, and never higher than its place`() =
        show {
            // Its head, the page, 12 below that, and one edge around all of it.
            assertEquals(Rect(0f, 0f, 400f, 72f + 300 + 12 + 2), paneNode().place)
            tasks = 500
            waitForIdle()
            assertEquals("the page has got higher", 72f + 500 + 14, paneNode().place.height)
            long = true
            waitForIdle()
            assertEquals("a long one stops at its place", 800f, paneNode().place.height)
            assertTrue("and only has the rows that one sees: ${drawn.size}", drawn.size in 18..24)
            val head = word("Tasks").fetchSemanticsNode().place
            onNode(hasScrollToIndexAction()).performScrollToIndex(399)
            waitForIdle()
            assertEquals("the head stays", head, word("Tasks").fetchSemanticsNode().place)
            val last = onNodeWithText("Row 399").fetchSemanticsNode().place
            assertEquals("the last row is free of the edge", 800f - 1 - 12, last.bottom)
        }

    @Test
    fun `the lower edge goes to the height of another page, and does not jump`() =
        show {
            mainClock.autoAdvance = false
            open = "files"
            val heights =
                List(20) {
                    goes(frames = 1)
                    paneNode().place.height
                }
            assertTrue("it begins where it was: $heights", heights.first() > 360)
            assertTrue("and never goes back: $heights", heights.zipWithNext().all { (one, next) -> next <= one })
            assertTrue("in small steps: $heights", heights.zipWithNext().all { (one, next) -> one - next < 60 })
            assertEquals("$heights", 72f + 120 + 14, heights.last())
            // What changes on the same page is there at once, like a folder that opens by itself.
            open = "tasks"
            goes(frames = 30)
            assertEquals(72f + 300 + 14, paneNode().place.height)
            tasks = 200
            goes(frames = 1)
            assertEquals(72f + 200 + 14, paneNode().place.height)
        }

    @Test
    fun `a tap on a word leads there, and the x and a button of the app do what they say`() =
        show {
            word("Tasks").assertIsSelected()
            assertEquals("Tasks, 5", word("Tasks").fetchSemanticsNode().said)
            word("Files").performClick()
            waitForIdle()
            word("Files").assertIsSelected()
            for (button in listOf("New", "Close")) onNode(hasContentDescription(button)).performClick()
            assertEquals(listOf("files", "new", "close"), heard)
            val sizes =
                listOf(
                    "New",
                    "Close",
                ).map { onNode(hasContentDescription(it)).fetchSemanticsNode().touchBoundsInRoot }
            assertTrue("a finger hits them on 48: $sizes", sizes.all { it.width >= 48 && it.height >= 48 })
        }

    @Test
    fun `something that is open in there has a way back, and the system goes it, too`() {
        back = "Tasks"
        show {
            onNode(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Tab)).assertDoesNotExist()
            assertEquals(72f + 100 + 2, paneNode().place.height)
            onNode(hasContentDescription("Back to Tasks") and hasClickAction()).performClick()
            waitForIdle()
            word("Tasks").assertExists()
            back = "Tasks"
            waitForIdle()
            runOnIdle { system.onBackPressed() }
            assertEquals(listOf("back", "back"), heard)
        }
    }

    @Test
    fun `whoever comes back to a page finds it where he left it`() {
        long = true
        show {
            onNode(hasScrollToIndexAction()).performScrollToIndex(200)
            waitForIdle()
            val before = onNodeWithText("Row 205").fetchSemanticsNode().place
            word("Files").performClick()
            waitForIdle()
            onNodeWithTag("files").assertExists()
            word("Tasks").performClick()
            waitForIdle()
            assertEquals(before, onNodeWithText("Row 205").fetchSemanticsNode().place)
        }
    }

    @Test
    fun `in something that scrolls it is as high as it wants to be`() =
        showInChat(
            content = {
                Column(
                    Modifier
                        .width(400.dp)
                        .height(300.dp)
                        .verticalScroll(rememberScrollState())
                        .padding(8.dp),
                ) {
                    Pane()
                }
            },
        ) { assertEquals(72f + 300 + 14, paneNode().place.height) }

    @Test
    fun `with large letters the head gets higher, and nothing is cut off`() =
        show(fontScale = 2f) {
            val head = paneNode().place.height - 300 - 14
            assertTrue("the words need more room: $head", head > 72)
            val words = listOf("Tasks", "Files").map { word(it).fetchSemanticsNode().place }
            assertTrue("$words in $head", words.all { it.top > 0 && it.bottom < head })
            val close = onNode(hasContentDescription("Close")).fetchSemanticsNode().place.center
            assertEquals("the x stays in the middle of it", Offset(400f - 35, 1 + head / 2), close)
        }
}
