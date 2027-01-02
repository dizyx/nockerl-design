package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlListItemRow
import com.dizyx.nockerl.design.components.NockerlNavLine
import com.dizyx.nockerl.design.components.NockerlPageHead
import com.dizyx.nockerl.design.components.NockerlPageWord
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlCard

/** A page that belongs to no project and has a few pages of its own. Beside the line, its words stand further in. */
@ShowkaseComposable(name = "PageHead · 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET, heightDp = 800)
@Composable
fun GalleryPageHeadTablet() = Pumps(TABLET, 800)

/** Below the line, everything is a little smaller. The number at the last sign of the line has two digits here. */
@ShowkaseComposable(name = "PageHead · 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443, heightDp = 480)
@Composable
fun GalleryPageHeadPhone() = Pumps(443, 480)

/** A page inside of another one on a tablet: the way back stands above, and the name on its own line below. */
@ShowkaseComposable(name = "PageHead · Subpage 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET, heightDp = 520)
@Composable
fun GalleryPageHeadSubpageTablet() = Subpage(TABLET, 520)

/** A page inside of another one on a phone. */
@ShowkaseComposable(name = "PageHead · Subpage 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443, heightDp = 480)
@Composable
fun GalleryPageHeadSubpagePhone() = Subpage(443, 480)

/** Without a line: a title, the way back, and more words than there is room for. */
@ShowkaseComposable(name = "PageHead · Alone 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443)
@Composable
fun GalleryPageHeadAlone() =
    NockerlFacetedBackground(animate = false) {
        Column(Modifier.fillMaxWidth()) {
            NockerlPageHead(
                listOf(NockerlPageWord("tasks", "Tasks", count = 24)),
                open = "tasks",
                actions = { NewOne() },
            )
            NockerlPageHead(PumpWords, open = "pumps", back = "Pumps", onBack = {}, actions = { NewOne() })
            NockerlPageHead(MoreWords, open = "heating")
            NockerlPageHead(MoreWords, open = "windows")
            NockerlPageHead(MoreWords, open = "power", actions = { NewOne() })
        }
    }

/** With a search: the magnifier in front of the buttons, and the field in the place of everything else. */
@ShowkaseComposable(name = "PageHead · Search 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GalleryPageHeadSearchTablet() = Searches()

/** The same on a phone. */
@ShowkaseComposable(name = "PageHead · Search 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443)
@Composable
fun GalleryPageHeadSearch() = Searches()

/** With larger letters, the signs keep their size, and the letters of the field get larger. */
@ShowkaseComposable(name = "PageHead · Search, large font 443dp", group = GROUP, widthDp = 443)
@Preview(widthDp = 443)
@Composable
fun GalleryPageHeadSearchLargeFont() =
    CompositionLocalProvider(LocalDensity provides Density(LocalDensity.current.density, fontScale = 1.3f)) {
        Searches()
    }

@Composable
private fun Searches() =
    NockerlFacetedBackground(animate = false) {
        Column(Modifier.fillMaxWidth()) {
            val tasks = listOf(NockerlPageWord("tasks", "Tasks", count = 24))
            NockerlPageHead(tasks, open = "tasks", onSearch = {}, actions = { NewOne() })
            NockerlPageHead(tasks, open = "tasks", search = "tomato", onSearch = {}, actions = { NewOne() })
            NockerlPageHead(MoreWords, open = "heating", onSearch = {}, actions = { NewOne() })
            NockerlPageHead(PumpWords, open = "pumps", back = "Pumps", onBack = {}, onSearch = {})
        }
    }

@Composable
private fun Pumps(
    width: Int,
    height: Int,
) = NockerlNavLine(
    projects = Projects,
    open = "cluster",
    onOpen = {},
    modifier = Modifier.size(width.dp, height.dp),
    places = Places.map { if (it.id == "inbox") it.copy(count = 23) else it },
    groups = Groups,
    onAdd = {},
    animateBackground = false,
    insets = WindowInsets(0),
) {
    Column(Modifier.widthIn(max = 948.dp)) {
        NockerlPageHead(PumpWords, open = "pumps", actions = { NewOne() })
        val isPhone = width < 600
        val card = if (isPhone) Modifier.padding(12.dp) else Modifier.padding(24.dp, 20.dp, 32.dp)
        NockerlCard(card) {
            Column {
                OnePump("north", 40)
                HorizontalDivider(color = LocalNockerlColors.current.divider)
                OnePump("south", 25)
                HorizontalDivider(color = LocalNockerlColors.current.divider)
                OnePump("pond", 120)
            }
        }
    }
}

@Composable
private fun Subpage(
    width: Int,
    height: Int,
) = NockerlNavLine(
    projects = Projects,
    open = "settings",
    onOpen = {},
    modifier = Modifier.size(width.dp, height.dp),
    places = Places.map { if (it.id == "inbox") it.copy(count = 2) else it },
    groups = Groups,
    onAdd = {},
    animateBackground = false,
    insets = WindowInsets(0),
) {
    Column(Modifier.widthIn(max = 948.dp)) {
        NockerlPageHead(
            pages = listOf(NockerlPageWord("settings", "Settings")),
            open = "settings",
            back = "Settings",
            onBack = {},
            title = "Projects",
            onSearch = {},
            actions = { NewOne() },
        )
        val isPhone = width < 600
        val card = if (isPhone) Modifier.padding(12.dp) else Modifier.padding(24.dp, 20.dp, 32.dp)
        NockerlCard(card) {
            Column {
                OnePump("Greenhouse", 40)
                HorizontalDivider(color = LocalNockerlColors.current.divider)
                OnePump("Pond", 25)
                HorizontalDivider(color = LocalNockerlColors.current.divider)
                OnePump("Kitchen", 120)
            }
        }
    }
}

@Composable
private fun OnePump(
    name: String,
    litres: Int,
) {
    val colors = LocalNockerlColors.current
    NockerlListItemRow(
        leadingMark = { Icon(PumpIcon, contentDescription = null, Modifier.size(20.dp), tint = colors.onCard) },
        modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp),
        trailing = { Text("Runs", color = colors.onCard, style = MaterialTheme.typography.bodyMedium) },
    ) {
        Column(Modifier.weight(1f)) {
            Text(name, color = colors.onCard, style = MaterialTheme.typography.bodyMedium)
            Text("$litres l a minute", color = colors.onCardMuted, style = MaterialTheme.typography.bodySmall)
        }
    }
}

@Composable
private fun NewOne() = NockerlIconButton(PlusIcon, "New pump", onClick = {}, iconSize = 22.dp)

internal val PumpWords =
    listOf(
        NockerlPageWord("heating", "Heating"),
        NockerlPageWord("pumps", "Pumps", count = 3),
        NockerlPageWord("light", "Light"),
        NockerlPageWord("doors", "Doors"),
    )

/** More than have room beside each other on a phone. */
internal val MoreWords = PumpWords + NockerlPageWord("windows", "Windows") + NockerlPageWord("power", "Power")

private val PlusIcon = drawing("M5 12h14M12 5v14", thick = 1.5f)
private val PumpIcon =
    drawing(
        "M5 3h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" +
            "M5 13h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2ZM7 7h.01M7 17h.01",
        thick = 1.5f,
    )
