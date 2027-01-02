package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp

/** The color of a peak in a [NockerlPeakChart]. Every other one is gray. */
enum class NockerlPeakTone {
    /** Cyan, for the one that runs right now, or for today. */
    RUNS,
}

/**
 * One peak of a [NockerlPeakChart].
 *
 * @property id what it is, different from all others.
 * @property label its name.
 * @property value how high it is.
 * @property said what stands there in place of the number, such as "8 GB".
 * @property tone its color. With more than ten of them, all are gray.
 */
@Immutable
data class NockerlPeak(
    val id: String,
    val label: String,
    val value: Number,
    val said: String? = null,
    val tone: NockerlPeakTone? = null,
)

/**
 * One line with a peak for each value. The higher a peak, the more there is. For a few things that one compares, and for
 * days or hours. For parts of a whole take a [NockerlBarList].
 *
 * Up to ten values have their number above the peak and their name below the line. More than ten are the mountains of the
 * logo, in front of each other. Only the highest one has its number then. When a finger slides over them, the line rises
 * around the one below it, and above it stands what it is. The arrow keys do the same. A small one has no words at all, so
 * it fits into a row.
 *
 * The line is flat until somebody sees it, and the peaks rise from there. It goes from left to right in every language, as
 * the time in it. The card and its title belong to the app.
 *
 * ```
 * NockerlPeakChart(
 *     peaks = listOf(NockerlPeak("high", "High", 41), NockerlPeak("medium", "Medium", 93)),
 *     contentDescription = "Their priority",
 * )
 * ```
 *
 * @param peaks the values, from left to right.
 * @param modifier for the chart. It is as wide as its place.
 * @param height how high the drawing is down to its line. The names stand below that. With less than 48 there are no names
 *   and no numbers, so it fits into a row.
 * @param max the value of a peak that is as high as it can be. Without it, that is the largest one.
 * @param valueFormat makes the words out of a number. Without it, 2967 is "2,967".
 * @param onOpen makes every peak a button, and is called with the [id][NockerlPeak.id] of the one that somebody has tapped.
 * @param contentDescription what it shows, for a screen reader, such as "Their priority". Behind it come every name and its
 *   number.
 * @param fillsHeight takes all of the height that its card has left, and the line stands at the lower edge. The [height] does
 *   not count then.
 */
@Composable
fun NockerlPeakChart(
    peaks: List<NockerlPeak>,
    modifier: Modifier = Modifier,
    height: Dp = 132.dp,
    max: Number? = null,
    valueFormat: (Number) -> String = ::chartNumber,
    onOpen: ((String) -> Unit)? = null,
    contentDescription: String? = null,
    fillsHeight: Boolean = false,
) {
    val isMany = peaks.size > PeakLine.FEW
    val place = if (fillsHeight) modifier.widgetGraphKind(WidgetGraphKind.PEAKS).fillMaxHeight() else modifier
    val most = if (isMany) MountainLine.MOST else PeakLine.MOST
    val chart =
        ChartValues(
            peaks = peaks,
            written = peaks.map { it.said ?: valueFormat(it.value) },
            top = topOf(peaks.map { it.value }, max),
            height = if (fillsHeight) most else height.value,
            fits = if (fillsHeight) ChartFits.IN_CARD else ChartFits.AS_SAID,
        )
    CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
        if (isMany) {
            Mountains(chart, contentDescription, onOpen, place)
        } else {
            Peaks(chart, contentDescription, onOpen, place)
        }
    }
}
