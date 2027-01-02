package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.Composable
import androidx.compose.ui.tooling.preview.Preview
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlWidgetColumn
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetRows
import com.dizyx.nockerl.design.components.NockerlWidgetSign.Letters
import com.dizyx.nockerl.design.components.NockerlWidgetState.DONE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.NockerlWidgetState.RUNS
import com.dizyx.nockerl.design.components.NockerlWidgetState.WAITS
import com.dizyx.nockerl.design.components.NockerlWidgetTable
import com.dizyx.nockerl.design.components.NockerlWidgetTableRow
import com.dizyx.nockerl.design.components.NockerlWidgetValue

/** Gallery entries for **what stands in a card of a page**: rows and a table. The graphs are in a file of their own. */

/** A sign, a name, and what stands at the end. The rows share the height of their card. */
@ShowkaseComposable(name = "Widget rows", group = GROUP, widthDp = FOUR_CARDS, heightDp = 1090)
@Preview(widthDp = FOUR_CARDS, heightDp = 1090)
@Composable
fun GalleryWidgetRows() =
    WidgetCards {
        WidgetCard(0, 0, "Services") { NockerlWidgetRows(SERVICES) }
        WidgetCard(1, 0, "Open changes", number = "6", high = 2) { NockerlWidgetRows(OPEN_CHANGES, lines = 2) }
        WidgetCard(2, 0, "Newest changes", high = 2) { NockerlWidgetRows(NEWEST_CHANGES) }
        WidgetCard(3, 0, "Keys") { NockerlWidgetRows(KEYS) }
        WidgetCard(0, 1, "More than there is room for") { NockerlWidgetRows(pictures(200)) }
        WidgetCard(3, 1, "Each is a button") { NockerlWidgetRows(WAITING, onOpen = {}) }
        WidgetCard(0, 2, "Projects", about = "The last two weeks", high = 2) { NockerlWidgetRows(PROJECTS) }
        WidgetCard(1, 2, "Sites", about = "The last two weeks", high = 2) { NockerlWidgetRows(SITES, onOpen = {}) }
        WidgetCard(2, 2, "Only a few", high = 2) { NockerlWidgetRows(SERVICES.map { it.copy(state = DONE) }) }
        WidgetCard(3, 2, "Long words") { NockerlWidgetRows(LONG_WORDS) }
        WidgetCard(3, 3, "Not all were sent") { NockerlWidgetRows(pictures(3), more = 194) }
        WidgetCard(0, 4, "One alone") { NockerlWidgetRows(pictures(1)) }
        WidgetCard(1, 4, "In a wide card", wide = 2) {
            NockerlWidgetRows(
                listOf(
                    NockerlWidgetRow(
                        "a",
                        "Two small graphs",
                        WidgetSigns.design,
                        says = "Nockerl Design",
                        end = "4 min",
                    ),
                    NockerlWidgetRow(
                        "b",
                        "A faster list",
                        Letters("Sh"),
                        says = "Shop",
                        end = "2 hours",
                        state = FAILED,
                    ),
                ),
            )
        }
        WidgetCard(3, 4, "Leads out") { NockerlWidgetRows(LEADS_OUT, onOpen = {}) }
    }

/** A name, and a few values behind it. All rows are equally high. */
@ShowkaseComposable(name = "Widget table", group = GROUP, widthDp = FOUR_CARDS, heightDp = 660)
@Preview(widthDp = FOUR_CARDS, heightDp = 660)
@Composable
fun GalleryWidgetTable() =
    WidgetCards {
        WidgetCard(0, 0, "Servers") { NockerlWidgetTable(SERVERS, columns = COLUMNS.take(2)) }
        WidgetCard(1, 0, "Cluster", number = "68 %", high = 2) { NockerlWidgetTable(NODES, columns = COLUMNS) }
        WidgetCard(2, 0, "Domains") {
            NockerlWidgetTable(
                listOf(
                    row("shop.example", NockerlWidgetValue("9 days", WAITS)),
                    row("photos.example", "51 days"),
                    row("mail.example", NockerlWidgetValue("ended", FAILED)),
                ),
            )
        }
        WidgetCard(3, 0, "Only a few", high = 2) {
            NockerlWidgetTable(listOf(row("Design", "2.13.0"), row("Voice", "1.9.2"), row("Shop", "0.4.1")))
        }
        WidgetCard(0, 1, "Checks, each a button") {
            NockerlWidgetTable(
                rows =
                    listOf("Two small graphs" to RUNS, "Fewer words" to DONE, "A faster list of all things" to FAILED)
                        .map { (name, state) -> row(name, NockerlWidgetValue(state = state)) },
                onOpen = {},
            )
        }
        WidgetCard(2, 1, "More than there is room for") {
            NockerlWidgetTable(List(200) { row("Server ${it + 1}", "${it * 37 % 100} %") }, columns = COLUMNS.take(1))
        }
        WidgetCard(0, 2, "Long words") {
            NockerlWidgetTable(
                listOf(
                    row("Internationalizations", "longer than a day", "4"),
                    row("All others", NockerlWidgetValue("nobody has asked", WAITS)),
                ),
            )
        }
        WidgetCard(1, 2, "In a wide card", wide = 2) { NockerlWidgetTable(NODES.take(3), columns = COLUMNS, more = 3) }
        WidgetCard(3, 2, "Sites") {
            NockerlWidgetTable(
                listOf("garden.example" to "41 GB", "pond.example" to "12 GB", "greenhouse.example" to "1 GB")
                    .map { (name, uses) -> row(name, uses).copy(external = true) },
                onOpen = {},
            )
        }
    }

