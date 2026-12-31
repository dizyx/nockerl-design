package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlRadioGroup
import com.dizyx.nockerl.design.components.NockerlRadioTile
import com.dizyx.nockerl.design.components.NockerlRadioTileState
import com.dizyx.nockerl.design.components.NockerlRadioVariant

/** One thing out of two or three, and what it says about itself. */
internal class SampleTile(
    val name: String,
    val description: String? = null,
    val tile: NockerlRadioTile = NockerlRadioTile(),
)

private val Chip =
    drawing(
        "M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 9h6v6H9ZM12 20v2M12 2v2M2 12h2M20 12h2",
    )
private val Cloud = drawing("M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z")

internal val SampleAccounts =
    listOf(
        SampleTile("Home", "4% left", NockerlRadioTile(used = 0.96f, note = "empty by 4 PM")),
        SampleTile("Studio", "38% left", NockerlRadioTile(used = 0.62f, note = "until Sun 11 PM")),
        SampleTile("Work", tile = NockerlRadioTile(disabledBecause = "The company refuses the login")),
    )

private val Elsewhere = SampleTile("Cloud", "338 models", NockerlRadioTile(icon = Cloud, note = "costs money"))

/** A model on a computer at home, as it is, while another one is loading, and when nobody answers. */
internal val SamplePlaces =
    listOf(
        SampleTile("Local", "coder-small", NockerlRadioTile(icon = Chip, note = "1M context, sees pictures")),
        SampleTile(
            "Local",
            "coder-large",
            NockerlRadioTile(icon = Chip, note = "loading for 4 minutes", state = NockerlRadioTileState.BUSY),
        ),
        SampleTile(
            "Local",
            "No answer",
            NockerlRadioTile(
                icon = Chip,
                note = "Try again",
                noteIcon = Icons.Outlined.Refresh,
                state = NockerlRadioTileState.WARNING,
            ),
        ),
    ).map { listOf(it, Elsewhere) }

@Composable
internal fun SampleTiles(
    label: String,
    tiles: List<SampleTile>,
    chosen: SampleTile?,
    modifier: Modifier = Modifier,
    showLabel: Boolean = false,
    invalid: Boolean = false,
    onSelect: (SampleTile) -> Unit = {},
) = NockerlRadioGroup(
    label = label,
    options = tiles,
    selected = chosen,
    onSelect = onSelect,
    optionLabel = { it.name },
    modifier = modifier.fillMaxWidth(),
    optionDescription = { it.description },
    variant = NockerlRadioVariant.TILE,
    invalid = invalid,
    optionTile = { it.tile },
    showLabel = showLabel,
)

@Composable
private fun AllTiles() =
    GalleryGroupFullWidth {
        Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(20.dp)) {
            SampleTiles("Account", SampleAccounts, SampleAccounts[1], showLabel = true)
            for (tiles in SamplePlaces) SampleTiles("Place", tiles, tiles[0])
        }
    }

/** Accounts, and places that a model runs on, on a phone. */
@ShowkaseComposable(name = "RadioGroup · Tiles", group = GROUP)
@Preview
@Composable
fun GalleryRadioTiles() = AllTiles()

/** The same with more room: the note stands beside the description. */
@ShowkaseComposable(name = "RadioGroup · Tiles wide", group = GROUP, widthDp = 860)
@Preview(widthDp = 860)
@Composable
fun GalleryRadioTilesWide() = AllTiles()
