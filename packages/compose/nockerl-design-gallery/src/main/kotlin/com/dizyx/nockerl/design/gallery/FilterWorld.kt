package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyGridState
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.grid.rememberLazyGridState
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlFilterGroup
import com.dizyx.nockerl.design.components.NockerlFilterKind
import com.dizyx.nockerl.design.components.NockerlFilterPill
import com.dizyx.nockerl.design.components.NockerlFilterProject
import com.dizyx.nockerl.design.components.NockerlFilterValue
import com.dizyx.nockerl.design.components.NockerlProduct
import com.dizyx.nockerl.design.components.NockerlProductMark
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCard

/*
 * What the filter of a page has in the gallery and in the tests: a garden, a house and a boat, with 38 projects and some
 * widgets. The pictures of the web have the same ones.
 */

internal class Widget(
    val name: String,
    val kind: String,
    val project: String? = null,
)

private fun thin(path: String): ImageVector = drawing(path, thick = 1.5f)

internal val FilterKinds =
    listOf(
        NockerlFilterKind(
            "machines",
            "Infrastructure",
            thin(
                "M4 2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z" +
                    "M4 14h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM6 6h.01M6 18h.01",
            ),
            short = "Infra",
        ),
        NockerlFilterKind(
            "code",
            "Code",
            thin("M21 18a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM9 6a3 3 0 1 1-6 0a3 3 0 1 1 6 0ZM13 6h3a2 2 0 0 1 2 2v7M6 9v12"),
        ),
        NockerlFilterKind(
            "web",
            "Web",
            thin("M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0ZM12 2a14.5 14.5 0 0 0 0 20a14.5 14.5 0 0 0 0-20M2 12h20"),
        ),
        NockerlFilterKind(
            "security",
            "Security",
            thin(
                "M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2" +
                    " 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1zM9 12l2 2 4-4",
            ),
        ),
        NockerlFilterKind(
            "logs",
            "Logs",
            thin(
                "M15 12h-5M15 8h-5M19 17V5a2 2 0 0 0-2-2H4M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1" +
                    "a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3",
            ),
        ),
    )

internal val FilterGroups =
    listOf(
        NockerlFilterGroup("garden", "Garden"),
        NockerlFilterGroup("house", "House"),
        NockerlFilterGroup("boat", "Boat"),
    )

private fun project(
    group: String,
    name: String,
    works: Boolean = false,
) = NockerlFilterProject(name.lowercase().replace(Regex("[^a-z]+"), "-"), name, group = group, works = works)

/** The names of the garden begin with its own one. "Garden AI" has nothing but its letters without that. */
private fun garden(
    short: String,
    works: Boolean = false,
    mark: NockerlProduct? = null,
) = project("garden", "Garden $short", works).copy(
    short = short,
    picture = mark?.let { { NockerlProductMark(it, size = 22.dp, contentDescription = null) } },
)

internal val FilterProjects: List<NockerlFilterProject> =
    listOf(
        garden("AI", works = true),
        garden("Bees"),
        garden("Compost"),
        garden("Design", works = true, mark = NockerlProduct.DESIGN),
        project("garden", "Frost Warning & Automatic Window Agent"),
        project("garden", "Greenhouse", works = true),
        garden("Harvest"),
        garden("Kitchen Herbs"),
        garden("Pond"),
        garden("Security", mark = NockerlProduct.SECURITY),
        garden("Seeds"),
        garden("Shop"),
        garden("Tools"),
        garden("Voice", mark = NockerlProduct.VOICE),
        project("garden", "Watering", works = true),
        garden("Weather"),
    ) +
        listOf("Attic", "Bathroom", "Cellar", "Doorbell", "Energy Planning", "Garage", "Heating", "Kitchen", "Laundry")
            .map { project("house", it) } +
        listOf("Lights for the Stairs", "Music", "Roof", "Workshop", "Windows").map { project("house", it) } +
        listOf("Anchor", "Beekeepingassociation", "Crew", "Engine", "Harbor Fees", "Logbook", "Sails", "Tide Tables")
            .map { project("boat", it) }

/** The ones that somebody has used last, the newest one first. */
internal val FilterLast = listOf("garden-design", "greenhouse", "garden-ai", "garden-voice", "kitchen", "sails")

