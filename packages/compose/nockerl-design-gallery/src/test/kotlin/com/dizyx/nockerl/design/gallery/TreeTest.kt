package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlFile
import com.dizyx.nockerl.design.components.NockerlFileName
import com.dizyx.nockerl.design.components.NockerlFileViewer
import com.dizyx.nockerl.design.components.NockerlPlace
import com.dizyx.nockerl.design.components.NockerlTreeNode
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlBorderOpacity
import com.dizyx.nockerl.design.tokens.NockerlColors
import com.dizyx.nockerl.design.tokens.NockerlTheme
import com.dizyx.nockerl.design.tokens.ThemeMode
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What `NockerlTree` shows, says, opens, and does with a finger, the keys and TalkBack. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class TreeTest {
    private val tree = TreeHarness()

    @Before
    fun host() {
        declareHostActivity()
        tree.reset()
    }

    @Test
    fun `a row is 48 high, and its parts stand so far in as its folders say`() =
        tree.show { _ ->
            val deep = mapOf("packages" to 0f, "garden" to 20f, "garden.ts" to 20f, "notes" to 0f, "README.md" to 0f)
            for ((name, inside) in deep) {
                val row = rowPlace(name)
                assertEquals("$name is 48 high", 48f, row.height, 0.01f)
                assertEquals("$name begins at the edge", 0f, row.left, 0.01f)
                assertEquals("$name is as wide as the tree", 370f, row.right, 0.01f)
                // After 20 for each folder: the arrow (18), 8, the sign (18), 8 again.
                val words = onNodeWithText(name, useUnmergedTree = true).fetchSemanticsNode().place
                assertEquals("$name", inside + 18 + 8 + 18 + 8, words.left, 0.01f)
            }
            assertEquals("package.json", 240f, rowTop("package.json"), 0.01f)
        }

    @Test
    fun `the lines stand in the middle of each 20, and the rows below each other have one`() =
        tree.show { colors ->
            val picture = screenshot()
            val line = colors.divider.compositeOver(colors.chatBg)
            val ground = colors.chatBg.toArgb()
            val top = rowTop("packages").toInt()
            // A row at the top stands in no folder, so it has no line, also above its arrow.
            assertEquals(ground, picture.getPixel(10, top + 2))
            assertEquals(ground, picture.getPixel(10, top + 45))
            val deep = rowTop("garden").toInt()
            assertColorNear("the line", line, Color(picture.getPixel(10, deep + 24)))
            assertEquals("it is 1 wide", ground, picture.getPixel(11, deep + 24))
            assertEquals("and only one stands there", ground, picture.getPixel(42, deep + 24))
            // It runs from the top of its row down to the bottom, and on through the row below it.
            for (y in deep until rowTop("garden.ts").toInt() + 48) {
                assertColorNear("no gap at $y", line, Color(picture.getPixel(10, y)))
            }
        }

    @Test
    fun `a file has no arrow, and all signs of one depth stand below each other`() =
        tree.show { colors ->
            val picture = screenshot()
            val ground = colors.chatBg
            val folder = rowTop("garden").toInt()
            val file = rowTop("garden.ts").toInt()
            // One folder in: the arrow stands between 20 and 38, and the sign between 46 and 64.
            assertTrue("a folder has an arrow", picture.inked(Rect(20f, folder + 2f, 38f, folder + 46f), ground) > 0)
            assertEquals("a file has none", 0, picture.inked(Rect(20f, file + 2f, 38f, file + 46f), ground))
            assertTrue("a folder has a sign", picture.inked(Rect(46f, folder + 2f, 64f, folder + 46f), ground) > 0)
            assertTrue("a file has a sign", picture.inked(Rect(46f, file + 2f, 64f, file + 46f), ground) > 0)
            // Between them, and between the sign and the name, there is nothing.
            for (y in listOf(folder, file)) {
                assertEquals("$y", 0, picture.inked(Rect(38f, y + 2f, 46f, y + 46f), ground))
                assertEquals("$y", 0, picture.inked(Rect(64f, y + 2f, 72f, y + 46f), ground))
            }
        }

    @Test
    fun `the arrow points to the end, and down while the folder is open`() =
        tree.show { colors ->
            val picture = screenshot()
            val ground = colors.chatBg
            val shut = picture.inkBox(Rect(20f, rowTop("garden") + 2f, 38f, rowTop("garden") + 46f), ground)!!
            val open = picture.inkBox(Rect(0f, rowTop("packages") + 2f, 18f, rowTop("packages") + 46f), ground)!!
            assertTrue("closed, so it is taller than wide: $shut", shut.height > shut.width)
            assertTrue("open, so it is wider than high: $open", open.width > open.height)
        }

    @Test
    fun `a name is 14 over 20 in one line, and a long one ends in three dots`() {
        tree.nodes =
            listOf(
                NockerlTreeNode("seal", "the-seal-below-the-wheel-and-the-gasket-of-the-pump-house.ts"),
                NockerlTreeNode("bed", "bed.ts"),
            )
        tree.expanded = emptySet()
        tree.show { _ ->
            val name = onNodeWithText("the-seal", substring = true, useUnmergedTree = true).fetchSemanticsNode()
            val lines = name.lines
            assertEquals(1, lines.lineCount)
            assertEquals(14f, lines.layoutInput.style.fontSize.value, 0.01f)
            assertEquals(20f, lines.layoutInput.style.lineHeight.value, 0.01f)
            assertEquals(
                "as thin as the web has it",
                300,
                lines.layoutInput.style.fontWeight
                    ?.weight,
            )
            assertTrue("it ends in three dots", lines.isLineEllipsized(0))
            // It stops 6 before the end of the row.
            assertEquals(364f, name.place.right, 0.51f)
            // A short one stands whole, and leaves the same 6.
            val short = onNodeWithText("bed.ts", useUnmergedTree = true).fetchSemanticsNode()
            assertEquals(1, short.lines.lineCount)
            assertEquals(false, short.lines.isLineEllipsized(0))
            assertEquals(52f, short.place.left, 0.01f)
            assertTrue(short.place.right < 364f)
        }
    }

    @Test
    fun `everything is the muted gray of a card, also an open folder and the chosen file`() {
        tree.selected = "packages/garden.ts"
        tree.show { colors ->
            val picture = screenshot()
            for (name in listOf("packages", "garden", "garden.ts", "notes")) {
                val top = rowTop(name)
                val (_, ink) = picture.groundAndInk(Rect(2f, top + 2f, 368f, top + 46f))
                assertColorNear(name, colors.onCardMuted, ink)
            }
        }
    }

    @Test
    fun `the chosen file has a thin cyan line around it, and nothing else`() {
        tree.selected = "packages/garden.ts"
        tree.show { colors ->
            val picture = screenshot()
            val top = rowTop("garden.ts").toInt()
            val edge = colors.accentPrimary.copy(alpha = NockerlBorderOpacity.selection).compositeOver(colors.chatBg)
            assertColorNear("at the start", edge, Color(picture.getPixel(0, top + 24)))
            assertColorNear("at the end", edge, Color(picture.getPixel(369, top + 24)))
            assertColorNear("at the top", edge, Color(picture.getPixel(60, top)))
            assertColorNear("at the bottom", edge, Color(picture.getPixel(60, top + 47)))
            // No fill, and no second line: inside it is the plain ground.
            for ((x, y) in listOf(340 to top + 24, 60 to top + 5, 340 to top + 40)) {
                assertEquals("no wash at $x", colors.chatBg, Color(picture.getPixel(x, y)))
            }
            // The other rows have no line at all.
            assertEquals(colors.chatBg, Color(picture.getPixel(0, rowTop("notes").toInt() + 24)))
        }
    }

    @Test
    fun `a tap on a folder opens it with the whole set of open folders, and a tap on a file chooses it`() =
        tree.show { _ ->
            onNodeWithText("garden").performClick()
            waitForIdle()
            assertEquals(listOf(setOf("packages", "packages/garden")), tree.asked)
            // Folders in folders: what was open around it stays open.
            onNodeWithText("bed.ts").assertExists()
            onNodeWithText("bed.ts").performClick()
            waitForIdle()
            assertEquals(listOf("packages/garden/bed.ts"), tree.chose)
            // A second tap closes it again.
            onNodeWithText("garden").performClick()
            waitForIdle()
            assertEquals(setOf("packages"), tree.asked.last())
        }

    @Test
    fun `the place of a chosen file is its whole row, and a window grows out of it`() {
        var viewer by mutableStateOf<NockerlFile?>(null)
        var from by mutableStateOf<NockerlPlace?>(null)
        tree.onChosen = { id, place ->
            from = place
            viewer = NockerlFile(NockerlFileName(id))
        }
        tree.show(beside = { NockerlFileViewer(file = viewer, onDismiss = { viewer = null }, from = from) }) { _ ->
            val row = rowPlace("garden.ts")
            mainClock.autoAdvance = false
            onNodeWithText("garden.ts").performClick()
            val grows = List(15) { frame().edges() }.filterNotNull()
            assertTrue("the window grew", grows.isNotEmpty())
            assertNear("out of the whole row", row, grows.first(), 60f)
            assertTrue("the app heard of it", tree.chose.isNotEmpty())
        }
    }

    @Test
    fun `a row that is not enabled is half as strong and does nothing`() {
        tree.nodes =
            listOf(
                NockerlTreeNode(
                    id = "garden",
                    name = "garden",
                    children = listOf(NockerlTreeNode("bed.ts", "bed.ts")),
                    enabled = false,
                ),
                NockerlTreeNode("seeds", "seeds"),
            )
        tree.expanded = emptySet()
        tree.show { colors ->
            val picture = screenshot()
            val top = rowTop("garden")
            val (_, ink) = picture.groundAndInk(Rect(2f, top + 2f, 368f, top + 46f))
            assertColorNear("half as strong", colors.onCardMuted.copy(alpha = 0.5f).compositeOver(colors.chatBg), ink)
            onNodeWithText("garden").performClick()
            waitForIdle()
            assertEquals("nothing opened", emptyList<Set<String>>(), tree.asked)
            assertEquals("nothing was chosen", emptyList<String>(), tree.chose)
            // The row beside it is as it was.
            onNodeWithText("seeds").performClick()
            waitForIdle()
            assertEquals(listOf("seeds"), tree.chose)
        }
    }

    @Test
    fun `a folder opens below its row, and the row stays where it is`() =
        tree.show { colors ->
            val row = rowTop("garden")
            val below = rowTop("notes")
            mainClock.autoAdvance = false
            onNodeWithText("garden").performClick()
            val ground = colors.chatBg
            var last = below
            val steps = mutableListOf<Float>()
            repeat(30) { step ->
                frame()
                val now = rowTop("notes")
                steps += now - last
                last = now
                assertEquals("the tapped row stands still", row, rowTop("garden"), 0.5f)
                if (step == 0) {
                    // The arrow has begun to turn, and the row below has not gone far.
                    val arrow = screenshot().inkBox(Rect(20f, row + 2f, 38f, row + 46f), ground)!!
                    assertTrue("the arrow is on its way: $arrow", arrow.height >= arrow.width)
                }
            }
            assertEquals("the rows below moved along", below + 48f, last, 0.5f)
            val moves = steps.filter { it != 0f }
            assertTrue("no step upwards: $steps", steps.all { it >= 0f })
            assertTrue("it never jumps the whole row at once: $steps", steps.all { it <= 24f })
            // The steps of one opening do not jolt, which is what a list would show if it stood still and then fell.
            assertTrue("no jolt: $moves", moves.zipWithNext { one, two -> kotlin.math.abs(two - one) }.max() < 33f)
            assertTrue("it opens in several pictures: $moves", moves.size >= 5)
            val arrow = screenshot().inkBox(Rect(20f, row + 2f, 38f, row + 46f), ground)!!
            assertTrue("it points down at the end: $arrow", arrow.width > arrow.height)
        }

    @Test
    fun `a folder in a folder opens below its own row, too`() =
        tree.show { _ ->
            val below = rowTop("garden.ts")
            mainClock.autoAdvance = false
            onNodeWithText("garden").performClick()
            var last = below
            val steps = mutableListOf<Float>()
            repeat(30) {
                frame()
                val now = rowTop("garden.ts")
                steps += now - last
                last = now
                assertEquals("the tapped row stands still", 48f, rowTop("garden"), 0.5f)
            }
            assertEquals("the new row stands below its folder", 96f, rowTop("bed.ts"), 0.5f)
            assertEquals("the rows below moved along", below + 48f, last, 0.5f)
            assertTrue("it never jumps: $steps", steps.all { it in 0f..24f })
            assertTrue("and it opens in several pictures: $steps", steps.count { it != 0f } >= 5)
        }

    @Test
    fun `at the end of a page that has scrolled to its bottom, the tapped row stays where it is`() {
        tree.nodes =
            listOf(
                NockerlTreeNode("beds", "beds", children = listOf(NockerlTreeNode("beds/bed.ts", "bed.ts"))),
                NockerlTreeNode("seeds", "seeds", children = listOf(NockerlTreeNode("seeds/seed.ts", "seed.ts"))),
            )
        tree.expanded = emptySet()
        lateinit var scroll: ScrollState
        showInChat(content = {
            scroll = rememberScrollState()
            Column(Modifier.width(370.dp).height(300.dp).verticalScroll(scroll)) {
                Box(Modifier.height(600.dp))
                tree.Tree()
            }
        }) { _ ->
            runOnIdle { runBlocking { scroll.scrollTo(scroll.maxValue) } }
            waitForIdle()
            val row = rowTop("seeds")
            mainClock.autoAdvance = false
            onNodeWithText("seeds").performClick()
            repeat(30) {
                frame()
                assertEquals("the tapped row never leaves its place", row, rowTop("seeds"), 0.5f)
            }
            assertEquals(setOf("seeds"), tree.asked.last())
            assertTrue("what it opened is below it", rowTop("seed.ts") > row)
        }
    }

    @Test
    fun `an open folder that loads shows the ring and Loading, and an empty one says empty in italics`() {
        tree.nodes = TreeFixtures.MORE
        tree.expanded = setOf("beds", "seeds")
        tree.show { colors ->
            val at = rowTop("beds") + 48f
            val off = rowTop("seeds") + 48f
            val loading = onNodeWithText("Loading…", useUnmergedTree = true).fetchSemanticsNode()
            assertEquals("one row below its folder", at + 14f, loading.place.top, 0.5f)
            assertEquals("where the name of a file would stand", 72f, loading.place.left, 0.01f)
            assertEquals(FontStyle.Normal, loading.lines.layoutInput.style.fontStyle)
            val empty = onNodeWithText("empty", useUnmergedTree = true).fetchSemanticsNode()
            assertEquals(off + 14f, empty.place.top, 0.5f)
            assertEquals(72f, empty.place.left, 0.01f)
            assertEquals(FontStyle.Italic, empty.lines.layoutInput.style.fontStyle)
            // The ring stands where the sign of a file of that folder would stand.
            val picture = screenshot()
            assertTrue(
                "a ring stands there",
                picture.inked(Rect(46f, at + 2f, 64f, at + 46f), colors.chatBg) > 0,
            )
            assertEquals(
                "and nothing of an empty one",
                0,
                picture.inked(Rect(46f, off + 2f, 64f, off + 46f), colors.chatBg),
            )
        }
    }

    @Test
    fun `TalkBack hears each row as one thing, and nothing of the arrow, the sign and the lines`() {
        turnScreenReaderOn()
        tree.selected = "packages/garden.ts"
        tree.show { _ ->
            onNodeWithContentDescription("All files").assertExists()
            assertEquals(
                listOf("packages", "garden", "garden.ts", "notes", "README.md", "package.json"),
                readingOrder(),
            )
            onNodeWithText("packages").assert(hasStateDescription("Expanded"))
            onNodeWithText("garden").assert(hasStateDescription("Collapsed"))
            onNodeWithText("garden.ts").assertIsSelected()
            // A folder says what can be done with it, and a file says nothing of that.
            val actions = onNodeWithText("garden").fetchSemanticsNode().config[SemanticsActions.CustomActions]
            assertEquals(listOf("expand"), actions.map { it.label })
            runOnIdle { actions.single().action() }
            waitForIdle()
            assertEquals("the screen reader opened it", setOf("packages", "packages/garden"), tree.asked.last())
            val open = onNodeWithText("garden").fetchSemanticsNode().config[SemanticsActions.CustomActions]
            assertEquals(listOf("collapse"), open.map { it.label })
            assertTrue(
                "a file has no actions of its own",
                onNodeWithText("bed.ts").fetchSemanticsNode().config.getOrNull(SemanticsActions.CustomActions) == null,
            )
        }
    }

    @Test
    fun `Tab stops once, and the arrows go from row to row across the rows that one can see`() =
        tree.showKeys { _ ->
            runOnIdle { tree.mode?.requestInputMode(InputMode.Keyboard) }
            onNodeWithTag("before").requestFocus()
            press(Key.Tab)
            assertEquals("packages", focusedRow())
            press(Key.DirectionDown)
            assertEquals("garden", focusedRow())
            press(Key.DirectionDown)
            assertEquals("garden.ts", focusedRow())
            press(Key.DirectionUp)
            assertEquals("garden", focusedRow())
            press(Key.MoveEnd)
            assertEquals("package.json", focusedRow())
            press(Key.DirectionDown)
            assertEquals("it stops at the last row", "package.json", focusedRow())
            press(Key.MoveHome)
            assertEquals("packages", focusedRow())
            press(Key.DirectionUp)
            assertEquals("it stops at the first row", "packages", focusedRow())
            // The whole tree is one stop for Tab.
            press(Key.Tab)
            assertEquals("after", focusedRow())
        }

    @Test
    fun `the arrow to the end opens a folder and goes into it, and the other one closes it and climbs out`() =
        tree.showKeys { _ ->
            runOnIdle { tree.mode?.requestInputMode(InputMode.Keyboard) }
            goToRow("notes")
            press(Key.DirectionRight)
            assertEquals("it opened", setOf("packages", "notes"), tree.asked.last())
            assertEquals("notes", focusedRow())
            press(Key.DirectionRight)
            assertEquals("it went into it", "plan.md", focusedRow())
            press(Key.DirectionLeft)
            assertEquals("it climbed out", "notes", focusedRow())
            press(Key.DirectionLeft)
            assertEquals("it closed", setOf("packages"), tree.asked.last())
            assertEquals("notes", focusedRow())
            press(Key.DirectionLeft)
            assertEquals("nothing is around it", "notes", focusedRow())
            // On a file the sideways arrows do nothing, and Enter and the space bar do what a tap does.
            goToRow("README.md")
            press(Key.DirectionRight)
            assertEquals("README.md", focusedRow())
            press(Key.Enter)
            assertEquals(listOf("README.md"), tree.chose)
            press(Key.Spacebar)
            assertEquals(listOf("README.md", "README.md"), tree.chose)
            // The space bar opens a folder, too.
            goToRow("garden")
            press(Key.Spacebar)
            assertEquals(setOf("packages", "packages/garden"), tree.asked.last())
            onNodeWithText("bed.ts").assertExists()
            assertEquals("garden", focusedRow())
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
            press(Key.DirectionLeft)
            assertEquals("the arrow of the start opened it", setOf("packages", "notes"), tree.asked.last())
            press(Key.DirectionLeft)
            assertEquals("plan.md", focusedRow())
            press(Key.DirectionRight)
            assertEquals("notes", focusedRow())
        }

    @Test
    fun `with less motion in the system, a folder is open with the next picture`() {
        tree.expanded = setOf("packages")
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            lateinit var colors: NockerlColors
            setContent {
                NockerlTheme(mode = ThemeMode.DARK) {
                    colors = LocalNockerlColors.current
                    Column(Modifier.fillMaxSize().background(colors.chatBg)) {
                        Box(Modifier.width(370.dp)) { tree.Tree() }
                    }
                }
            }
            waitForIdle()
            val below = rowTop("notes")
            val arrow = Rect(20f, rowTop("garden") + 2f, 38f, rowTop("garden") + 46f)
            mainClock.autoAdvance = false
            onNodeWithText("garden").performClick()
            // One picture, and the folder is open: its rows are there and its arrow points down.
            frame()
            assertEquals("it is open at once", below + 48f, rowTop("notes"), 0.5f)
            val open = screenshot().inkBox(arrow, colors.chatBg)!!
            assertTrue("the arrow points down at once: $open", open.width > open.height)
            // And one picture after the next tap it is closed again.
            onNodeWithText("garden").performClick()
            frame()
            assertEquals("it is closed at once", below, rowTop("notes"), 0.5f)
            val shut = screenshot().inkBox(arrow, colors.chatBg)!!
            assertTrue("the arrow is on its side at once: $shut", shut.height > shut.width)
        }
    }
}
