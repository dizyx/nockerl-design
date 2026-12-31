package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.components.NockerlBarList
import com.dizyx.nockerl.design.components.NockerlBarRow
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import kotlin.math.abs

/** Graphs that take the height of their card. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class GraphsInCardTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    private val month = List(30) { NockerlPeak("$it", "Dec ${it + 1}", it + 1) }

    /** The edge of a line can lie in the middle of a pixel, and then that is a little darker. */
    private fun Int.isNear(ink: Int): Boolean =
        listOf(16, 8, 0).all { abs((this shr it and 0xFF) - (ink shr it and 0xFF)) < 70 }

    /** Where the cyan line of a chart is, in a card that is so high, and how high the chart is. */
    private fun lineIn(high: Int?): Pair<Int, Int> {
        var its = 0 to 0
        showInChat(content = {
            InCard(high) { NockerlPeakChart(month, Modifier.testTag("chart"), fillsHeight = true) }
        }) { colors ->
            val seen = screenshot()
            val ink = colors.accentPrimary.toArgb()
            val size = onNodeWithTag("chart").fetchSemanticsNode().size.height

            fun hasLine(y: Int) = seen.colors(Rect(0f, y.toFloat(), 171f, y + 1f)).any { it.isNear(ink) }
            its = (0 until size).last(::hasLine) to size
        }
        return its
    }

    @Test
    fun `a chart is as high as its card, and its line stands at the lower edge of that`() {
        assertEquals("16 for the names, and 8 between them and the line", 176 to 200, lineIn(200))
        assertEquals("one with less room than for its words has none", 69 to 70, lineIn(70))
        assertEquals("without a height it is as high as it would like to be", 156 to 180, lineIn(null))
    }

    private val countries =
        listOf("Austria", "Germany", "Finland", "Singapore", "Italy", "Spain").mapIndexed { i, name ->
            NockerlBarRow(
                name,
                name,
                44 - i * 7,
            )
        }

    private fun ComposeUiTest.words(): List<String> =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
            .fetchSemanticsNodes()
            .filter { it.layoutInfo.isPlaced }
            .map { it.lines.layoutInput.text.text }

    @Test
    fun `bars share the height of their card, and the last line says how many have no room`() {
        fun seen(
            high: Int?,
            more: Int = 0,
            fills: Boolean = true,
        ): List<String> {
            lateinit var all: List<String>
            showInChat(content = {
                InCard(high) {
                    NockerlBarList(
                        countries,
                        over = "7 others",
                        more = more,
                        fillsHeight = fills,
                        contentDescription = "Countries",
                    )
                }
            }) { all = words() }
            return all
        }
        val names = countries.flatMap { listOf(it.label, "${it.value}") }
        // Each is 34 high, the line below them 20, and what is over 24. Above all of them 4 are free.
        assertEquals(names.take(4) + listOf("and 4 more", "7 others"), seen(high = 116))
        assertEquals(names + "7 others", seen(high = 240))
        assertEquals(names + "7 others", seen(high = null))
        assertEquals(names + listOf("and 1,000 more", "7 others"), seen(high = null, more = 1000))
        assertEquals(
            "also where it does not fill a card",
            names + listOf("and 3 more", "7 others"),
            seen(high = null, more = 3, fills = false),
        )
    }

    @Test
    fun `there, a bar is one sentence, and all of the room up to the next one opens it`() {
        val opened = mutableListOf<String>()
        showInChat(content = {
            InCard(160) {
                NockerlBarList(
                    countries.take(3),
                    onOpen = { opened += it },
                    fillsHeight = true,
                    contentDescription = "Countries",
                )
            }
        }) {
            assertEquals(listOf("Austria, 44", "Germany, 37", "Finland, 30"), readingOrder())
            onRoot().performTouchInput {
                click(Offset(170f, 54f))
                click(Offset(1f, 58f))
            }
            assertEquals(listOf("Austria", "Germany"), opened)
            assertTrue("nothing is cut off", cutOff().isEmpty())
        }
    }
}
