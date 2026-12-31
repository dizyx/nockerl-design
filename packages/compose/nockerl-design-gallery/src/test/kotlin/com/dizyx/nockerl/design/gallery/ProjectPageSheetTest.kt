package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeDown
import androidx.compose.ui.unit.dp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The tasks and the files of a project in a window without room for a pane: they come from below. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w800dp-h1280dp-mdpi")
class ProjectPageSheetTest {
    private val app = GreenhousePage()

    @Before
    fun host() = declareHostActivity()

    private fun show(
        garden: Garden = Garden(800, 1280),
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = { garden.App { app.Page() } }) { then() }

    private fun ComposeUiTest.word(name: String) =
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Tab) and hasText(name))

    private fun ComposeUiTest.isThere(tool: String) = onAllNodes(hasTag(tool)).fetchSemanticsNodes().isNotEmpty()

    private fun hasTag(tag: String) = SemanticsMatcher.expectValue(SemanticsProperties.TestTag, tag)

    @Test
    fun `it only comes when somebody asks for it, and goes when he pulls it down`() {
        app.tool = "tasks"
        show {
            assertFalse("nobody has asked", isThere("tasks"))
            assertEquals(listOf("Tasks", "Files"), inPill())
            toolButton("Tasks").performClick()
            rests()
            assertTrue("now he has", isThere("tasks"))
            word("Tasks").assertIsSelected()
            onNode(hasContentDescription("Close")).assertDoesNotExist()
            val page = onNodeWithTag("tasks").fetchSemanticsNode()
            assertEquals("it stands in the middle, and has 640 at most", 640f - 24, page.size.width.toFloat())
            assertEquals("and at the lower end", 1280f, page.positionOnScreen.y + page.size.height)
            word("Tasks").performTouchInput { swipeDown(startY = 0f, endY = 700f) }
            rests()
            assertFalse(isThere("tasks"))
            assertEquals(listOf("tool tasks", "tool null"), app.heard)
        }
    }

    @Test
    fun `a word in it leads to the files, and the system goes back one step after the other`() =
        show {
            toolButton("Tasks").performClick()
            rests()
            word("Files").performClick()
            rests()
            assertTrue(isThere("files") && !isThere("tasks"))
            app.back = "Files"
            waitForIdle()
            runOnIdle { app.system.onBackPressed() }
            rests()
            assertEquals("first out of what is open in there", listOf("tool tasks", "tool files", "back"), app.heard)
            assertTrue(isThere("files"))
            runOnIdle { app.system.onBackPressed() }
            rests()
            assertEquals("and then it goes", listOf("tool tasks", "tool files", "back", "tool null"), app.heard)
            assertFalse(isThere("files"))
        }

    @Test
    fun `the app can bring it, and take it away again`() =
        show {
            app.tool = "files"
            rests()
            assertTrue(isThere("files"))
            mainClock.autoAdvance = false
            app.tool = null
            waitForIdle()
            repeat(4) { mainClock.advanceTimeByFrame() }
            waitForIdle()
            assertTrue("it goes, and is not gone at once", isThere("files"))
            mainClock.autoAdvance = true
            rests()
            assertFalse(isThere("files"))
            assertEquals("the app has done that itself", emptyList<String>(), app.heard)
        }

    @Test
    fun `it is never higher than most of the window`() {
        app.high = 5000.dp
        show {
            toolButton("Files").performClick()
            rests()
            val head = word("Files").fetchSemanticsNode()
            // Its words begin 14 below the top of the sheet.
            assertEquals(1280f * 0.2f + 14, head.positionOnScreen.y, 1f)
        }
    }

    @Test
    @Config(qualifiers = "w1280dp-h800dp-mdpi")
    fun `a window that gets smaller takes the pane away, and brings nothing in its place`() {
        app.tool = "tasks"
        val garden = Garden()
        show(garden) {
            assertTrue(isPaneThere())
            garden.size = 1000 to 800
            rests()
            assertFalse(isPaneThere() || isThere("tasks"))
            assertEquals(listOf("Tasks", "Files"), inPill())
            garden.size = 1280 to 800
            rests()
            assertTrue(isPaneThere())
        }
    }
}
