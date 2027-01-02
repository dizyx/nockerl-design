package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasStateDescription
import androidx.compose.ui.test.isFocused
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlChangedFile
import com.dizyx.nockerl.design.components.NockerlChanges
import com.dizyx.nockerl.design.components.NockerlFile
import com.dizyx.nockerl.design.components.NockerlFileChange
import com.dizyx.nockerl.design.components.NockerlFileName
import com.dizyx.nockerl.design.components.NockerlFileViewer
import com.dizyx.nockerl.design.components.NockerlPlace
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What `NockerlChanges` shows, says, opens, and handles with keys, narrow screens, large letters and RTL. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class ChangesTest {
    private var files by mutableStateOf<List<NockerlChangedFile>>(emptyList())
    private var open by mutableStateOf<String?>(null)
    private val opened = mutableListOf<Pair<String, NockerlPlace>>()

    @Before
    fun host() {
        declareHostActivity()
        opened.clear()
        open = null
    }

    @Test
    fun `without files there is nothing, before and after`() {
        files = emptyList()
        showInChat(content = {
            Box(Modifier.testTag("wrap")) { NockerlChanges(files, onOpen = { id, p -> opened += id to p }) }
        }) {
            assertEquals(0f, onNodeWithTag("wrap").fetchSemanticsNode().place.height)
            files = ChangesFixtures.SAMPLE
            waitForIdle()
            assertTrue(onNodeWithTag("wrap").fetchSemanticsNode().place.height > 200f)
            files = emptyList()
            waitForIdle()
            assertEquals(0f, onNodeWithTag("wrap").fetchSemanticsNode().place.height)
        }
    }

    @Test
    fun `the sum counts all files and lines in one sentence, and a zero is left out`() {
        files = ChangesFixtures.SAMPLE
        showInChat(content = { NockerlChanges(files, onOpen = { _, _ -> }) }) {
            onNodeWithContentDescription("5 files changed, 222 new lines, 89 old lines").assertIsDisplayed()
            files = listOf(NockerlChangedFile(path = "a.ts", removed = 1))
            waitForIdle()
            onNodeWithContentDescription("1 file changed, 1 old line").assertIsDisplayed()
            files =
                listOf(NockerlChangedFile(path = "a.png"), NockerlChangedFile(path = "b.ts", added = 0, removed = 0))
            waitForIdle()
            onNodeWithContentDescription("2 files changed").assertIsDisplayed()
            files = ChangesFixtures.SIXTY + NockerlChangedFile(path = "many.ts", added = 12_000)
            waitForIdle()
            onNodeWithContentDescription("61 files changed, 12,060 new lines").assertIsDisplayed()
        }
    }

    @Test
    fun `each row is a button of at least 48dp, says everything about its file, and numbers align vertically`() {
        files = ChangesFixtures.SAMPLE
        open = "pictures/pump.png"
        showInChat(content = {
            Box(Modifier.width(370.dp)) {
                NockerlChanges(files, onOpen = { id, p -> opened += id to p }, open = open)
            }
        }) {
            val expected =
                listOf(
                    "Pump.tsx, being written, 124 new lines, 31 old lines, in src/pump",
                    "lid.ts, new file, 96 new lines, in src/pump",
                    "lamp.ts, gone, 58 old lines, in src",
                    "peak.ts, 2 new lines, it was src/line.ts before",
                    "pump.png, in pictures",
                )
            for (desc in expected) {
                val node = onNodeWithContentDescription(desc).fetchSemanticsNode()
                assertEquals(Role.Button, node.config.getOrNull(SemanticsProperties.Role))
                assertTrue("$desc height ${node.place.height}", node.place.height >= 48f)
            }
            onNodeWithContentDescription("pump.png, in pictures").assertIsSelected()
            // Nobody hears the spinner ring or the mountains picture.
            onAllNodes(hasContentDescription("Loading", substring = true)).assertCountEquals(0)
            // The right edges of line counts align across rows even though only the first row has a spinner.
            val ends =
                listOf("\u221231", "+96", "\u221258", "+2").map { text ->
                    onAllNodes(
                        androidx.compose.ui.test
                            .hasText(text),
                        useUnmergedTree = true,
                    ).fetchSemanticsNodes()
                        .first()
                        .place.right
                }
            assertEquals("counts right edges align: $ends", 1, ends.map { it.toInt() }.toSet().size)
        }
    }

    @Test
    fun `of more than eight, eight are shown at first, and All opens the rest in place`() {
        files = ChangesFixtures.SIXTY.take(8)
        showInChat(content = {
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState())) {
                NockerlChanges(files, onOpen = { _, _ -> })
            }
        }) {
            onAllNodes(hasContentDescription("All", substring = true)).assertCountEquals(0)
            files = ChangesFixtures.SIXTY
            waitForIdle()
            onNodeWithContentDescription("All 60 files").assertIsDisplayed()
            assertEquals(8, rowCount())
            val eighthBefore = onNodeWithContentDescription("7.ts, 1 new line, in src").fetchSemanticsNode().place.top
            onNodeWithContentDescription("All 60 files").performClick()
            waitForIdle()
            assertEquals(60, rowCount())
            assertEquals(
                "first eight stay in place",
                eighthBefore,
                onNodeWithContentDescription("7.ts, 1 new line, in src").fetchSemanticsNode().place.top,
                0.5f,
            )
            onNode(hasContentDescription("Fewer files") and hasStateDescription("Expanded"))
                .performScrollTo()
                .assertIsDisplayed()
            // Adding a new file puts it first and pushes the 8th into the expanded section.
            files = listOf(NockerlChangedFile(path = "src/new.ts", added = 1)) + ChangesFixtures.SIXTY
            waitForIdle()
            assertEquals(61, rowCount())
            onNodeWithContentDescription("Fewer files").performScrollTo().performClick()
            waitForIdle()
            assertEquals(8, rowCount())
            onNodeWithContentDescription("All 61 files").performScrollTo().assertIsDisplayed()
        }
    }

    @Test
    fun `a tap hands over id or path and place, and NockerlFileViewer grows out of that row`() {
        var viewerFile by mutableStateOf<NockerlFile?>(null)
        var viewerFrom by mutableStateOf<NockerlPlace?>(null)
        files =
            listOf(
                NockerlChangedFile(id = "hut src/a.ts", path = "src/a.ts", added = 3),
                NockerlChangedFile(id = "mill src/a.ts", path = "src/a.ts", added = 5),
                NockerlChangedFile(path = "src/b.ts", added = 2),
            )
        showInChat(content = {
            Box(Modifier.fillMaxSize()) {
                NockerlChanges(
                    files = files,
                    open = "mill src/a.ts",
                    onOpen = { id, from ->
                        opened += id to from
                        viewerFrom = from
                        viewerFile =
                            NockerlFile(
                                NockerlFileName(id.substringAfter(' ')),
                                change = NockerlFileChange(ChangesFixtures.BEFORE, ChangesFixtures.AFTER),
                            )
                    },
                )
                NockerlFileViewer(file = viewerFile, onDismiss = { viewerFile = null }, from = viewerFrom)
            }
        }) {
            onNodeWithContentDescription("a.ts, 3 new lines, in src").performClick()
            onNodeWithContentDescription("a.ts, 5 new lines, in src").assertIsSelected().performClick()
            waitForIdle()
            assertEquals(listOf("hut src/a.ts", "mill src/a.ts"), opened.map { it.first })
            // Open b.ts and verify the viewer grows out of b.ts's row.
            viewerFile = null
            waitForIdle()
            val rowBounds = onNodeWithContentDescription("b.ts, 2 new lines, in src").fetchSemanticsNode().place
            mainClock.autoAdvance = false
            onNodeWithContentDescription("b.ts, 2 new lines, in src").performClick()
            val grows = List(15) { frame().edges() }.filterNotNull()
            assertTrue("viewer grew from row: ${grows.firstOrNull()} vs $rowBounds", grows.isNotEmpty())
            assertNear("starts near tapped row", rowBounds, grows.first(), 60f)
        }
    }

    @Test
    fun `Tab stops once at the open row, and arrows, Home and End move from row to row`() {
        files = ChangesFixtures.SIXTY
        open = "src/2.ts"
        lateinit var mode: InputModeManager
        showInChat(content = {
            mode = LocalInputModeManager.current
            Column {
                Box(Modifier.size(40.dp).testTag("before").clickable {})
                NockerlChanges(files = files, open = open, onOpen = { id, p -> opened += id to p })
                Box(Modifier.size(40.dp).testTag("after").clickable {})
            }
        }) {
            runOnIdle { mode.requestInputMode(InputMode.Keyboard) }
            onNodeWithTag("before").requestFocus()
            press(Key.Tab)
            assertEquals("2.ts, 1 new line, in src", focusedDesc())
            press(Key.DirectionDown)
            assertEquals("3.ts, 1 new line, in src", focusedDesc())
            press(Key.DirectionUp)
            press(Key.DirectionUp)
            assertEquals("1.ts, 1 new line, in src", focusedDesc())
            press(Key.MoveEnd)
            assertEquals("7.ts, 1 new line, in src", focusedDesc())
            press(Key.DirectionDown)
            assertEquals("stops at last visible row", "7.ts, 1 new line, in src", focusedDesc())
            press(Key.MoveHome)
            assertEquals("0.ts, 1 new line, in src", focusedDesc())
            press(Key.DirectionUp)
            assertEquals("stops at first row", "0.ts, 1 new line, in src", focusedDesc())
            // Next Tab leaves the rows to the "All 60 files" button (one Tab stop for all rows!).
            press(Key.Tab)
            assertEquals("All 60 files", focusedDesc())
            // Expand all 60 and navigate across the 8th/9th boundary.
            onNodeWithContentDescription("All 60 files").performClick()
            waitForIdle()
            onNodeWithContentDescription("0.ts, 1 new line, in src").requestFocus()
            press(Key.MoveEnd)
            assertEquals("59.ts, 1 new line, in src", focusedDesc())
        }
    }

    @Test
    fun `TalkBack reads the sum, each row, and the button, skipping the mountains`() {
        turnScreenReaderOn()
        files = ChangesFixtures.SAMPLE
        showInChat(content = {
            NockerlChanges(files = files, open = "src/pump/Pump.tsx", onOpen = { _, _ -> })
        }) {
            val heard = readingOrder()
            assertEquals(
                listOf(
                    "5 files changed, 222 new lines, 89 old lines",
                    "Pump.tsx, being written, 124 new lines, 31 old lines, in src/pump",
                    "lid.ts, new file, 96 new lines, in src/pump",
                    "lamp.ts, gone, 58 old lines, in src",
                    "peak.ts, 2 new lines, it was src/line.ts before",
                    "pump.png, in pictures",
                ),
                heard,
            )
        }
    }

    @Test
    @Config(qualifiers = "w230dp-h970dp-mdpi")
    fun `at 230dp with 2x font scale and RTL nothing is cut off and numbers stay whole`() {
        files = ChangesFixtures.SAMPLE
        showInChat(fontScale = 2f, content = {
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Rtl) {
                Box(Modifier.width(230.dp)) {
                    NockerlChanges(files = files, open = "src/pump/Pump.tsx", onOpen = { _, _ -> })
                }
            }
        }) {
            assertEquals("nothing cut off", emptyList<String>(), cutOff())
            for (num in listOf("+222", "\u221289", "+124", "\u221231", "+96", "\u221258", "+2")) {
                val node =
                    onAllNodes(
                        androidx.compose.ui.test
                            .hasText(num),
                        useUnmergedTree = true,
                    ).fetchSemanticsNodes().first()
                assertEquals("$num stays on one line", 1, node.lines.lineCount)
                assertTrue("$num inside 230dp: ${node.place}", node.place.left >= 0f && node.place.right <= 230.5f)
            }
        }
    }

    @Test
    fun `writing file without lines is disabled for TalkBack, ignores tap and keys, and unlocks keeping focus`() {
        turnScreenReaderOn()
        files =
            listOf(
                NockerlChangedFile(path = "src/draft.ts", isWriting = true),
                NockerlChangedFile(path = "src/zero.ts", isWriting = true, added = 0, removed = 0),
                NockerlChangedFile(path = "src/live.ts", isWriting = true, added = 1),
                NockerlChangedFile(path = "pictures/pump.png"),
            )
        lateinit var mode: InputModeManager
        showInChat(content = {
            mode = LocalInputModeManager.current
            Box(Modifier.width(370.dp)) {
                NockerlChanges(files = files, onOpen = { id, p -> opened += id to p })
            }
        }) {
            val draftDesc = "draft.ts, being written, in src"
            val zeroDesc = "zero.ts, being written, in src"
            val liveDesc = "live.ts, being written, 1 new line, in src"
            val picDesc = "pump.png, in pictures"

            val draftNode = onNodeWithContentDescription(draftDesc).fetchSemanticsNode()
            val zeroNode = onNodeWithContentDescription(zeroDesc).fetchSemanticsNode()
            val liveNode = onNodeWithContentDescription(liveDesc).fetchSemanticsNode()
            val picNode = onNodeWithContentDescription(picDesc).fetchSemanticsNode()

            // TalkBack reports locked rows as disabled buttons, and unlocked rows as enabled buttons.
            val provider = (draftNode.root as ViewRootForTest).view.accessibilityNodeProvider
            assertFalse("draft disabled for TalkBack", provider.createAccessibilityNodeInfo(draftNode.id)!!.isEnabled)
            assertFalse("zero disabled for TalkBack", provider.createAccessibilityNodeInfo(zeroNode.id)!!.isEnabled)
            assertTrue("live enabled for TalkBack", provider.createAccessibilityNodeInfo(liveNode.id)!!.isEnabled)
            assertTrue("binary file enabled for TalkBack", provider.createAccessibilityNodeInfo(picNode.id)!!.isEnabled)
            assertTrue(SemanticsProperties.Disabled in draftNode.config)
            assertTrue(SemanticsProperties.Disabled in zeroNode.config)
            assertFalse(SemanticsProperties.Disabled in liveNode.config)
            assertFalse(SemanticsProperties.Disabled in picNode.config)

            // Tap does nothing on locked rows, and still opens unlocked writing row and binary file.
            val rowWithoutRing =
                androidx.compose.ui.geometry.Rect(
                    draftNode.place.left,
                    draftNode.place.top,
                    draftNode.place.right - 28f,
                    draftNode.place.bottom,
                )
            val picBefore = screenshot()
            onNodeWithContentDescription(draftDesc).performTouchInput { down(center) }
            waitForIdle()
            val picPressed = screenshot()
            assertEquals(
                "locked row does not light up or shrink under finger",
                0,
                countDiffPixels(picBefore, picPressed, rowWithoutRing, tolerance = 2),
            )
            onNodeWithContentDescription(draftDesc).performTouchInput { up() }
            onNodeWithContentDescription(zeroDesc).performClick()
            waitForIdle()
            assertEquals(emptyList<String>(), opened.map { it.first })

            onNodeWithContentDescription(liveDesc).performClick()
            onNodeWithContentDescription(picDesc).performClick()
            waitForIdle()
            assertEquals(listOf("src/live.ts", "pictures/pump.png"), opened.map { it.first })

            // Arrow keys still reach locked rows, and Enter/Space do nothing while locked.
            opened.clear()
            runOnIdle { mode.requestInputMode(InputMode.Keyboard) }
            onNodeWithContentDescription(draftDesc).requestFocus()
            waitForIdle()
            assertEquals(draftDesc, focusedDesc())
            press(Key.DirectionDown)
            assertEquals(zeroDesc, focusedDesc())
            press(Key.DirectionDown)
            assertEquals(liveDesc, focusedDesc())
            press(Key.DirectionUp)
            assertEquals(zeroDesc, focusedDesc())
            press(Key.DirectionUp)
            assertEquals(draftDesc, focusedDesc())
            press(Key.Enter)
            press(Key.Spacebar)
            assertEquals(emptyList<String>(), opened.map { it.first })

            // When the first line arrives, the same row unlocks without losing keyboard focus and Enter opens it.
            files =
                listOf(
                    NockerlChangedFile(path = "src/draft.ts", isWriting = true, added = 1),
                    NockerlChangedFile(path = "src/zero.ts", isWriting = true, removed = 1),
                    NockerlChangedFile(path = "src/live.ts", isWriting = true, added = 1),
                    NockerlChangedFile(path = "pictures/pump.png"),
                )
            waitForIdle()
            val unlockedDesc = "draft.ts, being written, 1 new line, in src"
            onNodeWithContentDescription(unlockedDesc).assertIsFocused()
            val unlockedNode = onNodeWithContentDescription(unlockedDesc).fetchSemanticsNode()
            val enabledNow = provider.createAccessibilityNodeInfo(unlockedNode.id)!!.isEnabled
            assertTrue("draft enabled once line arrives", enabledNow)
            press(Key.Enter)
            assertEquals(listOf("src/draft.ts"), opened.map { it.first })
        }
    }

    private fun ComposeUiTest.rowCount(): Int =
        onAllNodes(hasContentDescription(".ts,", substring = true)).fetchSemanticsNodes().size

    private fun ComposeUiTest.press(key: Key) {
        onAllNodes(isRoot()).onFirst().performKeyInput { pressKey(key) }
        waitForIdle()
    }

    private fun ComposeUiTest.focusedDesc(): String {
        val cfg = onNode(isFocused()).fetchSemanticsNode().config
        return cfg.getOrNull(SemanticsProperties.ContentDescription)?.joinToString()
            ?: cfg.getOrNull(SemanticsProperties.TestTag)
            ?: ""
    }
}
