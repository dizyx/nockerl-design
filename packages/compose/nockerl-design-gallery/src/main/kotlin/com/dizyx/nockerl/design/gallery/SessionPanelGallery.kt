package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlIconButton
import com.dizyx.nockerl.design.components.NockerlSegmented
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlSelectChosen
import com.dizyx.nockerl.design.components.NockerlSessionChipsBar
import com.dizyx.nockerl.design.components.NockerlSessionPanel
import com.dizyx.nockerl.design.components.NockerlSwitch
import com.dizyx.nockerl.design.components.NockerlTextArea
import com.dizyx.nockerl.design.components.nockerlPanelRow
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/** A new session panel out of the pill, on a phone of 443dp. */
@ShowkaseComposable(name = "SessionPanel · New 443dp", group = GROUP, widthDp = PANEL_PHONE)
@Preview(widthDp = PANEL_PHONE)
@Composable
fun GallerySessionPanelNewPhone() = PanelStage { PanelBar(PanelKind.NEW) }

/** An existing session panel out of the pill, on a phone of 443dp. */
@ShowkaseComposable(name = "SessionPanel · Existing 443dp", group = GROUP, widthDp = PANEL_PHONE)
@Preview(widthDp = PANEL_PHONE)
@Composable
fun GallerySessionPanelExistingPhone() = PanelStage { PanelBar(PanelKind.EXISTING) }

/** One page deeper inside an existing session panel, on a phone of 443dp. */
@ShowkaseComposable(name = "SessionPanel · Confirm 443dp", group = GROUP, widthDp = PANEL_PHONE)
@Preview(widthDp = PANEL_PHONE)
@Composable
fun GallerySessionPanelConfirmPhone() = PanelStage { PanelBar(PanelKind.CONFIRM) }

/** A new session panel on a foldable of 852dp: the choice sits in the head. */
@ShowkaseComposable(name = "SessionPanel · New 852dp", group = GROUP, widthDp = PANEL_FOLD)
@Preview(widthDp = PANEL_FOLD)
@Composable
fun GallerySessionPanelNewFoldable() = PanelStage { PanelBar(PanelKind.NEW) }

/** An existing session panel on a foldable of 852dp. */
@ShowkaseComposable(name = "SessionPanel · Existing 852dp", group = GROUP, widthDp = PANEL_FOLD)
@Preview(widthDp = PANEL_FOLD)
@Composable
fun GallerySessionPanelExistingFoldable() = PanelStage { PanelBar(PanelKind.EXISTING) }

/** One page deeper inside an existing session panel on a foldable of 852dp. */
@ShowkaseComposable(name = "SessionPanel · Confirm 852dp", group = GROUP, widthDp = PANEL_FOLD)
@Preview(widthDp = PANEL_FOLD)
@Composable
fun GallerySessionPanelConfirmFoldable() = PanelStage { PanelBar(PanelKind.CONFIRM) }

