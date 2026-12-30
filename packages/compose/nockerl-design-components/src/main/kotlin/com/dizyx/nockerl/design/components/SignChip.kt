package com.dizyx.nockerl.design.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.NockerlControlShape
import com.dizyx.nockerl.design.tokens.NockerlLabelWeight
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk

/**
 * How something is doing: a sign, a word, and how long it took, on a wash of its color. It is a part of the
 * cards for tools and subagents, and only for the eye. What a screen reader hears comes from the card, in
 * one sentence.
 *
 * @param tone the color of the wash. The words have half of it, so that they can be read.
 * @param sign the sign, unless it is going on right now. Then a ring turns there.
 * @param time ready to read: "6s".
 */
@Composable
internal fun RowScope.SignChip(
    tone: Color,
    sign: ImageVector?,
    isGoingOn: Boolean,
    word: String?,
    time: String?,
) {
    val ink = LocalNockerlColors.current.softInk(tone)
    val small = MaterialTheme.typography.bodySmall
    Row(
        modifier =
            Modifier
                .weight(1f, fill = false)
                .background(tone.copy(alpha = WASH), NockerlControlShape)
                .padding(horizontal = Space.space2, vertical = Space.space05),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val size = 13.dp.grownWith(12.sp)
        if (isGoingOn) {
            RunningSign(size)
        } else if (sign != null) {
            Icon(sign, contentDescription = null, modifier = Modifier.size(size), tint = ink)
        }
        if (word != null) {
            Text(
                text = word,
                modifier = Modifier.weight(1f, fill = false),
                style = small.withFullLines(),
                fontWeight = NockerlLabelWeight,
                color = ink,
            )
        }
        if (time != null) Text(text = time, style = small.nockerlMono(), color = ink, softWrap = false, maxLines = 1)
    }
}

private const val WASH = 0.14f
