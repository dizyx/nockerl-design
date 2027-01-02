package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlPeak
import com.dizyx.nockerl.design.components.NockerlPeakChart
import com.dizyx.nockerl.design.components.NockerlWidget
import com.dizyx.nockerl.design.components.NockerlWidgetGrid
import com.dizyx.nockerl.design.components.NockerlWidgetGridItem
import com.dizyx.nockerl.design.components.NockerlWidgetRow
import com.dizyx.nockerl.design.components.NockerlWidgetRowAction
import com.dizyx.nockerl.design.components.NockerlWidgetRowActionState
import com.dizyx.nockerl.design.components.NockerlWidgetRowDetail
import com.dizyx.nockerl.design.components.NockerlWidgetRows
import com.dizyx.nockerl.design.components.NockerlWidgetShape.LARGE

/** Gallery entries for **a row in a large widget that opens**: closed, open, running, done, full CDN, and failed. */

private val cdnDays =
    listOf(31, 44, 28, 62, 57, 12, 8, 39, 71, 66, 48, 83, 21, 52).mapIndexed { i, value ->
        NockerlPeak(
            "d$i",
            if (i == 0) {
                "Dec 20"
            } else if (i == 13) {
                "Now"
            } else {
                "Dec ${20 + i}"
            },
            value,
        )
    }

private fun cdnSampleRows(
    shopState: NockerlWidgetRowActionState? = null,
    shopResult: String? = null,
    fivePairs: Boolean = false,
    mixed: Boolean = false,
): List<NockerlWidgetRow> {
    val shopDetails =
        if (fivePairs) {
            listOf(
                NockerlWidgetRowDetail("12,300", "requests"),
                NockerlWidgetRowDetail("640 MB", "traffic"),
                NockerlWidgetRowDetail("71 %", "from the cache"),
                NockerlWidgetRowDetail("$0.18", "this month"),
                NockerlWidgetRowDetail("shop.example\nwww.shop.example\ncdn.shop.example", "addresses"),
            )
        } else {
            listOf(
                NockerlWidgetRowDetail("12,300", "requests"),
                NockerlWidgetRowDetail("640 MB", "traffic"),
                NockerlWidgetRowDetail("71 %", "from the cache"),
            )
        }
    return listOf(
        NockerlWidgetRow(
            id = "garden",
            name = "garden.example",
            says = "41,000 requests",
            end = "1.2 GB",
            details =
                listOf(
                    NockerlWidgetRowDetail("41,000", "requests"),
                    NockerlWidgetRowDetail("1.2 GB", "traffic"),
                    NockerlWidgetRowDetail("88 %", "from the cache"),
                ),
            action = NockerlWidgetRowAction("Empty the cache"),
        ),
        NockerlWidgetRow(
            id = "shop",
            name = "shop.example",
            says = "12,300 requests",
            end = "640 MB",
            details = shopDetails,
            action = NockerlWidgetRowAction("Empty the cache", state = shopState, result = shopResult),
        ),
        NockerlWidgetRow(
            id = "photos",
            name = "photos.example",
            says = "8,100 requests",
            end = "18 GB",
            details =
                if (mixed) {
                    emptyList()
                } else {
                    listOf(
                        NockerlWidgetRowDetail("8,100", "requests"),
                        NockerlWidgetRowDetail("18 GB", "traffic"),
                        NockerlWidgetRowDetail("Off", "cache"),
                    )
                },
        ),
        NockerlWidgetRow(
            id = "pond",
            name = "pond.example",
            says = "940 requests",
            end = "31 MB",
            details =
                listOf(
                    NockerlWidgetRowDetail("940", "requests"),
                    NockerlWidgetRowDetail("31 MB", "traffic"),
                    NockerlWidgetRowDetail("93 %", "from the cache"),
                ),
            action = NockerlWidgetRowAction("Empty the cache"),
        ),
    )
}

@Composable
private fun CdnMoment(
    id: String,
    defaultOpen: String? = null,
    state: NockerlWidgetRowActionState? = null,
    result: String? = null,
    fivePairs: Boolean = false,
    mixed: Boolean = false,
) = Box(Modifier.width(419.dp)) {
    NockerlWidgetGrid(
        widgets = listOf(NockerlWidgetGridItem(id, "CDN", LARGE, grows = LARGE)),
        large = listOf(id),
        contentDescription = "CDN",
    ) { _, _ ->
        NockerlWidget("CDN", value = "98 %", says = "from the cache") {
            NockerlPeakChart(cdnDays, fillsHeight = true, contentDescription = "Requests of the last two weeks")
            NockerlWidgetRows(
                rows = cdnSampleRows(state, result, fivePairs, mixed),
                defaultOpen = defaultOpen,
                contentDescription = "Websites",
            )
        }
    }
}

@ShowkaseComposable(name = "Widget row opens", group = GROUP, widthDp = 886, heightDp = 1320)
@Preview(widthDp = 886, heightDp = 1320)
@Composable
fun GalleryWidgetRowOpens() =
    WidgetCards {
        Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                CdnMoment("closed")
                CdnMoment("open", defaultOpen = "shop")
            }
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                CdnMoment("running", defaultOpen = "shop", state = NockerlWidgetRowActionState.RUNS)
                CdnMoment(
                    "done",
                    defaultOpen = "shop",
                    state = NockerlWidgetRowActionState.DONE,
                    result = "Emptied just now",
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(16.dp)) {
                CdnMoment("cdn-full", defaultOpen = "shop", fivePairs = true)
                CdnMoment(
                    "failed",
                    defaultOpen = "shop",
                    state = NockerlWidgetRowActionState.FAILED,
                    result = "Could not reach the CDN",
                    mixed = true,
                )
            }
        }
    }
