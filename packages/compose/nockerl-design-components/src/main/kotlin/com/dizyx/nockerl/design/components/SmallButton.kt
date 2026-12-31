package com.dizyx.nockerl.design.components

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Radius
import com.dizyx.nockerl.design.tokens.Space

/**
 * A button with a thin edge in a card for a subagent: "Stop", "Refresh". It is smaller than a [NockerlButton] can be,
 * because it stands among small words. What a finger hits is larger than what it sees: Compose makes that 48dp by
 * itself.
 *
 * @param said what a screen reader says instead of the [word].
 * @param sign in front of the word.
 */
@Composable
internal fun SmallButton(
    word: String,
    modifier: Modifier = Modifier,
    said: String = word,
    sign: ImageVector? = null,
    isEnabled: Boolean = true,
    onClick: () -> Unit,
) {
    val colors = LocalNockerlColors.current
    val shape = RoundedCornerShape(Radius.small)
    val ink = if (isEnabled) colors.onCard else colors.onCardMuted
    Row(
        modifier =
            modifier
                .clip(shape)
                .border(EDGE, colors.cardHairline, shape)
                .semantics { contentDescription = said }
                .clickable(enabled = isEnabled, role = Role.Button, onClick = onClick)
                .heightIn(min = SMALL_BUTTON)
                .padding(horizontal = EDGE + Space.space2, vertical = Space.space1),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (sign != null) Icon(sign, contentDescription = null, Modifier.size(11.dp.grownWith(12.sp)), tint = ink)
        Text(
            text = word,
            modifier = Modifier.clearAndSetSemantics {},
            style = SmallStyle,
            fontWeight = FontWeight.Normal,
            color = ink,
        )
    }
}

/** How high the button is with its word on one line. */
@Composable
internal fun smallButtonHigh(): Dp = maxOf(SMALL_BUTTON, SmallStyle.lineInDp() + Space.space1 * 2)

private val SMALL_BUTTON = 32.dp

/** The letters of the button, and of the words beside it. */
internal val SmallStyle: TextStyle
    @Composable get() = MaterialTheme.typography.bodySmall.withFullLines()
