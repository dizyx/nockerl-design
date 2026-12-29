package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.material3.Text
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlAgentTranscriptPanel
import com.dizyx.nockerl.design.components.NockerlTranscriptItem
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The round button that leads back to the newest row. One dp is one pixel. */
@Suppress("DEPRECATION")
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h640dp-mdpi")
class TranscriptPanelTest {
    private val list = LazyListState()
    private val button = hasContentDescription("Jump to latest")

    @Before
    fun host() = declareHostActivity()

    /** Twenty rows. The last one is higher than the others, so one sees its beginning long before its end. */
    private fun show(then: ComposeUiTest.() -> Unit) =
        showInChat(content = {
            val rows =
                List(20) { row ->
                    NockerlTranscriptItem("$row") {
                        Text("Row $row", Modifier.fillMaxWidth().height(if (row == 19) 400.dp else 80.dp))
                    }
                }
            NockerlAgentTranscriptPanel(rows, Modifier.fillMaxWidth().height(600.dp), list, autoFollow = false)
        }) { then() }

    private fun ComposeUiTest.isThere() = onAllNodes(button).fetchSemanticsNodes().isNotEmpty()

    /** Where its upper edge is in each of so many pictures, or nothing when it isn't there. */
    private fun ComposeUiTest.way(): List<Float?> =
        List(20) {
            frame()
            if (isThere()) onNode(button).fetchSemanticsNode().place.top else null
        }

    @Test
    fun `it stands in the middle above the end, and a tap leads to the end`() =
        show {
            val place = onNode(button).fetchSemanticsNode().place
            assertEquals(221.5f, place.center.x, 0.6f)
            assertEquals("8 are free below it", 592f, place.bottom, 0.1f)
            onNode(button).performTouchInput { click() }
            waitForIdle()
            assertFalse("the list is at its end", list.canScrollForward)
            assertFalse("nobody needs it any more", isThere())
        }

    @Test
    fun `it goes down into the chat, and comes up from there`() =
        show {
            mainClock.autoAdvance = false
            runOnIdle { list.requestScrollToItem(19) }
            val goes = way()
            val down = goes.filterNotNull()
            assertTrue("one sees it go: $goes", down.distinct().size > 4)
            assertTrue("down: $goes", down.zipWithNext().all { (one, next) -> next >= one })
            assertEquals("and it is gone: $goes", null, goes.last())
            runOnIdle { list.requestScrollToItem(0) }
            val comes = way()
            val up = comes.filterNotNull()
            assertTrue("one sees it come: $comes", up.distinct().size > 4)
            assertTrue("up: $comes", up.zipWithNext().all { (one, next) -> next <= one })
            assertEquals("and it stands there: $comes", 552f, up.last(), 0.1f)
        }
}
