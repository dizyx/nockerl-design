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
import com.dizyx.nockerl.design.components.NockerlWidgetShape
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.SQUARE
import com.dizyx.nockerl.design.components.NockerlWidgetShape.TALL
import com.dizyx.nockerl.design.components.NockerlWidgetShape.WIDE
import com.dizyx.nockerl.design.components.NockerlWidgetState.FAILED
import com.dizyx.nockerl.design.components.nockerlWidgetBody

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
