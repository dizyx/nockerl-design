package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlBarList
import com.dizyx.nockerl.design.components.NockerlBarRow
import com.dizyx.nockerl.design.components.NockerlBarTone
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import com.dizyx.nockerl.design.components.NockerlPeakTone
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCard

/** Gallery entries for the **two small graphs**, in cards as a start page has them. */

/** A name, its number, and a bar below them. */
@ShowkaseComposable(name = "BarList", group = GROUP, heightDp = 1000)
@Preview(heightDp = 1000)
@Composable
fun GalleryBarList() =
    StartPage {
        GraphCard("What the tools did today") { NockerlBarList(TOOLS, over = "2,967 files read, 588 of them twice") }
        GraphCard("Open tasks by their priority") { NockerlBarList(PRIORITIES) }
        GraphCard("How full the disks are") { NockerlBarList(DISKS, max = 100) }
        GraphCard("What is not usual") {
            NockerlBarList(
                bars =
                    listOf(
                        NockerlBarRow("large", "One that is a thousand times as large as all others", 5000),
                        NockerlBarRow("small", "Very small", 5, tone = NockerlBarTone.RUNS),
                        NockerlBarRow("none", "Internationalization", 0),
                    ),
            )
        }
    }

/** One line with a peak for each value. */
@ShowkaseComposable(name = "PeakChart", group = GROUP, heightDp = 1000)
@Preview(heightDp = 1000)
@Composable
fun GalleryPeakChart() =
    StartPage {
        GraphCard("Open tasks by their priority") {
            NockerlPeakChart(PRIORITIES.map { NockerlPeak(it.id, it.label, it.value) })
        }
        GraphCard("Done in this week") { NockerlPeakChart(WEEK, height = 96.dp) }
        TwoCards(
            "Names in two lines" to
                { NockerlPeakChart(PRIORITIES.map { NockerlPeak(it.id, it.label, it.value) }, height = 72.dp) },
            "Numbers without room" to
                { NockerlPeakChart(WEEK.map { it.copy(value = it.value.toInt() * 997) }, height = 72.dp) },
        )
        TwoCards(
            "Only one" to { NockerlPeakChart(listOf(NockerlPeak("done", "Done", 2967)), height = 72.dp) },
            "All are zero" to { NockerlPeakChart(WEEK.map { it.copy(value = 0) }, height = 72.dp) },
        )
    }

/** More than ten values are the mountains of the logo. Without words they fit into a row. */
@ShowkaseComposable(name = "PeakChart · Many values", group = GROUP, heightDp = 1000)
@Preview(heightDp = 1000)
@Composable
fun GalleryPeakChartMany() =
    StartPage {
        GraphCard("Messages of the last 30 days") { NockerlPeakChart(MONTH, height = 110.dp) }
        TwoCards(
            "The same here" to { NockerlPeakChart(MONTH, height = 72.dp) },
            "24 hours" to { NockerlPeakChart(HOURS, height = 72.dp, valueFormat = { "%.1f GB".format(it) }) },
        )
        GraphCard("The last two weeks") {
            for ((name, days) in listOf(
                "Bookshop" to MONTH.take(14),
                "Garden" to MONTH.takeLast(14),
                "Weather" to WEEK,
            )) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        name,
                        Modifier.weight(1f),
                        LocalNockerlColors.current.onCard,
                        style = MaterialTheme.typography.bodyMedium,
                    )
                    NockerlPeakChart(days, Modifier.width(132.dp), height = 26.dp)
                }
            }
        }
    }

/** With larger letters, there is more room above the drawing and below it. */
@ShowkaseComposable(name = "PeakChart · Large font", group = GROUP, heightDp = 1000)
@Preview(heightDp = 1000)
@Composable
fun GalleryPeakChartLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 1.5f)) {
        StartPage {
            GraphCard("What the tools did") { NockerlBarList(TOOLS.take(2)) }
            GraphCard("Done in this week") { NockerlPeakChart(WEEK, height = 96.dp) }
            GraphCard("The last 30 days") { NockerlPeakChart(MONTH, height = 96.dp) }
        }
    }

/** On the triangles, as wide as a phone. */
@Composable
private fun StartPage(content: @Composable () -> Unit) =
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        Column(
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) { content() }
    }

/** The card and its title belong to the app. */
@Composable
private fun GraphCard(
    title: String,
    modifier: Modifier = Modifier,
    side: Int = 24,
    content: @Composable () -> Unit,
) = NockerlCard(modifier = modifier.fillMaxWidth()) {
    Column(
        modifier = Modifier.padding(start = side.dp, top = 20.dp, end = side.dp, bottom = 24.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        val large =
            MaterialTheme.typography.bodyLarge.copy(
                fontSize = 18.sp,
                lineHeight = 24.sp,
                fontWeight = FontWeight.Light,
            )
        val style = if (side < 24) MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Normal) else large
        Text(text = title, style = style, color = LocalNockerlColors.current.onCard)
        content()
    }
}

/** Two cards beside each other, 168 for what is in each of them. */
@Composable
private fun TwoCards(vararg cards: Pair<String, @Composable () -> Unit>) =
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        for ((title, content) in cards) GraphCard(title, Modifier.weight(1f), side = 10, content)
    }

private fun tool(
    name: String,
    icon: ImageVector,
    value: Int,
    tone: NockerlBarTone? = null,
) = NockerlBarRow(
    id = name,
    label = name,
    value = value,
    icon = { Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp)) },
    tone = tone,
)

private val TOOLS =
    listOf(
        tool("Commands", TerminalIcon, 113),
        tool("Changed files", PencilIcon, 32),
        tool("Searches", SearchIcon, 18, NockerlBarTone.RUNS),
        tool("Web pages", GlobeIcon, 5),
    )

private val PRIORITIES =
    listOf("Urgent" to 4, "High" to 41, "Medium" to 93, "Low" to 32, "None" to 11).map { (name, value) ->
        NockerlBarRow(name, name, value, tone = NockerlBarTone.URGENT.takeIf { name == "Urgent" })
    }

private val DISKS =
    listOf(
        NockerlBarRow("dashboard", "Dashboard", 47, said = "38 of 80 GB"),
        NockerlBarRow("gateway", "Gateway", 91, said = "218 of 240 GB", tone = NockerlBarTone.WAITS),
        NockerlBarRow("backups", "Backups", 12, said = "0.6 of 5 TB"),
    )

private val WEEK =
    listOf("Mon" to 12, "Tue" to 31, "Wed" to 0, "Thu" to 18, "Fri" to 44, "Sat" to 7, "Sun" to 23).map { (day, many) ->
        NockerlPeak(day, day, many, tone = NockerlPeakTone.RUNS.takeIf { day == "Sun" })
    }

private fun numbers(all: String) = all.split(" ").map { it.toInt() }

private val MONTH =
    numbers("31 44 28 62 57 12 8 39 71 66 48 83 21 5 52 47 90 64 73 18 11 58 96 77 69 102 34 15 81 54")
        .mapIndexed { i, value -> NockerlPeak("$i", if (i == 29) "Today" else "Dec ${i + 1}", value) }

private val HOURS =
    numbers("4 2 1 6 9 14 22 31 47 38 52 61 44 57 73 66 49 35 58 71 84 62 40 17").mapIndexed { i, value ->
        val name = if (i == 23) "Now" else "${(i + 11) % 12 + 1} ${if (i < 12) "AM" else "PM"}"
        NockerlPeak("$i", name, value / 40.0)
    }
