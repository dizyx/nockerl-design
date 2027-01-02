package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.requestFocus
import com.dizyx.nockerl.design.components.NockerlTreeNode
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The keyboard and the two directions of `NockerlTree`: one stop for Tab, and the arrows from row to row. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class TreeKeyboardTest {
    private val tree = TreeHarness()

    @Before
    fun host() {
        declareHostActivity()
        tree.reset()
    }

    @Test
    fun `Tab stops once, and the arrows go from row to row across the rows that one can see`() =
        tree.showKeys { _ ->
            runOnIdle { tree.mode?.requestInputMode(InputMode.Keyboard) }
            onNodeWithTag("before").requestFocus()
            pressInTree(Key.Tab)
            assertEquals("packages", focusedRow())
            pressInTree(Key.DirectionDown)
            assertEquals("garden", focusedRow())
            pressInTree(Key.DirectionDown)
            assertEquals("garden.ts", focusedRow())
            pressInTree(Key.DirectionUp)
            assertEquals("garden", focusedRow())
            pressInTree(Key.MoveEnd)
            assertEquals("package.json", focusedRow())
            pressInTree(Key.DirectionDown)
            assertEquals("it stops at the last row", "package.json", focusedRow())
            pressInTree(Key.MoveHome)
            assertEquals("packages", focusedRow())
            pressInTree(Key.DirectionUp)
            assertEquals("it stops at the first row", "packages", focusedRow())
            // The whole tree is one stop for Tab.
            pressInTree(Key.Tab)
            assertEquals("after", focusedRow())
        }

    @Test
    fun `the arrow to the end opens a folder and goes into it, and the other one closes it and climbs out`() =
        tree.showKeys { _ ->
            runOnIdle { tree.mode?.requestInputMode(InputMode.Keyboard) }
            goToRow("notes")
            pressInTree(Key.DirectionRight)
            assertEquals("it opened", setOf("packages", "notes"), tree.asked.last())
            assertEquals("notes", focusedRow())
            pressInTree(Key.DirectionRight)
            assertEquals("it went into it", "plan.md", focusedRow())
            pressInTree(Key.DirectionLeft)
            assertEquals("it climbed out", "notes", focusedRow())
            pressInTree(Key.DirectionLeft)
            assertEquals("it closed", setOf("packages"), tree.asked.last())
            assertEquals("notes", focusedRow())
            pressInTree(Key.DirectionLeft)
            assertEquals("nothing is around it", "notes", focusedRow())
            // On a file the sideways arrows do nothing, and Enter and the space bar do what a tap does.
            goToRow("README.md")
            pressInTree(Key.DirectionRight)
            assertEquals("README.md", focusedRow())
            pressInTree(Key.Enter)
            assertEquals(listOf("README.md"), tree.chose)
            pressInTree(Key.Spacebar)
            assertEquals(listOf("README.md", "README.md"), tree.chose)
            // The space bar opens a folder, too.
            goToRow("garden")
            pressInTree(Key.Spacebar)
            assertEquals(setOf("packages", "packages/garden"), tree.asked.last())
            onNodeWithText("bed.ts").assertExists()
            assertEquals("garden", focusedRow())
        }

    @Test
    fun `the keys stop on a row that is not enabled, and do nothing there`() {
        tree.nodes =
            listOf(
                NockerlTreeNode("bed.ts", "bed.ts"),
                NockerlTreeNode("seal.ts", "seal.ts", enabled = false),
                NockerlTreeNode("wheel.ts", "wheel.ts"),
            )
        tree.expanded = emptySet()
        tree.showKeys { _ ->
            runOnIdle { tree.mode?.requestInputMode(InputMode.Keyboard) }
            goToRow("bed.ts")
            pressInTree(Key.DirectionDown)
            assertEquals("the row that nobody can use has the keyboard", "seal.ts", focusedRow())
            pressInTree(Key.Enter)
            assertEquals("and there it does nothing", emptyList<String>(), tree.chose)
            pressInTree(Key.DirectionDown)
            assertEquals("wheel.ts", focusedRow())
        }
    }

    @Test
    fun `from right to left everything is mirrored, and the two sideways arrows are swapped`() =
        tree.showKeys(isMirrored = true) { colors ->
            val words = onNodeWithText("packages", useUnmergedTree = true).fetchSemanticsNode().place
            assertEquals("the name ends 52 before the end", 370f - 52f, words.right, 0.01f)
            // The line of a row one folder in stands at the other side.
            val picture = screenshot()
            val line = colors.divider.compositeOver(colors.chatBg)
            val top = rowTop("garden").toInt()
            assertColorNear("the line", line, Color(picture.getPixel(359, top + 24)))
            assertEquals("and nowhere at the start", colors.chatBg.toArgb(), picture.getPixel(10, top + 24))
            // It points to the start of the words, so it is taller than wide while the folder is closed.
            val shut = picture.inkBox(Rect(352f, top + 2f, 370f, top + 46f), colors.chatBg)!!
            assertTrue("taller than wide: $shut", shut.height > shut.width)
            runOnIdle { tree.mode?.requestInputMode(InputMode.Keyboard) }
            goToRow("notes")
            pressInTree(Key.DirectionLeft)
            assertEquals("the arrow of the start opened it", setOf("packages", "notes"), tree.asked.last())
            pressInTree(Key.DirectionLeft)
            assertEquals("plan.md", focusedRow())
            pressInTree(Key.DirectionRight)
            assertEquals("notes", focusedRow())
        }
}
