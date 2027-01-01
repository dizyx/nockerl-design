package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlCodeBlockSize
import com.dizyx.nockerl.design.components.NockerlDiff
import com.dizyx.nockerl.design.components.NockerlDiffKind
import com.dizyx.nockerl.design.components.NockerlDiffLine
import com.dizyx.nockerl.design.components.NockerlFile
import com.dizyx.nockerl.design.components.NockerlFileChange
import com.dizyx.nockerl.design.components.NockerlFileContent
import com.dizyx.nockerl.design.components.NockerlFileName
import com.dizyx.nockerl.design.components.NockerlFileViewer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** A file that has changed in `NockerlFileViewer`, and `NockerlDiff` as a page (`NockerlCodeBlockSize.PAGE`). */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w852dp-h883dp-mdpi")
class FileChangeTest {
    private var open by mutableStateOf<NockerlFile?>(null)

    @Before
    fun host() {
        declareHostActivity()
        open = null
    }

    @Test
    fun `changed file opens with Change, copies new text from both views, and line behind name opens Code`() {
        open =
            NockerlFile(
                name = NockerlFileName("src/pump.ts"),
                change = NockerlFileChange(ChangesFixtures.BEFORE, ChangesFixtures.AFTER),
            )
        show {
            onNodeWithText("Change").assertIsSelected()
            onNodeWithText("Code").assertIsDisplayed()
            onNodeWithText("pump.ts, src, 2 new lines, 1 old line").assertIsDisplayed()
            onNodeWithText("New: 2", substring = true).assertIsDisplayed()
            onNodeWithContentDescription("Copy").performClick()
            waitForIdle()
            assertEquals(ChangesFixtures.AFTER, copied())

            onNodeWithText("Code").performClick()
            mainClock.advanceTimeBy(2_500)
            waitForIdle()
            onNodeWithText("Code").assertIsSelected()
            onNodeWithContentDescription("Copy").performClick()
            waitForIdle()
            assertEquals(ChangesFixtures.AFTER, copied())

            // Chosen view stays for the next file until the window closes.
            open = NockerlFile(NockerlFileName("src/lid.ts"), change = NockerlFileChange("a\n", "b\n"))
            waitForIdle()
            onNodeWithText("Code").assertIsSelected()

            open = null
            waitForIdle()
            open = NockerlFile(NockerlFileName("src/lid.ts"), change = NockerlFileChange("a\n", "b\n"))
            waitForIdle()
            onNodeWithText("Change").assertIsSelected()

            // A line behind the name opens Code at that line.
            open = null
            waitForIdle()
            open =
                NockerlFile(
                    name = NockerlFileName("src/pump.ts", line = 2),
                    change = NockerlFileChange(ChangesFixtures.BEFORE, ChangesFixtures.AFTER),
                )
            waitForIdle()
            onNodeWithText("Code").assertIsSelected()
        }
    }

    @Test
    fun `a Markdown file that has changed has Change, Preview, and Code`() {
        open =
            NockerlFile(
                name = NockerlFileName("notes/pump.md"),
                content = NockerlFileContent.Text("# The pump\n") { Text("The pump page") },
                change = NockerlFileChange("# The lid\n", "# The pump\n"),
            )
        show {
            onNodeWithText("Change").assertIsSelected()
            onNodeWithText("Preview").assertIsDisplayed()
            onNodeWithText("Code").assertIsDisplayed()
            onNodeWithText("pump.md, notes, 1 new line, 1 old line").assertIsDisplayed()
            onNodeWithText("Preview").performClick()
            waitForIdle()
            onNodeWithText("Preview").assertIsSelected()
            onNodeWithText("The pump page").assertIsDisplayed()
        }
    }

    @Test
    fun `a new file says new file and opens as always, and one that is gone has only its change`() {
        open = NockerlFile(NockerlFileName("src/pump.ts"), change = NockerlFileChange(after = ChangesFixtures.AFTER))
        show {
            onNodeWithText("pump.ts, src, new file").assertIsDisplayed()
            onAllNodes(hasText("Change")).assertCountEquals(0)
            onNodeWithText("four", substring = true).assertIsDisplayed()

            open =
                NockerlFile(
                    name = NockerlFileName("notes/pump.md"),
                    content = NockerlFileContent.Text("# The pump\n") { Text("The pump page") },
                    change = NockerlFileChange(after = "# The pump\n"),
                )
            waitForIdle()
            onNodeWithText("Preview").assertIsSelected()
            onNodeWithText("pump.md, notes, new file").assertIsDisplayed()
            onAllNodes(hasText("Change")).assertCountEquals(0)

            open = null
            waitForIdle()
            open =
                NockerlFile(NockerlFileName("src/lid.ts"), change = NockerlFileChange(before = ChangesFixtures.BEFORE))
            waitForIdle()
            onAllNodes(hasText("Change")).assertCountEquals(0)
            onAllNodes(hasText("Code")).assertCountEquals(0)
            onNodeWithText("lid.ts, src, 3 old lines").assertIsDisplayed()
            onNodeWithText("Old: one", substring = true).assertIsDisplayed()
            onNodeWithContentDescription("Copy").performClick()
            waitForIdle()
            assertEquals(ChangesFixtures.BEFORE, copied())
        }
    }

