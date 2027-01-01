package com.dizyx.nockerl.design.gallery

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.airbnb.android.showkase.annotation.ShowkaseComposable
import com.dizyx.nockerl.design.components.NockerlNumber
import com.dizyx.nockerl.design.components.NockerlNumberTiles

private fun number(
    id: String,
    label: String,
    own: Double,
    ends: ClosedFloatingPointRange<Double>,
    step: Double,
    off: Double? = null,
) = NockerlNumber(id, label, own, step, ends.start, ends.endInclusive, off = off)

/** What one can set for a model, as it is as long as nobody has changed it. */
internal val SampleNumbers =
    listOf(
        number("temperature", "Temperature", 1.0, 0.0..2.0, 0.05),
        number("top_p", "Top P", 1.0, 0.0..1.0, 0.01),
        number("top_k", "Top K", -1.0, -1.0..200.0, 1.0, off = -1.0),
        number("min_p", "Min P", 0.0, 0.0..1.0, 0.01),
        number("presence", "Presence", 0.0, -2.0..2.0, 0.1),
        number("frequency", "Frequency", 0.0, -2.0..2.0, 0.1),
        number("repetition", "Repetition", 1.0, 0.5..2.0, 0.05),
    )

/** The same with what somebody has set. */
internal fun List<NockerlNumber>.with(values: Map<String, Double>) = map { it.copy(value = values[it.id]) }

@Composable
private fun AllNumbers() =
    GalleryGroupFullWidth {
        Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(20.dp)) {
            for (values in listOf(emptyMap(), mapOf("temperature" to 0.6, "presence" to -0.5))) {
                NockerlNumberTiles("Sampling", SampleNumbers.with(values), onChange = { _, _ -> }, onReset = {})
            }
        }
    }

/** As the model has them, and with two that somebody has changed, on a phone. */
@ShowkaseComposable(name = "NumberTiles", group = GROUP)
@Preview
@Composable
fun GalleryNumberTiles() = AllNumbers()

/** The same with more room: never more than four in a row. */
@ShowkaseComposable(name = "NumberTiles · Wide", group = GROUP, widthDp = 860)
@Preview(widthDp = 860)
@Composable
fun GalleryNumberTilesWide() = AllNumbers()
