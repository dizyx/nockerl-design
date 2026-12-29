package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlPillShape
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk

/**
 * A short fact beside the title of a card for a tool or a subagent: "in 10 min", "local". Everywhere else there is
 * [NockerlBadge]. It is only for the eye, because a screen reader hears it in the sentence about the card.
 *
 * @param standsOut makes it cyan instead of gray, for something that somebody should notice.
 * @param maxLines one, or more for a fact that must never be cut off.
 */
@Composable
internal fun CardPill(
    label: AnnotatedString,
    standsOut: Boolean = false,
    maxLines: Int = 1,
    onTextLayout: (TextLayoutResult) -> Unit = {},
) {
    val colors = LocalNockerlColors.current
    val small = MaterialTheme.typography.labelSmall
    val cyan = colors.accentPrimary
    Text(
        text = label,
        modifier =
            Modifier
                .clearAndSetSemantics {}
                .background(
                    color = if (standsOut) cyan.copy(alpha = CYAN_WASH) else colors.onCard.copy(alpha = GRAY_WASH),
                    shape = NockerlPillShape,
                ).border(
                    width = EDGE,
                    color = if (standsOut) cyan.copy(alpha = CYAN_EDGE) else colors.cardHairline,
                    shape = NockerlPillShape,
                ).padding(horizontal = EDGE + 7.dp, vertical = EDGE + 1.dp),
        style = small.nockerlMono(),
        color = if (standsOut) colors.softInk(cyan) else colors.onCard,
        maxLines = maxLines,
        overflow = TextOverflow.Ellipsis,
        inlineContent = labelsIn(label, small.fontSize),
        onTextLayout = onTextLayout,
    )
}

private const val GRAY_WASH = 0.07f
private const val CYAN_WASH = 0.14f
private const val CYAN_EDGE = 0.3f