/** A new session panel on a tablet of 1280dp. */
@ShowkaseComposable(name = "SessionPanel · New 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GallerySessionPanelNewTablet() = PanelStage { PanelBar(PanelKind.NEW) }

/** An existing session panel on a tablet of 1280dp. */
@ShowkaseComposable(name = "SessionPanel · Existing 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GallerySessionPanelExistingTablet() = PanelStage { PanelBar(PanelKind.EXISTING) }

/** One page deeper inside an existing session panel on a tablet of 1280dp. */
@ShowkaseComposable(name = "SessionPanel · Confirm 1280dp", group = GROUP, widthDp = TABLET)
@Preview(widthDp = TABLET)
@Composable
fun GallerySessionPanelConfirmTablet() = PanelStage { PanelBar(PanelKind.CONFIRM) }

/** The Fork page in the open panel with two rows, on a phone of 443dp. */
@ShowkaseComposable(name = "SessionPanel · Fork 443dp", group = GROUP, widthDp = PANEL_PHONE, heightDp = 640)
@Preview(widthDp = PANEL_PHONE, heightDp = 640)
@Composable
fun GallerySessionPanelForkPhone() = PanelStage { ForkPanelBar(isWide = false) }

/** The Fork page in the open panel with two rows beside each other, on a foldable of 852dp. */
@ShowkaseComposable(name = "SessionPanel · Fork 852dp", group = GROUP, widthDp = PANEL_FOLD, heightDp = 520)
@Preview(widthDp = PANEL_FOLD, heightDp = 520)
@Composable
fun GallerySessionPanelForkFoldable() = PanelStage { ForkPanelBar(isWide = true) }

private enum class PanelKind { NEW, EXISTING, CONFIRM }

@Composable
private fun PanelStage(content: @Composable () -> Unit) =
    NockerlFacetedBackground(animate = false) {
        Box(
            modifier = Modifier.fillMaxWidth().padding(horizontal = Space.space3, vertical = Space.space5),
            contentAlignment = Alignment.TopCenter,
        ) { content() }
    }

@Composable
private fun PanelBar(kind: PanelKind) {
    val sessions = withLeft(0.6f).take(3)
    NockerlSessionChipsBar(
        sessions = sessions,
        open = "main",
        onOpen = {},
        title = "Greenhouse",
        onTitle = {},
        onAdd = {},
        onHold = {},
        tools = GreenhouseTools,
        panelAbout = if (kind == PanelKind.NEW) "new" else "pm",
        onPanelClose = {},
        panel = {
            when (kind) {
                PanelKind.NEW -> SampleNewPanel()
                PanelKind.EXISTING -> SampleExistingPanel(confirm = false)
                PanelKind.CONFIRM -> SampleExistingPanel(confirm = true)
            }
        },
    )
}

@Composable
internal fun SampleNewPanel() =
    NockerlSessionPanel(
        title = "Rain Gauge",
        onTitleChange = {},
        isNew = true,
        choice = {
            NockerlSegmented(
                options = listOf("Cloud agent", "Nockerl AI"),
                selected = "Cloud agent",
                onSelect = {},
                label = { it },
                modifier = Modifier.fillMaxWidth(),
                segmentIcon = { if (it == "Cloud agent") PanelStar else null },
            )
        },
        onStart = {},
        page = "cloud",
    ) {
        SampleTiles("Account", SampleAccounts, SampleAccounts[1])
        SampleOpeningFields(SampleFields, open = null)
    }

@Composable
internal fun SampleExistingPanel(confirm: Boolean) {
    val colors = LocalNockerlColors.current
    NockerlSessionPanel(
        title = "PM",
        onTitleChange = {},
        isNew = false,
        trailing = {
            Row(
                horizontalArrangement = Arrangement.spacedBy(Space.space2),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(PanelStar, contentDescription = null, Modifier.size(17.dp), tint = colors.onChromeMuted)
                Text(
                    "Cloud agent",
                    color = colors.onChromeMuted,
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Light),
                )
            }
        },
        page = if (confirm) "confirm" else "main",
    ) {
        if (!confirm) {
            SampleTiles("Account", SampleAccounts, SampleAccounts[1])
            SampleOpeningFields(SampleFields, open = null)
        } else {
            SampleTiles("Account", SampleAccounts, SampleAccounts[0])
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Space.space1),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    "The 2 others on Studio, too",
                    color = colors.onChrome,
                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Light),
                    modifier = Modifier.weight(1f),
                )
                NockerlSwitch(checked = true, onCheckedChange = {})
            }
            Text(
                "Each running session finishes its current step and continues on the chosen account.",
                color = colors.onChromeMuted,
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Light),
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Space.space2, Alignment.End),
            ) {
                NockerlButton("Back", onClick = {}, variant = NockerlButtonVariant.GHOST)
                NockerlButton("Switch and go on", onClick = {}, variant = NockerlButtonVariant.PRIMARY)
            }
        }
    }
}

