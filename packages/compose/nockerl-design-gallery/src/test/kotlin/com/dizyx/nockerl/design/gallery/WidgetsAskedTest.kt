package com.dizyx.nockerl.design.gallery

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import com.dizyx.nockerl.design.components.NockerlBarList
import com.dizyx.nockerl.design.components.NockerlBarRow
import com.dizyx.nockerl.design.components.NockerlMark
import com.dizyx.nockerl.design.components.NockerlMarkLine
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetColumn
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetLargeBody
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetRowAction
import com.dizyx.nockerl.design.components.NockerlWidgetRowActionState
import com.dizyx.nockerl.design.components.NockerlWidgetRowDetail
import com.dizyx.nockerl.design.components.NockerlWidgetRows
import com.dizyx.nockerl.design.components.NockerlWidgetShape
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import com.dizyx.nockerl.design.components.NockerlWidgetSign.Letters
import com.dizyx.nockerl.design.components.NockerlWidgetState.DONE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.NockerlWidgetState.WAITS
import com.dizyx.nockerl.design.components.NockerlWidgetTable
import com.dizyx.nockerl.design.components.NockerlWidgetTableRow
import com.dizyx.nockerl.design.components.NockerlWidgetValue
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.components.nockerlWidgetLargeBody
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/** What stands in a card says beforehand how high it will be, as every other part does. */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w411dp-h891dp-xxhdpi")
class WidgetsAskedTest {
    @Before
    fun host() = declareHostActivity()

    private val rows =
        listOf(
            NockerlWidgetRow("a", "Internationalizations and all others", state = FAILED, end = "longer than a day"),
            NockerlWidgetRow("b", "Two small graphs", WidgetSigns.design, says = "Nockerl Design", state = WAITS),
            NockerlWidgetRow("c", "Shop", Letters("Sh"), end = "now"),
        )
    private val table =
        listOf(
            NockerlWidgetTableRow("a", "website", listOf(NockerlWidgetValue("41 %"), NockerlWidgetValue(state = DONE))),
            NockerlWidgetTableRow("b", "a-very-long-name.example", emptyList(), says = "since yesterday"),
        )
    private val columns = listOf(NockerlWidgetColumn("Load", WidgetSigns.load), NockerlWidgetColumn("Traffic"))
    private val bars = rows.map { NockerlBarRow(it.id, it.name, it.name.length) }
    private val month = List(30) { NockerlPeak("$it", "Dec ${it + 1}", it) }

    private val parts =
        mapOf<String, @Composable () -> Unit>(
            "rows" to { NockerlWidgetRows(rows) },
            "rows that open" to { NockerlWidgetRows(rows, lines = 2, more = 7, onOpen = {}) },
            "many rows" to { NockerlWidgetRows(List(40) { NockerlWidgetRow("$it", "Row $it") }) },
            "no rows" to { NockerlWidgetRows(emptyList()) },
            "small mountains behind a sign" to
                { NockerlWidgetRows(rows.drop(1).map { it.copy(values = listOf(1, 4, 2)) }) },
            "small mountains below a name" to
                { NockerlWidgetRows(rows.take(1).map { it.copy(values = listOf(1, 4, 2)) }) },
            "a table" to { NockerlWidgetTable(table) },
            "a table with a head" to { NockerlWidgetTable(table, columns = columns, more = 3, onOpen = {}) },
            "a line with marks" to
                { NockerlMarkLine(listOf(NockerlMark("a", .5f, "7:02 PM")), from = "12 AM", to = "Now") },
            "marks that open" to
                { NockerlMarkLine(listOf(NockerlMark("a", .5f, "7:02 PM")), "12 AM", "Now", onOpen = {}) },
            "a line without a mark" to { NockerlMarkLine(emptyList(), from = "12 AM", to = "Now") },
            "bars in a card" to { NockerlBarList(bars, over = "7 others", more = 4, fillsHeight = true) },
            "peaks in a card" to { NockerlPeakChart(month.take(7), fillsHeight = true) },
            "mountains in a card" to { NockerlPeakChart(month, fillsHeight = true) },
        )

