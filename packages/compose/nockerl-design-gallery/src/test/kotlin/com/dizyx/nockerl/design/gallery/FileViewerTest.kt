package com.dizyx.nockerl.design.gallery

import android.content.ClipboardManager
import android.graphics.Bitmap
import android.view.WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE
import androidx.activity.BackEventCompat
import androidx.activity.ComponentDialog
import androidx.activity.OnBackPressedDispatcher
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.TouchInjectionScope
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.onChildren
import androidx.compose.ui.test.onFirst
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performFirstLinkClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.runComposeUiTest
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
import com.dizyx.nockerl.design.components.nockerlPlace
import com.dizyx.nockerl.design.components.rememberNockerlPlace
import com.dizyx.nockerl.design.tokens.NockerlTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import org.robolectric.shadows.ShadowDialog
import org.robolectric.shadows.ShadowInstrumentation
import kotlin.math.abs
import kotlin.math.min

/** The window for a file: how it gets there and back, and what somebody can do in it. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = FOLD_CLOSED)
class FileViewerTest {
    private var open by mutableStateOf<NockerlFile?>(null)
    private var from by mutableStateOf<NockerlPlace?>(null)
    private var down by mutableStateOf(0.dp)
    private var more by mutableStateOf("")
    private var content: NockerlFileContent? = NockerlFileContent.Text("Water the wall")

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `it grows out of the name without a jump, and goes back into it, wherever that is by then`() =
        show {
            mainClock.autoAdvance = false
            val name = tap(LATER)
            val grows = List(40) { frame().edges() }.filterNotNull()
            assertNear("it begins as a box around the name", name.inflate(3f), grows.first(), 40f)
            assertNear("and ends as large as the screen", WHOLE, grows.last(), 45f)
            assertNoJump(grows)
            assertNull("then its cyan edge is gone", edges())
            // The app behind it goes on meanwhile, and somebody still writes that text.
            down = 300.dp
            more = ", and there is more of it now."
            close()
            val shrinks = List(60) { frame().edges() }.filterNotNull()
            assertNear("back in the name", name.translate(0f, 300f).inflate(3f), shrinks.last(), 12f)
            assertNoJump(shrinks)
            assertEquals("the app is there again", 1, windows())
        }

    @Test
    fun `it turns around on its way`() =
        show {
            mainClock.autoAdvance = false
            tap(LATER)
            repeat(8) { frame() }
            val high = edges()!!.height
            back()
            // It has a weight, and goes on for a moment.
            repeat(9) { frame() }
            val lower = edges()!!.height
            assertTrue("it goes back from there: $high, $lower", lower < high)
            open = NockerlFile(open(LATER), content)
            val grows = List(30) { frame().edges() }.filterNotNull().map { it.height }
            assertTrue("and grows again: $grows", grows.first() > 0.7f * lower && grows.last() > 900)
            assertEquals(2, windows())
        }

    @Test
    fun `a name out of view, or none, lets it come and go where it stands`() =
        show {
            down = 2000.dp
            waitForIdle()
            mainClock.autoAdvance = false
            onNodeWithText(LATER, substring = true).performFirstLinkClick()
            repeat(3) { assertNull("nothing grows", frame().edges()) }
            repeat(40) { frame() }
            onNodeWithText("Water the wall").assertIsDisplayed()
            close()
            repeat(40) { frame() }
            assertEquals(1, windows())
        }

    @Test
    fun `pulled down at its head it closes, but not at its page`() =
        showOpen {
            touch { swipe(Offset(200f, 300f), Offset(200f, 800f), 300) }
            assertEquals("at the page", 2, windows())
            touch { swipe(Offset(200f, 40f), Offset(200f, 200f), 600) }
            assertEquals("only a little", 2, windows())
            touch {
                down(Offset(200f, 40f))
                moveTo(Offset(200f, 60f), 16)
                moveTo(Offset(200f, 160f), 100)
            }
            assertEquals("it follows the finger", 100f, edges()!!.top, 2f)
            touch { up() }
            touch { swipe(Offset(200f, 40f), Offset(200f, 400f), 600) }
            assertEquals("far enough", 1, windows())
        }

    @Test
    fun `the way back of the system shows on its way what it does`() =
        showOpen {
            mainClock.autoAdvance = false
            back { dispatchOnBackStarted(event(0f)) }
            back { dispatchOnBackProgressed(event(1f)) }
            frame()
            val peeks = edges()!!
            assertTrue("a little smaller: $peeks", peeks.height in 800f..900f)
            back { dispatchOnBackCancelled() }
            repeat(40) { frame() }
            assertNull("it comes back", edges())
            assertEquals(2, windows())
            back()
            repeat(60) { frame() }
            assertEquals("and this time it closes", 1, windows())
        }

    @Test
    @Config(qualifiers = TABLET)
    fun `with much room, one sees the app around it, and a tap there closes it`() =
        showOpen {
            val picture = screen()
            assertEquals("24 are free", 24, (0..600).first { picture.getPixel(it, 400) != picture.getPixel(0, 400) })
            touch { click(Offset(600f, 780f - 24)) }
            assertEquals("a tap into it", 2, windows())
            touch { click(Offset(10f, 400f)) }
            assertEquals("and one beside it", 1, windows())
        }

    @Test
    fun `the keys work at once, Escape closes it, and then they are at the name again`() {
        ShadowInstrumentation.getInstrumentation().setInTouchMode(false)
        content = longText(150)
        show {
            val link = onNodeWithText(LATER, substring = true, useUnmergedTree = true).onChildren().onFirst()
            link.requestFocus()
            link.performKeyInput { pressKey(Key.Enter) }
            waitForIdle()
            val page = onNodeWithContentDescription("later.txt")
            page.assertIsFocused()
            page.performKeyInput { pressKey(Key.PageDown) }
            waitForIdle()
            assertTrue("it has scrolled", firstLine() > 20)
            page.performKeyInput { pressKey(Key.MoveEnd) }
            waitForIdle()
            onNodeWithText("Line 150", substring = true).assertIsDisplayed()
            page.performKeyInput { pressKey(Key.Escape) }
            waitForIdle()
            assertEquals(1, windows())
            link.assertIsFocused()
        }
    }

    @Test
    fun `the lines that somebody means are in view at once, and marked`() {
        content = longText(500)
        showOpen(content, "$LATER:300-302") {
            val picture = screen()
            val row = (0..<970).first { y -> listOf(y, y + 60).all { picture.isMarked(it) } }
            assertEquals("a third of the way down", HEAD + (970 - HEAD) / 3f, row.toFloat(), 25f)
        }
    }

    @Test
    fun `a long file waits until the window stands there, and a short one does not`() {
        for ((lines, comes) in listOf(200 to 0..12, 400 to 15..60)) {
            content = longText(lines)
            open = null
            show {
                mainClock.autoAdvance = false
                tap(LATER)
                val at = (0..80).first { frame().isThere("Line 1\n") }
                assertTrue("$lines lines after $at pictures", at in comes)
            }
        }
    }

    @Test
    fun `when somebody writes the file meanwhile, his place stays, and every file keeps its own`() =
        showOpen(longText(150)) {
            onNodeWithContentDescription("later.txt").performKeyInput { pressKey(Key.PageDown) }
            waitForIdle()
            val place = firstLine()
            open = open!!.copy(content = NockerlFileContent.Text(LONG.replace("Line 150", "The end")))
            waitForIdle()
            assertEquals("another text", place, firstLine())
            val first = open
            open = NockerlFile(NockerlFileName("notes/soon.txt"), longText(150))
            waitForIdle()
            assertEquals("another file begins at its beginning", 1, firstLine())
            open = first
            waitForIdle()
            assertEquals("and the first one is where it was", place, firstLine())
        }

    @Test
    fun `while it loads one sees it only after a moment, and hears it once`() =
        showOpen(content = null) {
            mainClock.autoAdvance = false
            onAllNodes(hasContentDescription("Loading later.txt")).assertCountEquals(1)
            open = open!!.copy(content = NockerlFileContent.Text("Water the wall"))
            repeat(30) { frame() }
            onAllNodes(hasContentDescription("Loading later.txt")).assertCountEquals(0)
            onNodeWithText("Water the wall").assertIsDisplayed()
        }

    @Test
    fun `it says why there is nothing to see`() {
        var again = 0
        val said =
            mapOf(
                NockerlFileContent.Text(" \n") to listOf("Nothing in it"),
                NockerlFileContent.Large(48_200_000, 1_000_000) to
                    listOf("Too large to show", "It has 48 MB. Up to 1 MB can be shown here.", "Copy its path"),
                NockerlFileContent.Other("a font") to
                    listOf("Nothing to read", "This file is a font.", "Copy its path"),
                NockerlFileContent.Other() to listOf("There is no text in this file."),
                NockerlFileContent.Failed("No answer.") { again++ } to
                    listOf("It can't be opened", "No answer.", "Try again", "Copy its path"),
            )
        showOpen(content = null) {
            for ((content, words) in said) {
                open = open!!.copy(content = content)
                waitForIdle()
                for (word in words) onNodeWithText(word).assertIsDisplayed()
            }
            onNodeWithText("Try again").performClick()
            assertEquals(1, again)
            onNodeWithText("Copy its path").performClick()
            mainClock.advanceTimeBy(100)
            onNodeWithText("Copied").assertIsDisplayed()
            assertEquals(LATER, copied())
        }
    }

    @Test
    fun `it copies the text, and is called like its file`() =
        showOpen {
            onNodeWithContentDescription("Copy", substring = true).performClick()
            waitForIdle()
            assertEquals("Water the wall", copied())
            val panes = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.PaneTitle)).fetchSemanticsNodes()
            assertEquals(listOf("later.txt, notes"), panes.map { it.config.getOrNull(SemanticsProperties.PaneTitle) })
        }

    @Test
    fun `it grows out of a row as well, and one that opens out of another is a new window`() {
        lateinit var rows: List<NockerlPlace>
        showInChat(content = {
            rows = List(2) { rememberNockerlPlace() }
            Column(Modifier.padding(top = 200.dp), Arrangement.spacedBy(200.dp)) {
                for (row in rows) {
                    Box(
                        Modifier
                            .width(200.dp)
                            .height(40.dp)
                            .nockerlPlace(row)
                            .background(Color.Gray),
                    )
                }
            }
            Viewer()
        }) {
            fun goes(row: Int) {
                from = rows[row]
                open = NockerlFile(NockerlFileName("$row.txt"), content)
            }
            mainClock.autoAdvance = false
            goes(0)
            frame()
            assertNear("the first row", Rect(0f, 200f, 200f, 240f), frame().frame().edges()!!, 40f)
            repeat(40) { frame() }
            open = null
            repeat(4) { frame() }
            val flags =
                ShadowDialog
                    .getLatestDialog()
                    .window!!
                    .attributes.flags
            assertTrue("a tap already goes to the app", flags and FLAG_NOT_TOUCHABLE != 0)
            goes(1)
            repeat(3) { frame() }
            assertNear("the second one", Rect(0f, 440f, 200f, 480f), edges()!!, 40f)
        }
    }

    @Test
    fun `with the animations of the system off it is there at once`() =
        runComposeUiTest(effectContext = AnimationScale(0f)) {
            setContent { NockerlTheme { Chat(LATER) } }
            mainClock.autoAdvance = false
            onNodeWithText(LATER, substring = true).performFirstLinkClick()
            repeat(4) { frame() }
            onNodeWithText("Water the wall").assertIsDisplayed()
            assertNull(edges())
            close()
            repeat(4) { frame() }
            assertEquals("and gone", 1, windows())
        }

    private fun show(
        words: String = LATER,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = { Chat(words) }) { then() }

    private fun showOpen(
        content: NockerlFileContent? = this.content,
        words: String = LATER,
        then: ComposeUiTest.() -> Unit,
    ) {
        this.content = content
        show(words) {
            onNodeWithText(words, substring = true).performFirstLinkClick()
            waitForIdle()
            then()
        }
    }

    @Composable
    private fun Chat(words: String) {
        val text =
            buildAnnotatedString {
                append("It stands in ")
                appendNockerlFileLink(open(words)) { place ->
                    from = place
                    open = NockerlFile(open(words), content)
                }
                append(more)
            }
        Box(Modifier.fillMaxSize().padding(20.dp).offset(y = down)) {
            NockerlProseText(text, Modifier.offset(y = 100.dp))
        }
        Viewer()
    }

    @Composable
    private fun Viewer() = NockerlFileViewer(open, onDismiss = { open = null }, from = from)

    private fun open(words: String): NockerlFileName {
        val (path, lines) = (words + ":").split(':')
        val (first, last) = (lines + "-").split('-').map { it.toIntOrNull() }
        return NockerlFileName(path, first, last)
    }

    /** Opens the file, and says where its name stands. */
    private fun ComposeUiTest.tap(words: String): Rect {
        val text = onNodeWithText(words, substring = true)
        val node = text.fetchSemanticsNode()
        val (first, last) = node.lines.run { getBoundingBox(13) to getBoundingBox(13 + words.length + 1) }
        val name = Rect(first.left, first.top, last.right, last.bottom)
        text.performTouchInput { click(name.center) }
        return name.translate(node.positionInRoot)
    }

    private fun ComposeUiTest.close() = onNodeWithContentDescription("Close").performTouchInput { click() }

    private fun ComposeUiTest.back(what: OnBackPressedDispatcher.() -> Unit = { onBackPressed() }) {
        runOnUiThread { (ShadowDialog.getLatestDialog() as ComponentDialog).onBackPressedDispatcher.what() }
        waitForIdle()
    }

    private fun event(progress: Float) = BackEventCompat(0f, 400f, progress, BackEventCompat.EDGE_LEFT)

    private fun ComposeUiTest.touch(what: TouchInjectionScope.() -> Unit) {
        onAllNodes(isRoot())[1].performTouchInput(what)
        waitForIdle()
    }

    /** Where the cyan edge around the window is. It is only there as long as it moves. */
    private fun ComposeUiTest.edges(): Rect? {
        if (windows() < 2) return null
        val picture = screen()
        val inks = List(picture.height) { y -> picture.colors(Rect(0f, y.toFloat(), picture.width.toFloat(), y + 1f)) }
        // A line across is much longer than anything else in cyan.
        val rows = inks.indices.filter { y -> inks[y].count(::isCyan) > 80 }
        val (top, bottom) = (rows.firstOrNull() ?: return null) to rows.last()
        val across = inks[top].indices.filter { isCyan(inks[top][it]) }
        return Rect(across.first() - 8f, top.toFloat(), across.last() + 9f, bottom + 1f)
    }

    /** Also when the line lies between two pixels, or is almost gone. */
    private fun isCyan(ink: Int) = Color(ink).run { green - red > 0.25f && blue - red > 0.25f }

    private fun assertNear(
        what: String,
        expected: Rect,
        seen: Rect,
        close: Float,
    ) {
        val corners = listOf(expected.topLeft - seen.topLeft, expected.bottomRight - seen.bottomRight)
        assertTrue("$what: $expected, $seen", corners.all { abs(it.x) <= close && abs(it.y) <= close })
    }

    private fun assertNoJump(way: List<Rect>) {
        assertTrue("one sees it on its way: ${way.size}", way.size > 8)
        val steps = way.zipWithNext { one, other -> abs(other.height - one.height) }
        assertTrue("no step is larger than 160: $steps", steps.all { it < 160 })
    }

    private fun longText(lines: Int) = NockerlFileContent.Text(LONG.lineSequence().take(lines).joinToString("\n"))

    private fun ComposeUiTest.isThere(words: String) =
        onAllNodes(hasText(words, substring = true)).fetchSemanticsNodes().isNotEmpty()

    /** The first line of the file that one sees. */
    private fun ComposeUiTest.firstLine(): Int {
        val parts = onAllNodes(hasText("Line ", substring = true)).fetchSemanticsNodes()
        val part = parts.first { it.boundsInRoot.height > 0 }
        val hidden = part.boundsInRoot.top - part.positionInRoot.y
        val text = part.lines
        val words = text.layoutInput.text.lines()[text.getLineForVerticalPosition(hidden + 1)]
        return words.filter { it.isDigit() }.toInt()
    }

    private fun copied(): String? {
        val clipboard = RuntimeEnvironment.getApplication().getSystemService(ClipboardManager::class.java)
        return clipboard.primaryClip
            ?.getItemAt(0)
            ?.text
            ?.toString()
    }

    private fun Bitmap.isMarked(y: Int) = Color(getPixel(430, y)).run { min(green, blue) > red + 0.05f }

    private companion object {
        const val LATER = "notes/later.txt"
        const val HEAD = 68
        val WHOLE = Rect(0f, 0f, 443f, 970f)
        val LONG = (1..1000).joinToString("\n") { "Line $it" }
    }
}

private const val FOLD_CLOSED = "w443dp-h970dp-mdpi"
private const val TABLET = "w1280dp-h800dp-mdpi"
