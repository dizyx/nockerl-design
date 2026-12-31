package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlRunsOn
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The page of a project in a window with room for a pane beside the chat. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w1280dp-h800dp-mdpi")
class ProjectPageTest {
    private val app = GreenhousePage()

    @Before
    fun host() = declareHostActivity()

    private fun show(
        garden: Garden = Garden(),
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = { garden.App { app.Page() } }) { then() }

    private fun ComposeUiTest.goes(frames: Int = 1) =
        repeat(frames) {
            waitForIdle()
            mainClock.advanceTimeByFrame()
            waitForIdle()
        }

    private fun ComposeUiTest.word(name: String) =
        onNode(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Tab) and hasText(name))

    @Test
    fun `the tasks stand beside the chat, and nothing of that moves in`() {
        app.tool = "tasks"
        showInChat(content = { Garden().App { app.Page() } }) {
            // 400 wide, with 16 around it. The chat begins behind the strip of the line.
            assertEquals(Rect(864f, 16f, 1264f, 16f + 72 + 300 + 14), paneNode().place)
            assertEquals(Rect(76f, 0f, 848f, 800f), chatPlace())
            assertEquals("they only stand in one of the two", emptyList<String>(), inPill())
            assertEquals("the first message begins below the pill", (26 + 65 + 16).dp, app.top)
        }
    }

    @Test
    @Config(qualifiers = "w1440dp-h800dp-mdpi")
    fun `in a wider window it is a little wider`() {
        app.tool = "tasks"
        show(Garden(1440, 800)) {
            assertEquals(984f to 1424f, paneNode().place.left to paneNode().place.right)
            assertEquals(968f, chatPlace().right)
        }
    }

    @Test
    fun `the x puts it away, and what stood there is in the pill again`() {
        app.tool = "tasks"
        show {
            mainClock.autoAdvance = false
            onNode(hasContentDescription("Close")).performClick()
            val seen =
                List(5) {
                    goes()
                    onNodeWithTag("tasks", useUnmergedTree = true).fetchSemanticsNode().place to chatPlace().right
                }
            assertEquals("nothing in it breaks into other lines", setOf(374f), seen.map { it.first.width }.toSet())
            assertTrue("the chat gets that room: $seen", seen.first().second < seen.last().second)
            assertTrue("never above each other: $seen", seen.all { (tasks, chat) -> tasks.left > chat })
            assertFalse("nobody hears of it any more", isPaneThere())
            goes(frames = 60)
            onNodeWithTag("tasks", useUnmergedTree = true).assertDoesNotExist()
            assertEquals(listOf("tool null"), app.heard)
            assertEquals(1280f to listOf("Tasks", "Files"), chatPlace().right to inPill())
            toolButton("Files").performClick()
            goes(frames = 90)
            assertEquals(listOf("tool null", "tool files"), app.heard)
            assertEquals(16f + 72 + 120 + 14 to emptyList<String>(), paneNode().place.bottom to inPill())
            assertEquals("the chat makes room", 848f, chatPlace().right)
        }
    }

    @Test
    fun `the chat always keeps 480, so the pane gives way when the names come out`() {
        app.tool = "tasks"
        show {
            onNode(hasText("Greenhouse")).performClick()
            rests()
            assertEquals(400f to 880f, chatPlace().left to chatPlace().right)
            assertEquals(896f to 1264f, paneNode().place.left to paneNode().place.right)
        }
    }

    @Test
    fun `a second page needs its room, and when that goes, the pane is there again`() {
        app.tool = "tasks"
        val garden = Garden()
        showInChat(content = { garden.App { if (it == "greenhouse") app.Page() } }) {
            garden.beside = "inbox"
            rests()
            assertFalse(isPaneThere())
            assertEquals(listOf("Tasks", "Files"), inPill())
            assertEquals("one card at the end, and never two", 1280f - 16 - 560 - 16, chatPlace().right)
            garden.beside = null
            rests()
            assertTrue(isPaneThere())
            assertEquals(emptyList<String>() to emptyList<String>(), inPill() to app.heard)
        }
    }

    @Test
    fun `a second page that is there from the beginning leaves no room for it, and nothing moves`() {
        app.tool = "tasks"
        val garden = Garden().apply { beside = "inbox" }
        showInChat(content = { garden.App { if (it == "greenhouse") app.Page() } }) {
            assertFalse(isPaneThere())
            assertEquals(1280f - 16 - 560 - 16, chatPlace().right)
        }
    }

    @Test
    fun `another session changes the chat, and the pill stays where it is`() =
        show {
            mainClock.autoAdvance = false
            val before = onNode(hasContentDescription("Main", substring = true)).fetchSemanticsNode().place
            onNode(hasContentDescription("PM", substring = true)).performClick()
            goes(frames = 3)
            assertEquals(listOf("opens pm"), app.heard)
            for (session in listOf("main", "pm")) onNodeWithTag("chat $session").assertExists()
            val now = onNode(hasContentDescription("Main", substring = true)).fetchSemanticsNode().place
            assertEquals(before, now)
            goes(frames = 40)
            onNodeWithTag("chat main").assertDoesNotExist()
            assertEquals(76f, chatPlace("pm").left)
        }

    @Test
    fun `it stands free of the bars of the system, as the second page of a line does`() {
        app.tool = "tasks"
        app.insets = WindowInsets(top = 24.dp, bottom = 48.dp)
        val garden = Garden().apply { insets = app.insets }
        showInChat(content = { garden.App { app.Page() } }) {
            assertEquals("the pane begins below the clock", 24f, paneNode().place.top)
            assertEquals("the chat goes on behind it", Rect(76f, 0f, 848f, 800f), chatPlace())
            assertEquals("and its first message begins below the pill", (24 + 26 + 65 + 16).dp, app.top)
            keyboard(500)
            assertEquals("the keyboard takes some of its room", 800f - 500 - 16, paneNode().place.bottom)
        }
    }

    @Test
    fun `the first message begins below the pill, also with large letters and with a label at its lower edge`() {
        for (letters in listOf(1f, 1.3f, 2f)) {
            for (model in listOf(null, "Large 2.1")) {
                val runsOn = model?.let { NockerlRunsOn(it) }
                app.sessions = GreenhouseSessions.map { if (it.id == "main") it.copy(runsOn = runsOn) else it }
                showInChat(fontScale = letters, content = { Garden().App { app.Page() } }) {
                    val chip = onNode(hasContentDescription("Main", substring = true)).fetchSemanticsNode().place
                    val label = model?.let { onNode(hasText(it)).fetchSemanticsNode().place }
                    val end = label?.bottom ?: (chip.bottom + 8 + 1.5f)
                    assertEquals("$letters, $model", end + 16, app.top.value, 1f)
                }
            }
        }
    }

    @Test
    fun `the keyboard goes with a tool from the pill into the pane, and back`() =
        show {
            enterByKeys(app, toolButton("Files"))
            rests()
            word("Files").assertIsFocused()
            enterByKeys(app, onNode(hasContentDescription("Close")))
            rests()
            toolButton("Files").assertIsFocused()
        }
}