    private val cards =
        mapOf<String, @Composable () -> Unit>(
            "only a title" to { NockerlWidget("Errors") },
            "a number" to
                { NockerlWidget("Errors", value = "3", says = "today", about = "All of them", state = FAILED) },
            "a number in two lines" to
                { NockerlWidget("Errors", value = "1,204,000,000,000,000,000,000", state = WAITS) },
            "it loads" to { NockerlWidget("Errors", isLoading = true) },
            "it could not load" to { NockerlWidget("Errors", hasFailed = true, onRetry = {}) },
            "words of the app" to
                { NockerlWidget("Errors", value = "3") { Text("There is nothing else to say. ".repeat(9)) } },
        ) +
            mapOf(
                "marks" to WidgetSent.MARKS,
                "a week" to WidgetSent.WEEK,
                "two weeks" to WidgetSent.DAYS,
                "rows in a card" to WidgetSent.WORKS,
                "a table in a card" to WidgetSent.SERVERS,
                "a log" to WidgetSent.LOG,
                "a sentence" to WidgetSent.ERROR,
                "pictures" to WidgetSent.PICTURES,
                "something newer" to WidgetSent.NEWER,
            ).mapValues { (_, json) ->
                { NockerlWidget("Errors", value = "3", body = nockerlWidgetBody(json), onOpen = {}) }
            } +
            mapOf<String, @Composable () -> Unit>(
                "a large card with graph and rows" to {
                    NockerlWidget(
                        "Errors",
                        value = "3",
                        body = nockerlWidgetBody(WidgetSent.MARKS),
                        largeBody =
                            nockerlWidgetLargeBody(
                                """[${WidgetSent.MARKS}, ${WidgetSent.WORKS}, ${WidgetSent.ERROR}]""",
                            ),
                    )
                },
            )

    @Composable
    private fun Page(
        vararg shapes: NockerlWidgetShape,
        onAdd: (() -> Unit)? = null,
        onOrder: ((List<String>) -> Unit)? = null,
        onRemove: ((String) -> Unit)? = null,
        grows: NockerlWidgetShape? = null,
        large: List<String> = emptyList(),
    ) = NockerlWidgetGrid(
        widgets = shapes.mapIndexed { i, shape -> NockerlWidgetGridItem("$i", "Errors", shape, grows = grows) },
        large = large,
        onOrder = onOrder,
        onRemove = onRemove,
        onAdd = onAdd,
    ) { _, _ ->
        NockerlWidget(
            "Errors",
            value = "3",
            body = nockerlWidgetBody(WidgetSent.MARKS),
            largeBody =
                listOf(
                    NockerlWidgetLargeBody(nockerlWidgetBody(WidgetSent.MARKS)!!),
                    NockerlWidgetLargeBody(nockerlWidgetBody(WidgetSent.WORKS)!!, title = "Latest"),
                ),
        )
    }

    private val pages =
        mapOf<String, @Composable () -> Unit>(
            "nobody on it" to { Page() },
            "only the plus" to { Page(onAdd = {}) },
            "each shape" to { Page(TALL, SQUARE, LARGE, WIDE, SQUARE, onAdd = {}) },
            "with a card that has grown" to { Page(SQUARE, SQUARE, TALL, grows = LARGE, large = listOf("1")) },
            "with holding and menu" to { Page(SQUARE, TALL, WIDE, onOrder = {}, onRemove = {}, onAdd = {}) },
            "with an open row inside a large card" to {
                val cdn =
                    listOf(
                        NockerlWidgetRow(
                            id = "shop",
                            name = "shop.example",
                            says = "12,300 requests",
                            end = "640 MB",
                            details =
                                listOf(
                                    NockerlWidgetRowDetail("12,300", "requests"),
                                    NockerlWidgetRowDetail("640 MB", "traffic"),
                                    NockerlWidgetRowDetail("71 %", "from the cache"),
                                    NockerlWidgetRowDetail("$0.18", "this month"),
                                    NockerlWidgetRowDetail("shop.example\nwww.shop.example", "addresses"),
                                ),
                            action =
                                NockerlWidgetRowAction(
                                    label = "Empty the cache",
                                    state = NockerlWidgetRowActionState.DONE,
                                    result = "Emptied just now",
                                ),
                        ),
                    )
                NockerlWidgetGrid(
                    widgets = listOf(NockerlWidgetGridItem("cdn", "CDN", LARGE, grows = LARGE)),
                    large = listOf("cdn"),
                ) { _, _ ->
                    NockerlWidget("CDN", value = "98 %", says = "from the cache") {
                        NockerlPeakChart(month.take(14), fillsHeight = true)
                        NockerlWidgetRows(cdn, defaultOpen = "shop")
                    }
                }
            },
        )

    @Test
    fun `every part says beforehand how high it will be`() = asked(parts, 1f, 1.3f, 2f)

    @Test
    fun `it does so when it gets all of the room, too`() = asked(parts, 1f, takesAll = true)

    @Test
    fun `and so does a card, whatever stands in it`() = asked(cards, 1f, 2f)

    @Test
    fun `also a card that gets all of the room`() = asked(cards, 1f, takesAll = true)

    @Test
    fun `and a whole page of them`() {
        asked(pages, 1f, 2f)
        asked(pages, 1f, takesAll = true)
    }
}
