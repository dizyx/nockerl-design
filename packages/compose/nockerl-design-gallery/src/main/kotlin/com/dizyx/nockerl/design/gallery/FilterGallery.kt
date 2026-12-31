package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFilterValue

/** At the lower edge of a page: how many widgets there are, and that nothing is chosen. */
@ShowkaseComposable(name = "FilterPill · 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443, heightDp = 860)
@Composable
fun GalleryFilterPill() = WidgetsPage(Modifier.size(443.dp, 860.dp), animates = false)

/** Open on a phone: the projects of one group at a time. A kind and a project have their outlines. */
@ShowkaseComposable(name = "FilterPill · Open 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443, heightDp = 860)
@Composable
fun GalleryFilterPillOpen() = WidgetsPage(Modifier.size(443.dp, 860.dp), Chosen, isOpen = true, animates = false)

/** Several projects from more than one group. Each of them has an outline of its own, and the pill has three signs and a number. */
@ShowkaseComposable(name = "FilterPill · Several 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443, heightDp = 860)
@Composable
fun GalleryFilterPillSeveral() = WidgetsPage(Modifier.size(443.dp, 860.dp), Several, isOpen = true, animates = false)

/** Open on a tablet: all groups beside each other, and the search at the end of the last one. */
@ShowkaseComposable(name = "FilterPill · Open 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET, heightDp = 800)
@Composable
fun GalleryFilterPillTablet() = WidgetsPage(Modifier.size(TABLET.dp, 800.dp), Chosen, isOpen = true, animates = false)

/** Open on a foldable: the groups beside each other, and as wide as they can be on this page. */
@ShowkaseComposable(name = "FilterPill · Open 852dp", group = GROUP, widthDp = OPEN_FOLD)
@Preview(widthDp = OPEN_FOLD, heightDp = 883)
@Composable
fun GalleryFilterPillFoldable() =
    WidgetsPage(Modifier.size(OPEN_FOLD.dp, 883.dp), Several, isOpen = true, animates = false)

/** Open on a tablet that stands upright. */
@ShowkaseComposable(name = "FilterPill · Open 800dp", group = GROUP, widthDp = UPRIGHT)
@Preview(widthDp = UPRIGHT, heightDp = 1280)
@Composable
fun GalleryFilterPillUpright() =
    WidgetsPage(Modifier.size(UPRIGHT.dp, 1280.dp), Chosen, isOpen = true, animates = false)

/** With letters twice as large, three things stand beside each other instead of six. The rows are higher, and the card scrolls. */
@ShowkaseComposable(name = "FilterPill · Large font 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443, heightDp = 860)
@Composable
fun GalleryFilterPillLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 2f)) {
        WidgetsPage(Modifier.size(443.dp, 860.dp), Chosen, isOpen = true, animates = false)
    }

internal val Chosen = NockerlFilterValue(kind = "code", projects = listOf("garden-design"))
internal val Several = NockerlFilterValue(projects = listOf("garden-design", "garden-voice", "kitchen", "sails"))

/** How wide the pages of the two are. */
private const val OPEN_FOLD = 852
private const val UPRIGHT = 800
