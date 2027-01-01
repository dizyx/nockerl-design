package com.dizyx.nockerl.design.gallery

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetLargeBody
import com.dizyx.nockerl.design.components.NockerlWidgetShape
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.nockerlWidgetBody
import com.dizyx.nockerl.design.components.nockerlWidgetLargeBody

/** Gallery entries for **a page with many small cards**: a [NockerlWidgetGrid] on a phone, on a tablet, and with large letters. */

/** One card of the page, and what a server has sent for it. */
private class OnPage(
    val title: String,
    val shape: NockerlWidgetShape,
    json: String,
    val value: String? = null,
    val says: String? = null,
) {
    val body = nockerlWidgetBody(json)
}

/** Each shape at least once. The last ones go up into the places that the large and the wide one have left free. */
private val page by lazy {
    listOf(
        OnPage("Errors", SQUARE, WidgetSent.MARKS, "3", "today"),
        OnPage("Services", TALL, WidgetSent.SERVICES),
        OnPage("Log", LARGE, WidgetSent.LOG),
        OnPage("Traffic", WIDE, WidgetSent.DAYS, "12 GB", "in two weeks"),
        OnPage("Servers", SQUARE, WidgetSent.LOAD),
        OnPage("Finished tasks", SQUARE, WidgetSent.WEEK, "142", "this week"),
    )
}

@Composable
private fun Page() =
    WidgetCards {
        NockerlWidgetGrid(
            widgets = page.map { NockerlWidgetGridItem(it.title, name = it.title, shape = it.shape) },
            onAdd = {},
        ) { id, _ ->
            val its = page.single { it.title == id }
            NockerlWidget(
                title = its.title,
                value = its.value,
                says = its.says,
                state = if (id == "Errors") FAILED else null,
                body = its.body,
                sign = ::widgetSign,
            )
        }
    }

@ShowkaseComposable(name = "WidgetGrid · 443dp", group = GROUP, widthDp = 443, heightDp = 1289)
@Preview(widthDp = 443, heightDp = 1289)
@Composable
fun GalleryWidgetGridPhone() = Page()

@ShowkaseComposable(name = "WidgetGrid · 1000dp", group = GROUP, widthDp = 1000, heightDp = 754)
@Preview(widthDp = 1000, heightDp = 754)
@Composable
fun GalleryWidgetGridWide() = Page()

/** Seven lines need more room than a square has, so each row is higher than wide. */
@ShowkaseComposable(name = "WidgetGrid · Large font 443dp", group = GROUP, widthDp = 443, heightDp = 970)
@Preview(widthDp = 443, heightDp = 970)
@Composable
fun GalleryWidgetGridLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 2f)) { Page() }

/** One card that can grow, with both its small and its large bodies. */
private class GrowingCard(
    val title: String,
    val shape: NockerlWidgetShape,
    val grows: NockerlWidgetShape?,
    smallJson: String,
    largeJson: String? = null,
    val value: String? = null,
    val says: String? = null,
) {
    val body = nockerlWidgetBody(smallJson)
    val largeBody: List<NockerlWidgetLargeBody> = largeJson?.let(::nockerlWidgetLargeBody).orEmpty()
}

private val growingPage by lazy {
    val keyRows =
        listOf(
            "Photos",
            "Letters",
            "Weather",
            "Maps",
            "Payments",
            "Calendar",
            "Translations",
            "Post",
            "Trains",
            "Music",
            "Search",
            "Books",
        ).mapIndexed { i, name -> """{"id": "$name", "name": "$name", "end": "${2 + i * 3} min"}""" }
    val keysJson = """{"kind": "rows", "rows": $keyRows}"""
    val errorsLargeJson =
        """[
            ${WidgetSent.MARKS},
            {"kind": "rows", "rows": [
                {"id": "c", "sign": "project:website", "name": "The answer took longer than 30 seconds", "says": "Website", "end": "7:54 PM"},
                {"id": "b", "sign": "project:mail", "name": "A page has not been found", "says": "Mail", "end": "1:55 PM"},
                {"id": "a", "sign": "project:shop", "name": "The connection was lost", "says": "Shop", "end": "5:10 AM"}
            ]}
        ]"""
    val serversLargeJson =
        """[
            {"kind": "table",
             "columns": [{"sign": "cpu", "label": "Load"}, {"label": "Mem"}, {"label": "Traffic"}],
             "rows": [
                 {"id": "web", "name": "website", "says": "8 cores, 16 GB", "values": ["41 %", "63 %", "18 GB"]},
                 {"id": "shop", "name": "shop", "says": "4 cores, 8 GB", "values": ["12 %", "44 %", "6 GB"]},
                 {"id": "mail", "name": "mail", "says": "2 cores, 4 GB", "values": ["3 %", "29 %", "1 GB"]}
             ]},
            {"kind": "table", "title": "Backups",
             "rows": [
                 {"id": "b1", "name": "website", "values": ["5:12 AM", "2.7 GB"]},
                 {"id": "b2", "name": "shop", "values": ["5:14 AM", "17 GB"]},
                 {"id": "b3", "name": "mail", "values": ["5:15 AM", "40 MB"]}
             ]}
        ]"""
    val trafficLargeJson =
        """[
            ${WidgetSent.DAYS},
            {"kind": "bars", "title": "By place", "bars": [
                {"id": "vienna", "label": "Vienna", "value": 44, "said": "44 GB"},
                {"id": "graz", "label": "Graz", "value": 31, "said": "31 GB"},
                {"id": "linz", "label": "Linz", "value": 11, "said": "11 GB"},
                {"id": "salzburg", "label": "Salzburg", "value": 6, "said": "6 GB"}
            ]}
        ]"""
    listOf(
        GrowingCard("Errors", SQUARE, LARGE, WidgetSent.MARKS, errorsLargeJson, "3", "today"),
        GrowingCard("Servers", SQUARE, LARGE, WidgetSent.LOAD, serversLargeJson),
        GrowingCard("Traffic", SQUARE, LARGE, WidgetSent.DAYS, trafficLargeJson, "62 GB", "in two weeks"),
        GrowingCard("Keys", SQUARE, TALL, keysJson, "[$keysJson]", "12"),
        GrowingCard("The newest one", SQUARE, null, WidgetSent.ERROR),
    )
}

@Composable
private fun GrownPage(large: List<String>) =
    WidgetCards {
        NockerlWidgetGrid(
            widgets =
                growingPage.map {
                    NockerlWidgetGridItem(
                        it.title,
                        name = it.title,
                        shape = it.shape,
                        grows = it.grows,
                    )
                },
            large = large,
        ) { id, _ ->
            val its = growingPage.single { it.title == id }
            NockerlWidget(
                title = its.title,
                value = its.value,
                says = its.says,
                state = if (id == "Errors") FAILED else null,
                body = its.body,
                largeBody = its.largeBody,
                sign = ::widgetSign,
            )
        }
    }

@ShowkaseComposable(name = "WidgetGrid · Grown 443dp", group = GROUP, widthDp = 443, heightDp = 1289)
@Preview(widthDp = 443, heightDp = 1289)
@Composable
fun GalleryWidgetGridGrownPhone() = GrownPage(listOf("Errors", "Servers", "Keys"))

@ShowkaseComposable(name = "WidgetGrid · Grown 1000dp", group = GROUP, widthDp = 1000, heightDp = 960)
@Preview(widthDp = 1000, heightDp = 960)
@Composable
fun GalleryWidgetGridGrownWide() = GrownPage(listOf("Errors", "Traffic", "Servers"))
