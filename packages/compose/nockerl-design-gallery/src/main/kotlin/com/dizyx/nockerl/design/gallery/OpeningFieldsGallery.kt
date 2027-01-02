package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlNumberTiles
import com.dizyx.nockerl.design.components.NockerlOpeningField
import com.dizyx.nockerl.design.components.NockerlOpeningFields
import com.dizyx.nockerl.design.components.NockerlRadioGroup
import com.dizyx.nockerl.design.components.NockerlSegmented

private val Star = drawing("M12 5v14M18.065 8.496l-12.125 7M5.94 8.504l12.125 7")
private val Sliders = drawing("M10 5H3M12 19H3M14 3v4M16 17v4M21 12h-9M21 19h-5M21 5h-7M8 10v4M8 12H3")
private val Knobs = drawing("M10 8h4M12 21v-9M12 8V3M17 16h4M19 12V3M19 21v-5M3 14h4M5 10V3M5 21v-7")

private val Model = NockerlOpeningField("model", "Model", "coder-large", Star)
private val Work = NockerlOpeningField("work", "How it works", "Max · Auto", Sliders)
private val Sampling = NockerlOpeningField("sampling", "Sampling", icon = Knobs)

/** Two fields, with one of them open, and what one can choose there. */
internal val SampleFields = listOf(Model, Work)

@Composable
internal fun SampleOpeningFields(
    fields: List<NockerlOpeningField>,
    open: String?,
    onOpenChange: (String?) -> Unit = {},
) = NockerlOpeningFields(fields, open, onOpenChange) { id ->
    when (id) {
        "model" ->
            NockerlRadioGroup(
                "Model",
                listOf("coder-large", "coder-small"),
                "coder-large",
                {},
                { it },
                showLabel = false,
            )
        "work" ->
            NockerlSegmented(listOf("Auto", "Asks first", "None"), "Auto", {}, { it }, Modifier.fillMaxWidth())
        else -> NockerlNumberTiles("Sampling", SampleNumbers, onChange = { _, _ -> }, onReset = {})
    }
}

@Composable
private fun AllFields() =
    GalleryGroupFullWidth {
        Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(28.dp)) {
            for (open in listOf(null, "model", "work")) SampleOpeningFields(SampleFields, open)
            SampleOpeningFields(listOf(Work, Sampling), "sampling")
            SampleOpeningFields(listOf(Model, Work, Sampling), "model")
            SampleOpeningFields(listOf(Model.copy(logo = FlakeLogo), Work), null)
        }
    }

/** Closed, and with each of them open. Three of them have no room beside each other on a phone. The last one has a logo and no sign. */
@ShowkaseComposable(name = "OpeningFields", group = GROUP, heightDp = 1180)
@Preview(heightDp = 1180)
@Composable
fun GalleryOpeningFields() = AllFields()

/** The same with more room. */
@ShowkaseComposable(name = "OpeningFields · Wide", group = GROUP, widthDp = 860)
@Preview(widthDp = 860)
@Composable
fun GalleryOpeningFieldsWide() = AllFields()
