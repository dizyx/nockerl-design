package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlRadioGroup
import com.dizyx.nockerl.design.components.NockerlRadioOrientation.HORIZONTAL
import com.dizyx.nockerl.design.components.NockerlRadioSize
import com.dizyx.nockerl.design.components.NockerlRadioVariant.CARD
import com.dizyx.nockerl.design.components.NockerlSlider
import com.dizyx.nockerl.design.components.NockerlSliderSize
import com.dizyx.nockerl.design.tokens.NockerlCard

private data class Engine(
    val name: String,
    val about: String,
    val isThere: Boolean = true,
)

private val Engines =
    listOf(
        Engine("Cloud Agent", "Runs in the cloud"),
        Engine("Local Engine", "Runs on your own machines"),
        Engine("Batch", "Not on this plan", isThere = false),
    )

/** One of several: with a second line, without one, beside each other, small, and before somebody has chosen. */
@ShowkaseComposable(name = "RadioGroup · List", group = GROUP)
@Preview
@Composable
fun GalleryRadioGroup() {
    GalleryGroupFullWidth {
        NockerlCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
                Choice(chosen = 1)
                NockerlRadioGroup("Wake me up", listOf("When a job is done", "Never"), "Never", {}, { it })
                NockerlRadioGroup(
                    "View",
                    listOf("Chat", "Tasks", "Files"),
                    "Chat",
                    {},
                    { it },
                    orientation = HORIZONTAL,
                )
                NockerlRadioGroup(
                    label = "Letters",
                    options = listOf("Small", "Large"),
                    selected = "Small",
                    onSelect = {},
                    optionLabel = { it },
                    orientation = HORIZONTAL,
                    size = NockerlRadioSize.SM,
                    enabled = false,
                )
                NockerlRadioGroup("Where", listOf("Here", "In the cloud"), null, {}, { it }, invalid = true)
            }
        }
    }
}

@ShowkaseComposable(name = "RadioGroup · Cards", group = GROUP)
@Preview
@Composable
fun GalleryRadioCards() {
    GalleryGroupFullWidth {
        Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
            NockerlRadioGroup(
                "Engine",
                Engines,
                Engines[0],
                {},
                { it.name },
                Modifier,
                { it.about },
                { it.isThere },
                CARD,
            )
            NockerlRadioGroup(
                label = "Default model",
                options = Engines.take(2),
                selected = Engines[1],
                onSelect = {},
                optionLabel = { it.name },
                optionDescription = { it.about },
                variant = CARD,
                orientation = HORIZONTAL,
            )
        }
    }
}

@Composable
private fun Choice(chosen: Int) =
    NockerlRadioGroup(
        label = "Session engine",
        options = Engines,
        selected = Engines[chosen],
        onSelect = {},
        optionLabel = { it.name },
        optionDescription = { it.about },
        optionEnabled = { it.isThere },
    )

/** A slider at both ends and in between, with marks, thin, and one that nobody can move. */
@ShowkaseComposable(name = "Slider · Sizes, marks", group = GROUP)
@Preview
@Composable
fun GallerySlider() {
    GalleryGroupFullWidth {
        NockerlCard(modifier = Modifier.fillMaxWidth()) {
            Column(
                modifier = Modifier.padding(horizontal = 24.dp, vertical = 16.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                for (value in listOf(0f, 40f, 100f)) NockerlSlider(value, {}, "Volume", unit = "%")
                NockerlSlider(3f, {}, "Quality", valueRange = 0f..6f, ticks = true)
                NockerlSlider(1f, {}, "Temperature", valueRange = 0.1f..2f, step = 0.05f, size = NockerlSliderSize.SM)
                NockerlSlider(40f, {}, "Volume", enabled = false)
            }
        }
    }
}
