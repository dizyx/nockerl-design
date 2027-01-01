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
    val isLarge = LocalWidgetIsLarge.current
    val style = cardWords().copy(fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.Light)
    Layout(
        contents =
            listOf(
                {
                    Text(
                        text = words.text,
                        modifier =
                            Modifier.glideWord(
                                "word ${words.text}",
                                slot = "words",
                                fontSize = style.fontSize,
                                cut = !isLarge,
                            ),
                        color = LocalNockerlColors.current.onCard,
                        overflow = if (isLarge) TextOverflow.Clip else TextOverflow.Ellipsis,
                        style = style,
                    )
                },
                {
                    if (words.by != null || words.state != null) {
                        WhoAndWhen(
                            state = words.state,
                            who = words.by.orEmpty(),
                            modifier = Modifier.padding(top = Space.space1),
                            glideSlot = "by",
                        )
                    }
                },
            ),
        modifier = Modifier.clearAndSetSemantics { contentDescription = said },
        measurePolicy = remember(isLarge) { WordsLayout(isLarge) },
    )
}

private class WordsLayout(
    private val isLarge: Boolean,
) : ArrangedLayout() {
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
        if (isLarge) {
            text!!.across(wide).at(0, above)
            val all = (above + text.height + foot).coerceIn(high)
            by?.at(0, above + text.height)
            return IntSize(wide, all)
        }
        text!!.across(wide, 0..high.last.without(above + foot)).at(0, above)
        val all = (above + text.height + foot).coerceIn(high)
        by?.at(0, all - foot)
        return IntSize(wide, all)
    }
}

/** Free above the first line. */
private val ABOVE = 10.dp
