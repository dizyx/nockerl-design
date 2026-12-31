package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlBadge
import com.dizyx.nockerl.design.components.NockerlBadgeTone
import com.dizyx.nockerl.design.components.NockerlButton
import com.dizyx.nockerl.design.components.NockerlButtonVariant
import com.dizyx.nockerl.design.components.NockerlFacetedBackground
import com.dizyx.nockerl.design.components.NockerlLanguageBadge
import com.dizyx.nockerl.design.components.NockerlSearchField
import com.dizyx.nockerl.design.components.NockerlSelect
import com.dizyx.nockerl.design.components.NockerlTextField
import com.dizyx.nockerl.design.tokens.NockerlCard

/*
 * What stands on the triangles, and the same parts on a card and on a page without triangles. On the triangles a field
 * is sunken, and they don't shine through a button or a small label. On the other two pages the parts look as ever.
 */

/** Everything right on the triangles, and below it a card that lies there. In the card, the parts look as in any other. */
@ShowkaseComposable(name = "Triangles · What stands on them", group = GROUP)
@Preview
@Composable
fun GalleryOnTriangles() {
    NockerlFacetedBackground(modifier = Modifier.fillMaxWidth(), animate = false) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            PartsOnTriangles()
            NockerlCard(modifier = Modifier.fillMaxWidth()) {
                Row(modifier = Modifier.padding(16.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    NockerlButton("Clear filters", onClick = {}, variant = NockerlButtonVariant.SECONDARY)
                    NockerlButton("Delete", onClick = {}, variant = NockerlButtonVariant.DESTRUCTIVE)
                    NockerlBadge("1 failed", NockerlBadgeTone.DANGER)
                }
            }
        }
    }
}

/** The same parts on a card. */
@ShowkaseComposable(name = "Triangles · The same on a card", group = GROUP)
@Preview
@Composable
fun GalleryNotOnTriangles() {
    GalleryGroupFullWidth {
        NockerlCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                PartsOnTriangles()
            }
        }
    }
}

/** The same parts on a page without triangles. */
@ShowkaseComposable(name = "Triangles · The same on a flat page", group = GROUP)
@Preview
@Composable
fun GalleryOnFlatPage() {
    GalleryGroupFullWidth {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) { PartsOnTriangles() }
    }
}

private val Tones =
    listOf(
        "24" to NockerlBadgeTone.NEUTRAL,
        "2 new" to NockerlBadgeTone.ACCENT,
        "Done" to NockerlBadgeTone.SUCCESS,
        "1 waits" to NockerlBadgeTone.WARNING,
        "1 failed" to NockerlBadgeTone.DANGER,
    )

private val Plus = drawing("M5 12h14M12 5v14")

/** Labels, fields and buttons, each of them once in every state. */
@Composable
internal fun PartsOnTriangles() {
    InRow {
        for ((label, tone) in Tones) NockerlBadge(label, tone)
        NockerlLanguageBadge("kotlin")
    }
    NockerlSearchField(value = "", onValueChange = {}, modifier = Modifier.fillMaxWidth(), placeholder = "Search docs")
    NockerlSelect(
        label = "Project",
        options = listOf("All projects"),
        selected = "All projects",
        onSelect = {},
        optionLabel = { it },
        modifier = Modifier.fillMaxWidth(),
    )
    NockerlTextField(
        value = "A name that somebody else has",
        onValueChange = {},
        modifier = Modifier.fillMaxWidth(),
        label = "Name",
        errorText = "Another document has this name",
    )
    NockerlTextField(
        value = "Nobody can write here",
        onValueChange = {},
        modifier = Modifier.fillMaxWidth(),
        label = "Turned off",
        enabled = false,
    )
    InRow {
        NockerlButton("New document", onClick = {}, variant = NockerlButtonVariant.SECONDARY, leadingContent = {
            Icon(Plus, contentDescription = null, modifier = Modifier.size(16.dp), tint = LocalContentColor.current)
        })
        NockerlButton("Import", onClick = {}, variant = NockerlButtonVariant.TERTIARY)
        NockerlButton("Close", onClick = {}, variant = NockerlButtonVariant.GHOST)
    }
    InRow {
        NockerlButton("Delete all", onClick = {}, variant = NockerlButtonVariant.DESTRUCTIVE)
        NockerlButton("Save", onClick = {})
    }
    InRow {
        NockerlButton("Not yet", onClick = {}, variant = NockerlButtonVariant.SECONDARY, enabled = false)
        NockerlButton("Not now", onClick = {}, variant = NockerlButtonVariant.TERTIARY, enabled = false)
        NockerlButton("Nor this", onClick = {}, variant = NockerlButtonVariant.DESTRUCTIVE, enabled = false)
    }
}

@Composable
private fun InRow(content: @Composable () -> Unit) =
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) { content() }
