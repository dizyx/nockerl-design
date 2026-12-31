package com.dizyx.nockerl.design.gallery

import android.graphics.Bitmap
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performFirstLinkClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipe
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFile
import com.dizyx.nockerl.design.components.NockerlFileContent
import com.dizyx.nockerl.design.components.NockerlFileName
import com.dizyx.nockerl.design.components.NockerlFileViewer
import com.dizyx.nockerl.design.components.NockerlPlace
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.appendNockerlFileLink
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowInstrumentation

/** A file in the window that is a page to read, with its code behind it. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class FilePageTest {
    private var open by mutableStateOf<NockerlFileName?>(null)
    private var from by mutableStateOf<NockerlPlace?>(null)

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it opens as a page, and both ways to see it keep their place`() =
        showOpen {
            onNodeWithText("Preview").assertIsSelected()
            onNodeWithText("Words 1").assertIsDisplayed()
            val before = top("Words 40")
            scroll()
            val place = top("Words 40")
            assertTrue("it has scrolled from $before to $place", place < before - 300)
            onNodeWithText("Code").performClick()
            waitForIdle()
            onNodeWithText("Line 1\n", substring = true).assertIsDisplayed()
            assertTrue("nobody finds the page meanwhile", isGone("Words 40"))
            scroll()
            assertTrue("the first lines are gone", isGone("Line 1\n"))
            onNodeWithText("Preview").performClick()
            waitForIdle()
            assertEquals("the page is where it was", place, top("Words 40"), 0.5f)
            onNodeWithText("Code").performClick()
            waitForIdle()
            assertTrue("and the code, too", isGone("Line 1\n"))
        }

    @Test
    fun `with a line behind its name it opens as code, and what somebody has chosen stays for the next file`() =
        showOpen(NockerlFileName("notes/pump.md", 12)) {
            onNodeWithText("Code").assertIsSelected()
            onNodeWithText("Preview").performClick()
            open = NockerlFileName("notes/parts.md", 3)
            waitForIdle()
            onNodeWithText("Preview").assertIsSelected()
            open = NockerlFileName("garden.toml")
            waitForIdle()
            onNodeWithText("Line 1\n", substring = true).assertIsDisplayed()
            assertTrue("there is only one way to see this one", isGone("Preview"))
        }

    @Test
    fun `a name in the page leads on in the same window, and that goes back into the first name`() =
        showOpen {
            val name = onNodeWithText("See", substring = true).fetchSemanticsNode().boundsInRoot
            onNodeWithText("The parts", substring = true).performFirstLinkClick()
            waitForIdle()
            onNodeWithText("parts.md, notes").assertIsDisplayed()
            onNodeWithText("Preview").assertIsSelected()
            assertEquals("the same window", 2, windows())
            mainClock.autoAdvance = false
            onNodeWithContentDescription("Close").performTouchInput { down(center).also { up() } }
            val shrinks = List(60) { frame().edges() }.filterNotNull()
            assertTrue("$name, ${shrinks.last()}", name.overlaps(shrinks.last()) && shrinks.last().height < 60)
        }

    @Test
    fun `the keys move whatever one sees, unless somebody has chosen that at the head with them`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        showOpen {
            val page = onNodeWithContentDescription("pump.md")
            page.assertIsFocused()
            page.performKeyInput { pressKey(Key.PageDown) }
            waitForIdle()
            assertTrue("the page has moved", isGone("Words 1"))
            onNodeWithText("Code").performTouchInput { down(center).also { up() } }
            waitForIdle()
            onNode(hasContentDescription("pump.md") and isFocused()).performKeyInput { pressKey(Key.PageDown) }
            waitForIdle()
            assertTrue("the code has moved", isGone("Line 1\n"))
            val preview = onNodeWithText("Preview")
            preview.requestFocus()
            preview.performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            preview.assertIsSelected().assertIsFocused()
            onNodeWithText("Code").assertIsNotSelected()
        }
    }

    @Test
    @Config(qualifiers = "w1280dp-h800dp-mdpi")
    fun `with much room it is 720 wide, and a line comes below the head when it has left its beginning`() =
        showOpen {
            val words = onNodeWithText("Words 1").fetchSemanticsNode().boundsInRoot
            assertEquals("in the middle", (1280f - 720) / 2, words.left, 0.5f)
            // The window has 24 free around it and a line of 1, and its head is 72 high.
            val below = Offset(300f, 24f + 1 + 72)
            val before = screen().at(below)
            scroll()
            assertNotEquals("a line", before, screen().at(below))
            touch { swipe(Offset(600f, 300f), Offset(600f, 780f), 60) }
            waitForIdle()
            assertEquals("and none again", before, screen().at(below))
        }

    private fun showOpen(
        name: NockerlFileName = PUMP,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = { Chat(name) }) {
        onNodeWithText("See", substring = true).performFirstLinkClick()
        waitForIdle()
        then()
    }

    @Composable
    private fun Chat(name: NockerlFileName) {
        Box(Modifier.padding(start = 20.dp, top = 120.dp)) { Leads("See ", name) }
        NockerlFileViewer(
            file = open?.let { NockerlFile(it, contentOf(it)) },
            onDismiss = { open = null },
            from = from,
        )
    }

    private fun contentOf(name: NockerlFileName): NockerlFileContent {
        val lines = (1..200).joinToString("\n") { "Line $it" }
        if (!name.path.endsWith(".md")) return NockerlFileContent.Text(lines)
        return NockerlFileContent.Text(lines) {
            Column {
                Leads("The parts are in ", NockerlFileName("notes/parts.md"))
                for (n in 1..60) Text("Words $n", Modifier.padding(bottom = 20.dp))
            }
        }
    }

    /** Words with the name of a file that opens. */
    @Composable
    private fun Leads(
        words: String,
        to: NockerlFileName,
    ) {
        val text =
            buildAnnotatedString {
                append(words)
                appendNockerlFileLink(to) { place ->
                    from = place
                    open = to
                }
            }
        NockerlProseText(text)
    }

    private fun ComposeUiTest.scroll() = touch { swipe(Offset(200f, 700f), Offset(200f, 200f), 400) }

    private fun ComposeUiTest.touch(what: TouchInjectionScope.() -> Unit) {
        onAllNodes(isRoot())[1].performTouchInput(what)
        waitForIdle()
    }

    private fun ComposeUiTest.top(words: String): Float = onNodeWithText(words).fetchSemanticsNode().positionInRoot.y

    private fun Bitmap.at(place: Offset): Int = getPixel(place.x.toInt(), place.y.toInt())

    /** Whether nobody can see these words. */
    private fun ComposeUiTest.isGone(words: String): Boolean =
        onAllNodes(hasText(words, substring = words.endsWith("\n")))
            .fetchSemanticsNodes()
            .none { it.boundsInRoot != Rect.Zero }

    private companion object {
        val PUMP = NockerlFileName("notes/pump.md")
    }
}