private fun widgets(
    kind: String,
    vararg all: Pair<String, String?>,
) = all.map { (name, project) -> Widget(name, kind, project) }

internal val Widgets: List<Widget> =
    widgets(
        "machines",
        "Pumps" to null,
        "Boiler" to "heating",
        "Solar roof" to "roof",
        "Batteries" to null,
        "Fans" to "greenhouse",
    ) +
        widgets("code", "Changes" to "garden-design", "Tests" to "garden-design", "Releases" to "garden-design") +
        widgets("code", "Reviews" to "garden-voice", "Branches" to "garden-shop", "Builds" to "logbook") +
        widgets("web", "Visitors" to "garden-shop", "Orders" to "garden-shop", "Domains" to null) +
        widgets("web", "Pages" to "garden-design", "Tides" to "tide-tables") +
        widgets(
            "security",
            "Doors" to "garden-security",
            "Keys" to "doorbell",
            "Windows" to "windows",
            "Fences" to null,
        ) +
        widgets(
            "logs",
            "Errors" to "watering",
            "Rain" to "garden-weather",
            "Frost" to "greenhouse",
            "Trips" to "logbook",
        )

/** What is on the page for a choice, as an app does it. */
internal fun shownFor(value: NockerlFilterValue): List<Widget> {
    val ofGroup = FilterProjects.filter { it.group == value.group }.map { it.id }
    val its = if (value.group == null) value.projects else ofGroup
    return Widgets.filter { (value.kind == null || it.kind == value.kind) && (its.isEmpty() || it.project in its) }
}

/** Which kinds have nothing for whoever is chosen. */
internal fun kindsFor(value: NockerlFilterValue): List<NockerlFilterKind> =
    FilterKinds.map { it.copy(isEmpty = shownFor(value.copy(kind = it.id)).isEmpty()) }

/** A page with widgets, which are only there to be filtered. */
@Composable
internal fun WidgetsPage(
    modifier: Modifier = Modifier,
    first: NockerlFilterValue = NockerlFilterValue(),
    isOpen: Boolean = false,
    animates: Boolean = true,
    page: LazyGridState = rememberLazyGridState(),
) = NockerlFacetedBackground(modifier, animate = animates) {
    var value by remember { mutableStateOf(first) }
    var tried by remember { mutableStateOf<NockerlFilterValue?>(null) }
    val shown = shownFor(tried ?: value)
    NockerlFilterPill(
        count = shown.size,
        says = "widgets",
        value = value,
        onChange = { value = it },
        modifier = Modifier.fillMaxSize(),
        kinds = kindsFor(tried ?: value),
        groups = FilterGroups,
        projects = FilterProjects,
        last = FilterLast,
        onTry = { tried = it },
        pageState = page,
        defaultExpanded = isOpen,
        insets = WindowInsets(0),
    ) { free -> WidgetGrid(shown, page, PaddingValues(12.dp, 24.dp, 12.dp, free)) }
}

@Composable
internal fun WidgetGrid(
    shown: List<Widget>,
    page: LazyGridState,
    around: PaddingValues,
) = LazyVerticalGrid(
    GridCells.Adaptive(180.dp),
    Modifier.fillMaxSize(),
    page,
    around,
    verticalArrangement = Arrangement.spacedBy(12.dp),
    horizontalArrangement = Arrangement.spacedBy(12.dp),
) {
    val colors = @Composable { LocalNockerlColors.current }
    item(span = { GridItemSpan(maxLineSpan) }) {
        val title = MaterialTheme.typography.headlineLarge
        Text(
            "Widgets",
            Modifier.padding(bottom = 4.dp),
            colors().onCanvas,
            style = title.copy(fontSize = 32.sp, lineHeight = 40.sp, fontWeight = FontWeight.ExtraLight),
        )
    }
    items(shown, key = { it.name }) { widget ->
        NockerlCard(Modifier.fillMaxWidth().height(180.dp)) {
            Column(Modifier.padding(16.dp)) {
                Text(widget.name, color = colors().onCard, style = MaterialTheme.typography.bodyMedium)
                val kind = FilterKinds.first { it.id == widget.kind }
                Text(kind.label, color = colors().onCardMuted, style = MaterialTheme.typography.bodyMedium)
            }
        }
    }
}
