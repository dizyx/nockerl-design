package com.dizyx.nockerl.design.gallery

import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.test.ComposeUiTest
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.click
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.onRoot
import androidx.compose.ui.test.performTouchInput
import com.dizyx.nockerl.design.components.NockerlWidgetColumn
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.NockerlWidgetState.WAITS
import com.dizyx.nockerl.design.components.NockerlWidgetTable
import com.dizyx.nockerl.design.components.NockerlWidgetTableRow
import com.dizyx.nockerl.design.components.NockerlWidgetValue
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** The table of a card: what a screen reader says, a row that misses something, and how many rows have room. */
@OptIn(ExperimentalTestApi::class)
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w443dp-h970dp-mdpi")
class WidgetTableTest {
    @Before
    fun host() {
        declareHostActivity()
        turnScreenReaderOn()
    }

    private val opened = mutableListOf<String>()
    private val columns =
        listOf(NockerlWidgetColumn("Load", WidgetSigns.load), NockerlWidgetColumn("Traffic", WidgetSigns.memory))

    private fun row(
        name: String,
        vararg values: NockerlWidgetValue,
        canOpen: Boolean = true,
    ) = NockerlWidgetTableRow(name, name, values.toList(), canOpen = canOpen)

    private fun servers(many: Int) = List(many) { row("Server ${it + 1}", NockerlWidgetValue("$it %")) }

    private fun shown(
        rows: List<NockerlWidgetTableRow>,
        columns: List<NockerlWidgetColumn> = emptyList(),
        high: Int? = null,
        more: Int = 0,
        then: ComposeUiTest.() -> Unit,
    ) = showInChat(content = {
        InCard(high) {
            NockerlWidgetTable(
                rows,
                columns = columns,
                more = more,
                onOpen = { opened += it },
                contentDescription = "Servers",
            )
        }
    }) { then() }

    /** The words that somebody sees, and where they are. */
    private fun ComposeUiTest.seen(): Map<String, SemanticsNode> =
        onAllNodes(SemanticsMatcher.keyIsDefined(SemanticsActions.GetTextLayoutResult), useUnmergedTree = true)
            .fetchSemanticsNodes()
            .filter { it.layoutInfo.isPlaced }
            .associateBy { it.lines.layoutInput.text.text }

    @Test
    fun `every row is one sentence, and each value has the word of its column`() {
        val rows =
            listOf(
                row("website", NockerlWidgetValue("41 %"), NockerlWidgetValue("18 GB")),
                row(
                    "shop",
                    NockerlWidgetValue("91 %", WAITS),
                    NockerlWidgetValue(state = FAILED),
                ).copy(says = "since 4 PM"),
            )
        shown(rows, columns) {
            val said =
                listOf(
                    "website, Load: 41 %, Traffic: 18 GB",
                    "shop, since 4 PM, Load: 91 %, waits, Traffic: failed",
                )
            assertEquals(said, readingOrder())
            onNode(hasContentDescription("Servers")).assertExists()
        }
    }

    @Test
    fun `a row may have fewer values, and one with more than there are signs keeps all of them`() {
        val values = listOf("1", "2", "3").map { NockerlWidgetValue(it) }.toTypedArray()
        shown(listOf(row("one", *values), row("two")), columns.take(1)) {
            assertEquals(listOf("one, Load: 1, 2, 3", "two"), readingOrder())
            assertEquals(
                "the last one ends where the card does",
                IN_CARD.toFloat(),
                seen().getValue("3").place.right,
                1f,
            )
        }
    }

    @Test
    fun `without a height every row has enough room for a finger, and all of it is the button`() {
        val rows =
            listOf(
                row("First", NockerlWidgetValue("1")),
                row("Second", canOpen = false),
                row("Third", NockerlWidgetValue("3")),
            )
        shown(rows) {
            val places = onAllNodes(hasClickAction()).fetchSemanticsNodes().map { it.place }
            assertEquals(listOf(2f to 50f, 98f to 146f), places.map { it.top to it.bottom })
            onRoot().performTouchInput {
                click(Offset(170f, 3f))
                click(Offset(85f, 70f))
                click(Offset(2f, 145f))
            }
            assertEquals(listOf("First", "Third"), opened)
        }
    }

    @Test
    fun `as many rows as have room below the head, and the last line says how many more there are`() {
        fun there(
            many: Int,
            columns: List<NockerlWidgetColumn> = emptyList(),
            more: Int = 0,
        ): Pair<Int, String?> {
            lateinit var seen: List<String>
            shown(servers(many), columns, high = 2 + 127, more) { seen = readingOrder() }
            val (rows, others) = seen.partition { it.startsWith("Server ") }
            return rows.size to others.singleOrNull()
        }
        assertEquals(5 to null, there(5))
        assertEquals(3 to "and 2 more", there(5, columns))
        assertEquals(4 to "and 246 more", there(200, more = 50))
    }

    @Test
    fun `all rows are equally high, and only a few begin at the top of a high card`() {
        fun tops(
            many: Int,
            high: Int,
        ): List<Float> {
            lateinit var all: List<Float>
            shown(servers(many), high = high) {
                all =
                    onAllNodes(
                        hasContentDescription("Server ", substring = true),
                    ).fetchSemanticsNodes().map { it.place.top }
            }
            return all
        }
        assertEquals(listOf(2f, 38f, 74f), tops(3, 110))
        assertEquals(listOf(2f, 50f, 98f), tops(3, 330))
        assertEquals(listOf(2f, 67f, 132f, 197f, 262f), tops(5, 327))
    }

    @Test
    fun `a column is as wide as its widest value, and words without room end with dots`() {
        val rows =
            listOf(
                row("website", NockerlWidgetValue("41 %"), NockerlWidgetValue("118 GB")),
                row("a-very-long-name.example", NockerlWidgetValue("8 %"), NockerlWidgetValue("1 GB")),
            )
        shown(rows, columns) {
            val seen = seen()
            assertEquals(
                "the values end below each other",
                seen.getValue("118 GB").place.right,
                seen.getValue("1 GB").place.right,
                .5f,
            )
            assertEquals(seen.getValue("41 %").place.right, seen.getValue("8 %").place.right, .5f)
            assertEquals(IN_CARD.toFloat(), seen.getValue("118 GB").place.right, .5f)
            val name = seen.getValue("a-very-long-name.example")
            assertEquals(true, name.lines.isLineEllipsized(0))
            assertEquals("and 11 are free behind it", 11f, seen.getValue("41 %").place.left - name.place.right, 1f)
        }
        val long =
            listOf(
                row(
                    "Internationalizations",
                    NockerlWidgetValue("longer than a day"),
                    NockerlWidgetValue("nobody has asked"),
                ),
            )
        shown(long) {
            val seen = seen()
            assertEquals(listOf(true, true, true), seen.values.map { it.lines.isLineEllipsized(0) })
            assertEquals("the names keep some room", true, seen.getValue("Internationalizations").place.width >= 38)
        }
    }
}
