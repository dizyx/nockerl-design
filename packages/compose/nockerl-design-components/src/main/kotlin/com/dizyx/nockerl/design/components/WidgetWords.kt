package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space

/** One sentence with as many lines as have room, and at the lower edge who has said it. */
@Composable
internal fun WidgetWords(words: NockerlWidgetBody.Words) {
    val said = listOfNotNull(words.text, words.state?.said, words.by).filter { it.isNotEmpty() }.joinToString()
    Layout(
        contents =
            listOf(
                {
                    Text(
                        text = words.text,
                        color = LocalNockerlColors.current.onCard,
                        overflow = TextOverflow.Ellipsis,
                        style = cardWords().copy(fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.Light),
                    )
                },
                {
                    if (words.by != null || words.state != null) {
                        WhoAndWhen(words.state, words.by.orEmpty(), modifier = Modifier.padding(top = Space.space1))
                    }
                },
            ),
        modifier = Modifier.clearAndSetSemantics { contentDescription = said },
        measurePolicy = remember { WordsLayout() },
    )
}

private class WordsLayout : ArrangedLayout() {
    override fun Density.arrange(
        parts: List<List<Part>>,
        width: Int,
    ): IntSize = arrangeIn(parts, width, 0..Constraints.Infinity)

    override fun Density.arrangeIn(
        parts: List<List<Part>>,
        width: Int,
        high: IntRange,
    ): IntSize {
        val (text, by) = parts.map { it.singleOrNull() }
        val wide = if (width == Constraints.Infinity) parts.flatten().maxOf { it.wanted } else width
        val above = ABOVE.roundToPx()
        val foot = by?.across(wide)?.height ?: 0
        text!!.across(wide, 0..high.last.without(above + foot)).at(0, above)
        val all = (above + text.height + foot).coerceIn(high)
        by?.at(0, all - foot)
        return IntSize(wide, all)
    }
}

/** Free above the first line. */
private val ABOVE = 10.dp