private val SERVICES =
    listOf(
        NockerlWidgetRow("site", "Website", state = DONE, end = "5 hours"),
        NockerlWidgetRow("mail", "Mail", state = RUNS, end = "starts"),
        NockerlWidgetRow("shop", "Shop", state = FAILED, end = "4 min"),
    )

private val OPEN_CHANGES =
    listOf(
        NockerlWidgetRow("a", "Two small graphs", WidgetSigns.design, state = RUNS),
        NockerlWidgetRow("b", "The list of files gets its own search", WidgetSigns.design, state = RUNS),
        NockerlWidgetRow("c", "One look for the cards of all things that are on sale", Letters("Sh"), state = DONE),
        NockerlWidgetRow("d", "A faster list", Letters("Sh"), state = FAILED),
        NockerlWidgetRow("e", "Internationalizations and what they need", Letters("We"), state = WAITS),
        NockerlWidgetRow("f", "Fewer words", WidgetSigns.voice, state = DONE),
    )

private val NEWEST_CHANGES =
    listOf(
        NockerlWidgetRow("a", "Less words on a card", WidgetSigns.design, says = "8:06 PM"),
        NockerlWidgetRow("b", "Peaks on their line", WidgetSigns.design, says = "7:54 PM"),
        NockerlWidgetRow("c", "The names of files and folders", Letters("Sh"), says = "7:41 PM"),
        NockerlWidgetRow("d", "Who wrote it", Letters("We"), says = "7:12 PM"),
        NockerlWidgetRow(
            id = "e",
            name = "Pages stay open",
            sign = Letters("Sh"),
            says = "6:55 PM, and it was a long day for all of them",
        ),
        NockerlWidgetRow("f", "Old words end", WidgetSigns.voice, says = "5:20 PM"),
    )

private val KEYS =
    listOf(
        NockerlWidgetRow("a", "Shop", WidgetSigns.key, end = "now"),
        NockerlWidgetRow("b", "Old phone", WidgetSigns.key, end = "91 days", state = WAITS),
        NockerlWidgetRow("c", "Wrong code", WidgetSigns.key, end = "never", state = FAILED),
    )

private val WAITING =
    listOf("Send the letter" to "Shop", "Read the answer" to "Website", "Choose a picture" to "Voice")
        .map { (name, project) -> NockerlWidgetRow(name, name, says = project, state = WAITS) }

private val PROJECTS =
    listOf(
        NockerlWidgetRow("a", "Nockerl Design", WidgetSigns.design, values = WidgetDays.shop),
        NockerlWidgetRow("b", "Nockerl Voice", WidgetSigns.voice, values = WidgetDays.site),
        NockerlWidgetRow("c", "Shop", Letters("Sh"), values = WidgetDays.app),
        NockerlWidgetRow("d", "Website", Letters("We"), values = listOf(3)),
        NockerlWidgetRow("e", "Photos", Letters("Ph"), values = emptyList()),
    )

private val SITES =
    listOf(
        NockerlWidgetRow("a", "shop.example", end = "18 GB", values = WidgetDays.shop),
        NockerlWidgetRow("b", "a-very-long-name.example", end = "7 GB", values = WidgetDays.site),
        NockerlWidgetRow("c", "photos.example", end = "91 GB", state = WAITS, values = WidgetDays.app),
    )

private val LEADS_OUT =
    listOf(
        NockerlWidgetRow("garden", "garden.example", external = true),
        NockerlWidgetRow("pond", "pond.example", end = "12 GB", external = true),
        NockerlWidgetRow("long", "A name much too long for this card", external = true),
    )

private val LONG_WORDS =
    listOf(
        NockerlWidgetRow("a", "Internationalizations and all others", state = FAILED, end = "longer than a day"),
        NockerlWidgetRow("b", "Internationalizations", Letters("ABCD"), end = "1 min"),
        NockerlWidgetRow("c", "Nothing beside it, and no room for all of it"),
    )

private fun pictures(many: Int) =
    List(many) { NockerlWidgetRow("$it", "Picture ${it + 1}", state = DONE, end = "${it + 1} min") }

private val COLUMNS =
    listOf(
        NockerlWidgetColumn("Load", WidgetSigns.load),
        NockerlWidgetColumn("Memory", WidgetSigns.memory),
        NockerlWidgetColumn("How warm it is", WidgetSigns.warmth),
    )

private fun row(
    name: String,
    vararg values: Any,
) = NockerlWidgetTableRow(name, name, values.map { it as? NockerlWidgetValue ?: NockerlWidgetValue("$it") })

private val SERVERS = listOf(row("website", "41 %", "18 GB"), row("shop", "62 %", "7 GB"), row("mail", "8 %", "1 GB"))

private val NODES =
    listOf("72 81 61", "68 80 58", "71 81 60", "58 79 55", "74 82 63", "66 80 57").mapIndexed { i, all ->
        val (load, memory, warm) = all.split(" ")
        row("Node ${i + 1}", "$load %", "$memory %", "$warm°")
    }
