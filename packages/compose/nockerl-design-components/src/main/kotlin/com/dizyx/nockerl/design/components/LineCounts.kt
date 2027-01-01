package com.dizyx.nockerl.design.components

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.dizyx.nockerl.design.tokens.LocalNockerlColors
import com.dizyx.nockerl.design.tokens.Space
import com.dizyx.nockerl.design.tokens.nockerlMono
import com.dizyx.nockerl.design.tokens.softInk
import java.util.Locale

/** How many lines are new and how many of the old ones are gone. */
@Immutable
internal data class LineSum(
    val added: Int = 0,
    val removed: Int = 0,
)

/**
 * Says how many lines are new in a file, and how many of the old ones are gone: `+10 −4`. A zero is left out. Stands in
 * the list of what has changed and in the head of the window for a file.
 *
 * @param isSaid whoever says it already does not say it twice.
 */
@Composable
internal fun LineCounts(
    added: Int,
    removed: Int,
    modifier: Modifier = Modifier,
    isSaid: Boolean = false,
) {
    if (added <= 0 && removed <= 0) return
    val colors = LocalNockerlColors.current
    val style =
        MaterialTheme.typography.bodySmall
            .copy(fontWeight = FontWeight.Normal, lineHeight = 16.sp)
            .nockerlMono()
            .withFullLines()
    val semantics =
        if (isSaid) {
            Modifier.clearAndSetSemantics {}
        } else {
            Modifier.clearAndSetSemantics { contentDescription = linesSaid(added, removed) }
        }
    Row(
        modifier = modifier.then(semantics),
        horizontalArrangement = Arrangement.spacedBy(Space.space2),
    ) {
        if (added > 0) {
            LineCount("+%,d".format(Locale.US, added), colors.softInk(colors.statusSuccess), style)
        }
        if (removed > 0) {
            LineCount("$MINUS%,d".format(Locale.US, removed), colors.softInk(colors.statusError), style)
        }
    }
}

@Composable
private fun LineCount(
    number: String,
    color: Color,
    style: TextStyle,
) = Text(text = number, style = style, color = color, softWrap = false, maxLines = 1)

/** The mathematical minus sign (U+2212), as on the web. */
private const val MINUS = "\u2212"
