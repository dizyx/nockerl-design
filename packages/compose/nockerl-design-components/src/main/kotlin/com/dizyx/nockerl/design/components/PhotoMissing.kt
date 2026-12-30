package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight

/** In the place of a photo that is no longer stored. */
@Composable
internal fun PhotoIsGone() {
    val gray = LocalNockerlColors.current.onCardMuted
    Column(
        modifier = Modifier.padding(8.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Icon(PhotoOffSign, contentDescription = null, modifier = Modifier.size(20.dp), tint = gray)
        Text(
            text = "No longer stored",
            style = MaterialTheme.typography.bodySmall,
            fontWeight = NockerlLabelWeight,
            color = gray,
            textAlign = TextAlign.Center,
        )
    }
}

/**
 * In the place of a photo that has not loaded: what has happened, and in cyan what a tap does. What a tap does is
 * brighter than what has happened.
 *
 * A narrow place has only room for what has happened, and the sign says the rest. In a low one, the words stand beside
 * the sign.
 *
 * @param canRetry whether a tap tries it again.
 */
@Composable
internal fun PhotoHasNotLoaded(canRetry: Boolean) {
    val colors = LocalNockerlColors.current
    Layout(
        content = {
            Icon(
                imageVector = if (canRetry) AgainSign else PhotoOffSign,
                contentDescription = null,
                modifier = Modifier.size(20.dp),
                tint = if (canRetry) colors.onCard else colors.onCardMuted,
            )
            Says("Not loaded", colors.onCardMuted)
            if (canRetry) Says("Try again", colors.accentPrimary)
        },
        measurePolicy = SignAndWords,
    )
}

@Composable
private fun Says(
    words: String,
    color: Color,
) = Text(
    text = words,
    style = MaterialTheme.typography.bodySmall.withFullLines(),
    fontWeight = NockerlLabelWeight,
    color = color,
    textAlign = TextAlign.Center,
)

/** A sign and up to two lines, and each line is only there when it has room. */
private object SignAndWords : MeasurePolicy {
    override fun MeasureScope.measure(
        measurables: List<Measurable>,
        constraints: Constraints,
    ): MeasureResult {
        val isLow = constraints.maxHeight < SMALL.roundToPx()
        val isNarrow = constraints.maxWidth < SMALL.roundToPx()
        val sign = measurables.first().measure(Constraints())
        val gap = BESIDE_SIGN.roundToPx()
        val between = BETWEEN_LINES.roundToPx()

        val wide = constraints.maxWidth - if (isLow) sign.width + gap else 0
        val high = constraints.maxHeight - if (isLow) 0 else sign.height + gap
        val lines = mutableListOf<Placeable>()
        var words = 0
        for (line in measurables.drop(1)) {
            // A word is never broken. It may come closer to the edge than a line does.
            val word = line.minIntrinsicWidth(Constraints.Infinity)
            if (isNarrow && lines.isNotEmpty() || word > wide - 2 * EDGE.roundToPx()) break
            val next = line.measure(Constraints(maxWidth = maxOf(word, wide - 2 * AROUND_WORDS.roundToPx())))
            val both = if (lines.isEmpty()) next.height else words + between + next.height
            if (both > high) break
            lines += next
            words = both
        }

        val widest = lines.maxOfOrNull { it.width } ?: 0
        val size =
            when {
                lines.isEmpty() -> IntSize(sign.width, sign.height)
                isLow -> IntSize(sign.width + gap + widest, maxOf(sign.height, words))
                else -> IntSize(maxOf(sign.width, widest), sign.height + gap + words)
            }
        return layout(size.width, size.height) {
            sign.placeRelative(
                x = if (isLow) 0 else (size.width - sign.width) / 2,
                y = if (isLow) (size.height - sign.height) / 2 else 0,
            )
            var y = if (isLow) (size.height - words) / 2 else sign.height + gap
            for (line in lines) {
                line.placeRelative(if (isLow) sign.width + gap else (size.width - line.width) / 2, y)
                y += line.height + between
            }
        }
    }
}

/** Less wide than that, a place has no room for both lines. Less high, it has none for a sign above the words. */
private val SMALL = 80.dp
private val AROUND_WORDS = 4.dp
private val BESIDE_SIGN = 8.dp
private val BETWEEN_LINES = 4.dp
