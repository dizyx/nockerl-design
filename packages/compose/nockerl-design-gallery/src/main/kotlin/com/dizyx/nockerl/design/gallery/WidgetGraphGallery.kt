package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlBarList
import com.dizyx.nockerl.design.components.NockerlBarRow
import com.dizyx.nockerl.design.components.NockerlBarTone
import com.dizyx.nockerl.design.components.NockerlMark
import com.dizyx.nockerl.design.components.NockerlMarkLine
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import com.dizyx.nockerl.design.components.NockerlPeakTone
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetRows
import com.dizyx.nockerl.design.components.NockerlWidgetState

/** Graphs that are as high as their card, and the line with a mark at each time when something was wrong. */
@ShowkaseComposable(name = "Widget graphs", group = GROUP, widthDp = FOUR_CARDS, heightDp = 1090)
@Preview(widthDp = FOUR_CARDS, heightDp = 1090)
@Composable
fun GalleryWidgetGraphs() =
    WidgetCards {
        WidgetCard(0, 0, "Finished tasks", number = "23") { InCard(DAYS) }
        WidgetCard(1, 0, "Without a number") { InCard(DAYS) }
        WidgetCard(2, 0, "In a tall one", number = "142", high = 2) { InCard(DAYS) }
        WidgetCard(3, 0, "Visitors", number = "1,204", high = 2) { InCard(MONTH) }
        WidgetCard(
            0,
            1,
            "Traffic",
            number = "12 GB",
        ) { InCard(MONTH.map { it.copy(said = traffic(it.value.toInt())) }) }
        WidgetCard(1, 1, "Hardly any room", number = "4", about = "The last seven days") {
            Box(Modifier.wrapContentHeight(Alignment.Bottom).height(60.dp)) { InCard(DAYS) }
        }
        WidgetCard(0, 2, "What is left") { NockerlBarList(LEFT, max = 100, fillsHeight = true) }
        WidgetCard(1, 2, "Costs", number = "€ 64", high = 2) { NockerlBarList(COSTS, onOpen = {}, fillsHeight = true) }
        WidgetCard(2, 2, "Countries", number = "12") { NockerlBarList(COUNTRIES, fillsHeight = true) }
        WidgetCard(3, 2, "Errors", number = "3") { NockerlMarkLine(MARKS, from = "12 AM", to = "Now") }
        WidgetCard(0, 3, "A good day", number = "0") { NockerlMarkLine(emptyList(), from = "12 AM", to = "Now") }
        WidgetCard(2, 3, "Each is a button", number = "3") {
            NockerlMarkLine(MARKS, from = "12 AM", to = "Now", onOpen = {})
        }
        WidgetCard(0, 4, "Close to each other", number = "14", wide = 2) {
            NockerlMarkLine(CLOSE.mapIndexed { i, at -> NockerlMark("$i", at, "Mark ${i + 1}") }, "Dec 2", "Today")
        }
    }

/** With larger letters, fewer rows have room in a card of the same size, and a graph is a little lower. */
@ShowkaseComposable(name = "Widget graphs · Large font", group = GROUP, widthDp = FOUR_CARDS, heightDp = 235)
@Preview(widthDp = FOUR_CARDS, heightDp = 235)
@Composable
fun GalleryWidgetGraphsLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 1.5f)) {
        WidgetCards {
            WidgetCard(0, 0, "Finished tasks") { InCard(DAYS) }
            WidgetCard(1, 0, "Countries") { NockerlBarList(COUNTRIES, fillsHeight = true) }
            WidgetCard(2, 0, "Errors") { NockerlMarkLine(MARKS, from = "12 AM", to = "Now") }
            WidgetCard(3, 0, "Services") { NockerlWidgetRows(SERVICES) }
        }
    }

@Composable
private fun InCard(peaks: List<NockerlPeak>) = NockerlPeakChart(peaks, fillsHeight = true)

private val DAYS =
    listOf("Thu" to 14, "Fri" to 22, "Sat" to 9, "Sun" to 17, "Mon" to 31, "Tue" to 26, "Wed" to 23)
        .map { (day, many) -> NockerlPeak(day, day, many, tone = NockerlPeakTone.RUNS.takeIf { day == "Wed" }) }

private val MONTH =
    (WidgetDays.shop + WidgetDays.site + listOf(81, 54)).mapIndexed { i, many ->
        NockerlPeak("$i", if (i == 29) "Today" else "Dec ${i + 2}", many)
    }

private fun traffic(many: Int) = if (many > 60) "${many / 10.0} GB" else "${many * 100} MB"

private val LEFT =
    listOf(
        NockerlBarRow("a", "Website", 61, said = "61 %"),
        NockerlBarRow("b", "Photos", 88, said = "88 %"),
        NockerlBarRow("c", "Mail", 7, said = "7 %", tone = NockerlBarTone.WAITS),
    )

private val COSTS =
    listOf("Servers" to 41, "Pictures" to 14, "Mail" to 5, "Domains" to 3, "All others" to 1)
        .map { (name, many) -> NockerlBarRow(name, name, many, said = "€ $many") }

private val COUNTRIES =
    listOf("Austria", "Germany", "Finland", "Singapore", "Italy", "Spain")
        .mapIndexed { i, name -> NockerlBarRow(name, name, 44 - i * 7) }

private val MARKS =
    listOf(
        NockerlMark("a", at = 0.22f, label = "5:17 AM, website"),
        NockerlMark("b", at = 0.58f, label = "1:55 PM, mail"),
        NockerlMark("c", at = 0.83f, label = "7:02 PM, shop"),
    )

private val CLOSE = listOf(0f, .02f, .05f, .3f, .33f, .345f, .36f, .5f, .505f, .62f, .66f, .9f, .99f, 1f)

private val SERVICES =
    listOf(
        NockerlWidgetRow("site", "Website", state = NockerlWidgetState.DONE, end = "5 hours"),
        NockerlWidgetRow("mail", "Mail", state = NockerlWidgetState.WAITS, says = "Two letters wait"),
        NockerlWidgetRow("shop", "Shop", state = NockerlWidgetState.FAILED, end = "4 min"),
    )