    @Test
    fun `while the change loads, nobody sees the code or the picture first`() {
        open =
            NockerlFile(
                name = NockerlFileName("src/pump.ts"),
                content = NockerlFileContent.Text(ChangesFixtures.AFTER),
                change = NockerlFileChange(),
            )
        show {
            onAllNodes(hasContentDescription("Loading pump.ts")).assertCountEquals(1)
            onAllNodes(hasText("four", substring = true)).assertCountEquals(0)
            onAllNodes(hasText("Change")).assertCountEquals(0)

            open = open!!.copy(change = NockerlFileChange(ChangesFixtures.BEFORE, ChangesFixtures.AFTER))
            waitForIdle()
            onAllNodes(hasContentDescription("Loading pump.ts")).assertCountEquals(0)
            onNodeWithText("Change").assertIsSelected()
            onNodeWithText("New: 2", substring = true).assertIsDisplayed()

            // A drawing with a loading change waits too and does not show the picture first.
            open =
                NockerlFile(
                    name = NockerlFileName("pictures/pump.svg"),
                    content = NockerlFileContent.Picture { Text("SVG image") },
                    change = NockerlFileChange(),
                )
            waitForIdle()
            onAllNodes(hasText("SVG image")).assertCountEquals(0)
            onAllNodes(hasContentDescription("Loading pump.svg")).assertCountEquals(1)
        }
    }

    @Test
    fun `when there is nothing to compare it says why, and pre-compared lines work`() {
        open =
            NockerlFile(
                NockerlFileName("data/all.json"),
                change = NockerlFileChange(why = "This file is larger than 1 MB."),
            )
        show {
            onNodeWithText("Nothing to compare").assertIsDisplayed()
            onNodeWithText("This file is larger than 1 MB.").assertIsDisplayed()
            onNodeWithText("Copy its path").assertIsDisplayed()
            onAllNodes(hasContentDescription("Copy")).assertCountEquals(0)

            open =
                NockerlFile(
                    name = NockerlFileName("src/pump.ts"),
                    change =
                        NockerlFileChange(
                            lines =
                                listOf(
                                    NockerlDiffLine(NockerlDiffKind.SAME, "one"),
                                    NockerlDiffLine(NockerlDiffKind.ADDED, "two"),
                                ),
                        ),
                )
            waitForIdle()
            onNodeWithText("pump.ts, src, 1 new line").assertIsDisplayed()
            onNodeWithText("New: two", substring = true).assertIsDisplayed()
            onNodeWithContentDescription("Copy").performClick()
            waitForIdle()
            assertEquals("one\ntwo", copied())
        }
    }

    @Test
    fun `NockerlDiff with PAGE fills its place without a head and without an edge`() =
        showInChat(content = {
            Box(Modifier.width(400.dp).height(300.dp).testTag("host")) {
                NockerlDiff(
                    before = ChangesFixtures.BEFORE,
                    after = ChangesFixtures.AFTER,
                    path = "src/pump.ts",
                    size = NockerlCodeBlockSize.PAGE,
                )
            }
        }) { colors ->
            val host = onNodeWithTag("host").fetchSemanticsNode().place
            assertEquals(400f to 300f, host.width to host.height)
            // No header bar showing the filename.
            onAllNodes(hasText("pump.ts", substring = true)).assertCountEquals(0)
            onNodeWithText("New: 2", substring = true).assertIsDisplayed()
            onNodeWithContentDescription("Copy code").performClick()
            waitForIdle()
            assertEquals(ChangesFixtures.AFTER, copied())
            // No border around the bottom/side edges: pixel at bottom-left is pure canvasAlt.
            val pic = screenshot()
            assertEquals(colors.canvasAlt, Color(pic.getPixel(0, 299)))
        }

    @Test
    fun `in RTL the file name in the head keeps its ending at the right`() {
        open =
            NockerlFile(
                name = NockerlFileName("packages/garden/src/pump/wheel.ts"),
                change = NockerlFileChange(ChangesFixtures.BEFORE, ChangesFixtures.AFTER),
            )
        showInChat(content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                NockerlFileViewer(file = open, onDismiss = { open = null })
            }
        }) {
            val stem = onAllNodes(hasText("wheel"), useUnmergedTree = true).fetchSemanticsNodes().first().place
            val ending = onAllNodes(hasText(".ts"), useUnmergedTree = true).fetchSemanticsNodes().first().place
            assertTrue("stem $stem stands left of ending $ending", stem.right <= ending.left + 0.5f)
        }
    }

    private fun show(then: ComposeUiTest.() -> Unit) =
        showInChat(content = {
            NockerlFileViewer(file = open, onDismiss = { open = null })
        }) { then() }

    private fun copied(): String? {
        val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
        return clipboard.primaryClip
            ?.getItemAt(0)
            ?.text
            ?.toString()
    }
}
