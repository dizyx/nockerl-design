package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.InputMode
import androidx.compose.ui.input.InputModeManager
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.platform.LocalInputModeManager
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.UriHandler
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.assertIsFocused
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performKeyInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.pressKey
import androidx.compose.ui.test.requestFocus
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlMessage
import com.dizyx.nockerl.design.components.NockerlMessageFrom.AGENT
import com.dizyx.nockerl.design.components.NockerlProsePoint
import com.dizyx.nockerl.design.components.NockerlProseQuote
import com.dizyx.nockerl.design.components.NockerlProseTable
import com.dizyx.nockerl.design.components.NockerlProseTask
import com.dizyx.nockerl.design.components.NockerlProseText
import com.dizyx.nockerl.design.components.nockerlProseStyle
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What a screen reader says about a formatted text, and what a finger and a keyboard do in it. One dp is one pixel here. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-mdpi")
class ProseUseTest {
    private lateinit var input: InputModeManager
    private val opened = mutableListOf<String>()
    private val browser =
        object : UriHandler {
            override fun openUri(uri: String) {
                opened += uri
            }
        }

    /** Two rows that need three times as much room as they get. */
    private val head = List(6) { "What is in column $it" }
    private val row = List(6) { "This is in column $it" }

    @Before
    fun host() = declareHostActivity()

    @Test
    fun `a screen reader goes through it from the top to the bottom, and says what is only a sign`() {
        turnScreenReaderOn()
        showInChat(content = {
            NockerlMessage(from = AGENT) {
                Text("What is left")
                NockerlProsePoint("•") { Text("a point") }
                NockerlProsePoint("9.") { Text("the ninth") }
                NockerlProseTask(done = true) { Text("tests") }
                NockerlProseTask(done = false) { Text("a page") }
                NockerlProseQuote {
                    Text("As it is written")
                    Text("in the guide.")
                }
                NockerlProseTable(listOf("File", "Lines"), listOf(listOf("backoff.ts", "12")))
            }
        }) {
            val list = listOf("a point", "9., the ninth", "Done, tests", "Not done, a page")
            val quote = listOf("Quote", "As it is written", "in the guide.")
            val expected = listOf("Reply", "What is left") + list + quote + listOf("File", "Lines", "backoff.ts", "12")
            assertEquals(expected, readingOrder())
        }
    }

    @Test
    fun `an app can say it in its own words`() =
        showInChat(content = {
            NockerlProseTask(done = true, label = "Erledigt") { Text("Tests") }
            NockerlProseQuote(label = "Zitat") { Text("So steht es dort.") }
            NockerlProseTable(head, listOf(row), label = "Tabelle")
        }) {
            for (word in listOf("Erledigt", "Zitat", "Tabelle")) onNodeWithContentDescription(word).assertExists()
        }

    @Test
    fun `a table says how large it is, where each cell is, and what the first row is for`() =
        showInChat(content = {
            NockerlProseTable(listOf("File", "Lines"), listOf(listOf("backoff.ts", "12")), Modifier.testTag(TABLE))
        }) {
            val size = onNodeWithTag(TABLE).fetchSemanticsNode().config[SemanticsProperties.CollectionInfo]
            assertEquals(2 to 2, size.rowCount to size.columnCount)
            val cells = mapOf("File" to (0 to 0), "Lines" to (0 to 1), "backoff.ts" to (1 to 0), "12" to (1 to 1))
            for ((words, place) in cells) {
                val cell = onNodeWithText(words).fetchSemanticsNode().config
                val item = cell[SemanticsProperties.CollectionItemInfo]
                assertEquals(words, place, item.rowIndex to item.columnIndex)
                val isHeading = cell.getOrNull(SemanticsProperties.Heading) != null
                assertEquals("$words, a heading", place.first == 0, isHeading)
            }
        }

    @Test
    fun `a finger reaches the last column of a table that is too wide`() =
        showInChat(content = { NockerlProseTable(head, listOf(row), Modifier.width(300.dp).testTag(TABLE)) }) {
            assertTrue("before", place(row.last()).left > 300)
            onNodeWithTag(TABLE).performTouchInput { repeat(4) { swipeLeft() } }
            waitForIdle()
            assertEquals("all of it is there", 300f, place(row.last()).right, 1f)
        }

    @Test
    fun `the arrow keys move a table that is too wide, and the keyboard passes by one that fits`() =
        showInChat(content = {
            input = LocalInputModeManager.current
            NockerlProseTable(listOf("File"), listOf(listOf("backoff.ts")))
            NockerlProseTable(head, listOf(row), Modifier.width(300.dp))
        }) { colors ->
            onAllNodes(hasContentDescription("Table")).fetchSemanticsNodes().single()
            val table = onNodeWithContentDescription("Table")
            assertTrue("no line around it", colors.accentPrimary.toArgb() !in screenshot().colors())
            runOnIdle { input.requestInputMode(InputMode.Keyboard) }
            table.requestFocus()
            waitForIdle()
            assertTrue("a line shows where it is", colors.accentPrimary.toArgb() in screenshot().colors())

            table.performKeyInput { repeat(9) { pressKey(Key.DirectionRight) } }
            waitForIdle()
            assertEquals("at its end", 300f, place(row.last()).right, 1f)
            table.assertIsFocused()
            table.performKeyInput { repeat(9) { pressKey(Key.DirectionLeft) } }
            waitForIdle()
            assertEquals("back at its start, behind the frame", 1f, place(row.first()).left)
        }

    @Test
    fun `links open with a finger and with the keyboard, also when code is in them`() =
        showInChat(content = {
            input = LocalInputModeManager.current
            CompositionLocalProvider(LocalUriHandler provides browser) {
                val prose = nockerlProseStyle()
                NockerlProseText(AnnotatedString("See ") + prose.asLink("the guide"))
                NockerlProseTable(listOf("File"), listOf(listOf(prose.asLink("backoff.ts", prose::asCode))))
            }
        }) {
            val links = onAllNodes(hasClickAction(), useUnmergedTree = true)
            assertEquals(2, links.fetchSemanticsNodes().size)
            for (index in 0..1) {
                opened.clear()
                links[index].performClick()
                assertEquals("a finger, $index", listOf(LINK), opened)
                val before = screenshot().colors()
                runOnIdle { input.requestInputMode(InputMode.Keyboard) }
                links[index].requestFocus()
                waitForIdle()
                assertNotEquals("where the keyboard is, $index", before, screenshot().colors())
                links[index].performKeyInput { pressKey(Key.Enter) }
                assertEquals("the keyboard, $index", listOf(LINK, LINK), opened)
            }
        }

    private fun ComposeUiTest.place(words: String) = onNodeWithText(words).fetchSemanticsNode().place

    private companion object {
        const val TABLE = "table"
        const val LINK = "https://design.nockerl.ai"
    }
}