@Composable
private fun ForkPanelBar(isWide: Boolean) {
    val sessions = withLeft(0.71f).take(3)
    NockerlSessionChipsBar(
        sessions = sessions,
        open = "pm",
        onOpen = {},
        title = "Greenhouse",
        onTitle = {},
        onAdd = {},
        onHold = {},
        panelAbout = "pm",
        onPanelClose = {},
        panel = { SampleForkPanel(isWide = isWide, onStart = {}) },
    )
}

@Composable
internal fun SampleForkPanel(
    isWide: Boolean,
    onStart: () -> Unit = {},
) {
    val colors = LocalNockerlColors.current
    NockerlSessionPanel(
        title = "Fork",
        onStart = onStart,
        startLabel = "Start all",
        page = "fork",
        foot = {
            NockerlButton(
                text = "Another one",
                onClick = {},
                variant = NockerlButtonVariant.GHOST,
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                leadingContent = { Icon(PanelPlus, contentDescription = null, Modifier.size(16.dp)) },
            )
        },
    ) {
        Text(
            "Each one has the whole chat until here, and goes its own way.",
            color = colors.onChromeMuted,
            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Light),
        )
        if (isWide) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Space.space3),
            ) {
                SampleForkRow(
                    id = "south",
                    text = "Check the rain gauge along the south ridge",
                    account = SampleForkAccounts[0],
                    modifier = Modifier.weight(1f),
                )
                SampleForkRow(
                    id = "east",
                    text = "Read the soil sensors by the east fence",
                    account = SampleForkAccounts[2],
                    modifier = Modifier.weight(1f),
                )
            }
        } else {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Space.space3),
            ) {
                SampleForkRow(
                    id = "south",
                    text = "Check the rain gauge along the south ridge",
                    account = SampleForkAccounts[0],
                    modifier = Modifier.fillMaxWidth(),
                )
                SampleForkRow(
                    id = "east",
                    text = "Read the soil sensors by the east fence",
                    account = SampleForkAccounts[2],
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        }
    }
}

internal data class SampleForkAccount(
    val id: String,
    val name: String,
    val note: String,
    val secondary: String,
)

internal val SampleForkAccounts =
    listOf(
        SampleForkAccount("p2", "Personal 2", "38% left", "38% left"),
        SampleForkAccount("p1", "Personal 1", "26% left", "26% left, reads the whole chat once"),
        SampleForkAccount("club", "Alpine Club", "100% left", "100% left, reads the whole chat once"),
    )

@Composable
private fun SampleForkRow(
    id: String,
    text: String,
    account: SampleForkAccount,
    modifier: Modifier = Modifier,
) {
    var chosen by remember(account) { mutableStateOf(account) }
    NockerlTextArea(
        value = text,
        onValueChange = {},
        label = "Idea $id",
        showLabel = false,
        minLines = 1,
        maxLines = 4,
        restLines = 2,
        onMic = {},
        modifier = modifier.nockerlPanelRow(id),
        corner = {
            NockerlIconButton(
                icon = PanelCross,
                contentDescription = "Remove $id",
                onClick = {},
                size = 32.dp,
            )
        },
        accessory = {
            NockerlSelect(
                label = "Account for $id",
                options = SampleForkAccounts,
                selected = chosen,
                onSelect = { chosen = it },
                optionLabel = { it.name },
                optionSecondary = { it.secondary },
                optionWhenChosen = { NockerlSelectChosen(it.name, it.note) },
                quiet = true,
            )
        },
    )
}

private val PanelStar = drawing("M12 6v12M17.2 9 6.8 15M6.8 9l10.4 6")
private val PanelCross = drawing("M18 6 6 18M6 6l12 12", thick = 1.75f)
private val PanelPlus = drawing("M12 5v14M5 12h14", thick = 1.75f)
private const val PANEL_PHONE = 443
private const val PANEL_FOLD = 852
