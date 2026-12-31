package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlNavLine
import com.dizyx.nockerl.design.components.NockerlPageHead
import com.dizyx.nockerl.design.components.NockerlPageWord
import com.dizyx.nockerl.design.components.NockerlSettingsRow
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
                for ((name, water) in listOf("north" to 40, "south" to 25, "pond" to 120)) {
                    NockerlSettingsRow(name, onClick = {}, value = "$water l a minute")
                }
            }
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
