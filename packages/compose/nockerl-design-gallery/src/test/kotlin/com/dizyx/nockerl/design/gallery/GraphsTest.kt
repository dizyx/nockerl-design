package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.ScrollState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.performClick
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.components.NockerlBarList
import com.dizyx.nockerl.design.components.NockerlBarRow
import com.dizyx.nockerl.design.components.NockerlBarTone
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import com.dizyx.nockerl.design.components.NockerlPeakTone
import com.dizyx.nockerl.design.tokens.NockerlColors
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The two small graphs: what they say, what a screen reader hears, and when the peaks rise. One dp is one pixel. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class GraphsTest {
    @Before
    fun host() = declareHostActivity()

    private val opened = mutableListOf<String>()

    private val bars =
        listOf(
            NockerlBarRow("todo", "To do", 2000),
            NockerlBarRow("runs", "In progress", 500, tone = NockerlBarTone.RUNS),
            NockerlBarRow("one", "Waiting", 1),
            NockerlBarRow("none", "Blocked", 0),
        )

    private val peaks =
        listOf(
            NockerlPeak("high", "High", 1041),
            NockerlPeak("medium", "Medium", 93, tone = NockerlPeakTone.RUNS),
            NockerlPeak("none", "None", 0),
        )

    /** In a place that is 200 wide. */
    private fun shown(
        fontScale: Float = 1f,
        content: @Composable () -> Unit,
        then: ComposeUiTest.(NockerlColors) -> Unit,
    ) = showInChat(fontScale = fontScale, content = { Box(Modifier.width(200.dp)) { content() } }, then = then)

    private fun ComposeUiTest.texts(): List<String> =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Text))
            .fetchSemanticsNodes()
            .map { node -> node.config[SemanticsProperties.Text].joinToString(" ") }

    private fun ComposeUiTest.buttons(): List<String> =
        onAllNodes(hasClickAction()).fetchSemanticsNodes().map { node ->
            val names = node.config.getOrNull(SemanticsProperties.ContentDescription)
            (names ?: node.config[SemanticsProperties.Text]).joinToString(" ")
        }

    /** How long the bar of each row is, in its color. */
    private fun ComposeUiTest.lengths(colors: NockerlColors): List<Int> {
        val inks = listOf(colors.onCardMuted, colors.accentPrimary).map { it.toArgb() }
        val seen = screenshot()
        return onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Text)).fetchSemanticsNodes().map { row ->
            seen.colors(Rect(0f, row.place.bottom - 3, 200f, row.place.bottom - 2)).count { it in inks }
        }
    }

    @Test
    fun `a list of bars has a name, and every row says its name and its number`() =
        shown(content = { NockerlBarList(bars, over = "2,967 done", contentDescription = "Open tasks") }) {
            onNode(hasContentDescription("Open tasks")).assertExists()
            assertEquals(listOf("To do 2,000", "In progress 500", "Waiting 1", "Blocked 0", "2,967 done"), texts())
            assertEquals(emptyList<String>(), buttons())
        }

    @Test
    fun `a bar is as long as its part of the largest one, the smallest one can still be seen, and a zero has none`() =
        shown(content = { NockerlBarList(bars) }) { colors ->
            val (all, part, least, none) = lengths(colors)
            assertEquals(200f, all.toFloat(), 2f)
            assertEquals(50f, part.toFloat(), 2f)
            assertEquals(4f, least.toFloat(), 2f)
            assertEquals(0, none)
        }

    @Test
    fun `a bar is gray, and cyan, yellow or red only with a tone`() =
        shown(content = {
            NockerlBarList((listOf(null) + NockerlBarTone.entries).map { NockerlBarRow("$it", "$it", 5, tone = it) })
        }) { colors ->
            val seen = screenshot()
            val rows = onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsProperties.Text)).fetchSemanticsNodes()
            assertEquals(
                with(colors) { listOf(onCardMuted, accentPrimary, statusWarning, statusError) }.map { it.toArgb() },
                rows.map { with(it.place) { seen.colors(Rect(100f, bottom - 3, 101f, bottom - 2)).single() } },
            )
        }

    @Test
    fun `one value can have its own words in place of its number, and a screen reader hears them`() {
        val memory = listOf(bars.first().copy(said = "2 GB"), bars.last())
        shown(content = { NockerlBarList(memory, valueFormat = { "$it MB" }) }) {
            assertEquals(listOf("To do 2 GB", "Blocked 0 MB"), texts())
        }
        shown(content = { NockerlPeakChart(listOf(peaks.first().copy(said = "8 GB"), peaks.last())) }) {
            assertEquals("High: 8 GB, None: 0", pictureSays())
        }
    }

    @Test
    fun `the app says what the longest bar stands for, and no bar is longer than the card`() =
        shown(content = { NockerlBarList(bars.take(2), max = 1000, valueFormat = { "${it.toInt() / 100} hundred" }) }) {
            assertEquals(listOf("To do 20 hundred", "In progress 5 hundred"), texts())
            val (all, part) = lengths(it)
            assertEquals(200f, all.toFloat(), 2f)
            assertEquals(100f, part.toFloat(), 2f)
        }

    @Test
    fun `with onOpen, every row is a button, and nothing between two of them does nothing`() =
        shown(content = { NockerlBarList(bars, onOpen = { opened += it }) }) {
            assertEquals(listOf("To do 2,000", "In progress 500", "Waiting 1", "Blocked 0"), buttons())
            val rows = onAllNodes(hasClickAction())
            rows[1].performClick()
            assertEquals(listOf("runs"), opened)
            // As high as without a button: 20 for its words, 6 between them and the bar, and the 4 of that.
            assertEquals(listOf(0f, 42f, 84f, 126f), rows.fetchSemanticsNodes().map { it.place.top })
            assertTrue(rows.fetchSemanticsNodes().all { it.size.height == 30 })
        }

    private fun ComposeUiTest.picture() = onNode(SemanticsMatcher.expectValue(SemanticsProperties.Role, Role.Image))

    private fun ComposeUiTest.pictureSays() =
        picture().fetchSemanticsNode().config[SemanticsProperties.ContentDescription].single()

    @Test
    fun `a line with peaks is one picture that says every name and every number`() =
        shown(content = { NockerlPeakChart(peaks) }) {
            assertEquals("High: 1,041, Medium: 93, None: 0", pictureSays())
            assertEquals(emptyList<String>(), texts() + buttons())
        }

    @Test
    fun `a small one has no words, and says all of them`() =
        shown(content = {
            NockerlPeakChart(peaks, height = 24.dp, valueFormat = { "$it%" }, contentDescription = "Their priority")
        }) {
            assertEquals("Their priority. High: 1041%, Medium: 93%, None: 0%", pictureSays())
            assertEquals(24, picture().fetchSemanticsNode().size.height)
        }

    @Test
    fun `with words, there is room for a number above it and for the names below, and more for larger letters`() {
        var usual = 0
        shown(content = { NockerlPeakChart(peaks, height = 48.dp) }) {
            usual = picture().fetchSemanticsNode().size.height
            assertEquals("10 above, the line and 8 below it, and one line of names", 10 + 48 + 2 + 8 + 16, usual)
        }
        shown(fontScale = 2f, content = { NockerlPeakChart(peaks, height = 48.dp) }) {
            val large = picture().fetchSemanticsNode().size.height
            assertTrue("$large", large > usual + 30)
        }
        shown(content = { NockerlPeakChart(emptyList(), height = 48.dp) }) {
            assertEquals("without names", 60, picture().fetchSemanticsNode().size.height)
        }
    }

    @Test
    fun `with onOpen, every peak is a button, and there is no picture around them`() =
        shown(content = {
            NockerlPeakChart(peaks, onOpen = { opened += it }, contentDescription = "Their priority")
        }) {
            picture().assertDoesNotExist()
            onNode(hasContentDescription("Their priority")).assertExists()
            assertEquals(listOf("High: 1,041", "Medium: 93", "None: 0"), buttons())
            onNode(hasContentDescription("Medium: 93")).performClick()
            assertEquals(listOf("medium"), opened)
        }

    @Test
    fun `it goes from left to right in every language, as the time in it`() =
        shown(content = {
            CompositionLocalProvider(
                LocalLayoutDirection provides LayoutDirection.Rtl,
            ) { NockerlPeakChart(peaks, onOpen = {}) }
        }) {
            val rooms = onAllNodes(hasClickAction()).fetchSemanticsNodes().map { it.place }
            assertEquals(listOf(0f, 67f, 133f), rooms.map { it.left })
            assertEquals(200f, rooms.last().right)
        }

    /** How far above the line there is something in this color. */
    private fun ComposeUiTest.highest(
        ink: Color,
        low: Int = 142,
    ): Int {
        val seen = screenshot()
        val rows = (0 until low).filter { y -> ink.toArgb() in seen.colors(Rect(0f, y.toFloat(), 200f, y + 1f)) }
        return rows.minOrNull()?.let { low - it } ?: 0
    }

    @Test
    fun `the line is flat until somebody sees it down to its lower edge, and the peaks rise from there`() {
        val scroll = ScrollState(0)
        val today = listOf(NockerlPeak("today", "Today", 5, tone = NockerlPeakTone.RUNS))
        shown(content = {
            Column(Modifier.height(300.dp).verticalScroll(scroll)) {
                Spacer(Modifier.height(200.dp))
                NockerlPeakChart(today)
                Spacer(Modifier.height(300.dp))
            }
        }) { colors ->
            assertEquals("its line is still below the window", 0, highest(colors.accentPrimary, low = 300))
            mainClock.autoAdvance = false
            runOnUiThread { scroll.dispatchRawDelta(100f) }
            val rising = List(40) { mainClock.advanceTimeByFrame().let { highest(colors.accentPrimary, low = 242) } }
            assertTrue("it rises, and nothing jumps: $rising", rising.count { it in 5..105 } > 4)
            assertEquals(114f, rising.last().toFloat(), 4f)
        }
    }

    @Test
    fun `a value that changes moves, and without animations it is simply there`() {
        var value by mutableStateOf(10)

        @Composable
        fun Chart() = NockerlPeakChart(listOf(NockerlPeak("a", "A", value, tone = NockerlPeakTone.RUNS)), max = 100)
        shown(content = { Chart() }) { colors ->
            val before = highest(colors.accentPrimary)
            mainClock.autoAdvance = false
            value = 100
            repeat(5) { frame() }
            val between = highest(colors.accentPrimary)
            mainClock.advanceTimeBy(1_000)
            assertTrue("$before $between", between > before && between < highest(colors.accentPrimary) - 10)
        }
    }
}
